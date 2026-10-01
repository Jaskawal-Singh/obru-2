import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { extractTextFromImage, OcrConfigurationError } from "./ocr.server";

export type CreateMemoryInput = {
  title?: string | undefined;
  content?: string | null | undefined;
  hasImage?: boolean | undefined;
};

export type SearchResult = {
  id: string;
  user_id: string;
  title: string | null;
  content: string | null;
  summary: string | null;
  status: string;
  created_at: string;
};

export type SearchOutput = {
  results: SearchResult[];
  answer: string;
  confident: boolean;
};

export async function createMemoryRecord(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: CreateMemoryInput,
): Promise<{ id: string; title: string | null; content: string | null }> {
  const trimmedContent = input.content?.trim() ? input.content.trim() : null;
  const trimmedTitle = input.title?.trim() ? input.title.trim() : null;

  const { data: memory, error } = await supabase
    .from("memories")
    .insert({
      user_id: userId,
      title: trimmedTitle,
      content: trimmedContent,
      summary: null,
      status: "captured",
      source_metadata: {
        client: "web",
        channel: "manual_entry",
        has_image: Boolean(input.hasImage),
      },
      processing_error: null,
    })
    .select("id, title, content")
    .single();

  if (error || !memory) {
    console.error("[obru] createMemoryRecord failed:", error);
    throw new Error("Obru couldn't save this memory.");
  }

  return memory;
}

export type ProcessMemoryResult = {
  id: string;
  status: string;
  processed: boolean;
  extractedText?: string;
  error?: string;
};

export async function processMemoryRecord(
  supabase: SupabaseClient<Database>,
  userId: string,
  memoryId: string,
  options?: { isRetry?: boolean },
): Promise<ProcessMemoryResult> {
  // 1. Verify memory exists and belongs to this user
  const { data: memory, error: fetchError } = await supabase
    .from("memories")
    .select("id, title, content, status, user_id")
    .eq("id", memoryId)
    .eq("user_id", userId)
    .single();

  if (fetchError || !memory) {
    console.error("[obru-pipeline] Memory fetch failed:", fetchError);
    throw new Error("Obru couldn't find this memory.");
  }

  // 2. Idempotence / Duplicate Guard: If already ready and not a retry, return early
  if (memory.status === "ready" && !options?.isRetry) {
    return { id: memory.id, status: "ready", processed: false };
  }

  // 3. Atomic transition to 'processing'
  const validPrevStatuses = options?.isRetry
    ? ["captured", "failed", "processing"]
    : ["captured", "failed"];

  const { data: locked, error: lockError } = await supabase
    .from("memories")
    .update({
      status: "processing",
      processing_error: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", memoryId)
    .eq("user_id", userId)
    .in("status", validPrevStatuses)
    .select("id, status");

  if (lockError || !locked || locked.length === 0) {
    // Another worker is already processing or state changed
    return { id: memoryId, status: memory.status, processed: false };
  }

  // 4. Fetch associated image assets
  const { data: assets, error: assetError } = await supabase
    .from("memory_assets")
    .select("id, storage_path, mime_type, file_size_bytes")
    .eq("memory_id", memoryId)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (assetError) {
    console.error("[obru-pipeline] Asset fetch failed:", assetError);
    await supabase
      .from("memories")
      .update({
        status: "failed",
        processing_error: "Could not retrieve media assets for processing.",
        updated_at: new Date().toISOString(),
      })
      .eq("id", memoryId)
      .eq("user_id", userId);

    return {
      id: memoryId,
      status: "failed",
      processed: false,
      error: "Could not retrieve media assets.",
    };
  }

  // If memory has no assets (e.g. text-only memory), immediately mark ready
  if (!assets || assets.length === 0) {
    await supabase
      .from("memories")
      .update({
        status: "ready",
        processing_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", memoryId)
      .eq("user_id", userId);

    return { id: memoryId, status: "ready", processed: true };
  }

  // 5. Execute OCR on the primary image asset
  const primaryAsset = assets[0];
  if (!primaryAsset) {
    return { id: memoryId, status: "ready", processed: true };
  }

  try {
    // Generate a short-lived signed URL (120 seconds) from the private bucket
    const { data: signedData, error: signError } = await supabase.storage
      .from("captures")
      .createSignedUrl(primaryAsset.storage_path, 120);

    if (signError || !signedData?.signedUrl) {
      throw new Error(`Failed to generate signed URL for image asset: ${signError?.message}`);
    }

    // Call OCR extraction layer
    const ocrResult = await extractTextFromImage(signedData.signedUrl);

    // 6. Idempotently write chunks: clear any prior OCR chunks for this memory
    await supabase
      .from("memory_chunks")
      .delete()
      .eq("memory_id", memoryId)
      .eq("user_id", userId)
      .eq("chunk_type", "ocr_text");

    if (ocrResult.text) {
      const { error: chunkError } = await supabase.from("memory_chunks").insert({
        id: crypto.randomUUID(),
        memory_id: memoryId,
        user_id: userId,
        chunk_index: 0,
        chunk_type: "ocr_text",
        content: ocrResult.text,
        metadata: {
          asset_id: primaryAsset.id,
          source: "ocr",
          engine: ocrResult.engine ?? "ocr.space",
          confidence: ocrResult.confidence ?? null,
          char_count: ocrResult.text.length,
        },
      });

      if (chunkError) {
        console.error("[obru-pipeline] Chunk insertion error:", chunkError);
        throw new Error("Failed to store extracted text chunks.");
      }
    }

    // 7. Transition to 'ready'
    await supabase
      .from("memories")
      .update({
        status: "ready",
        processing_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", memoryId)
      .eq("user_id", userId);

    return {
      id: memoryId,
      status: "ready",
      processed: true,
      extractedText: ocrResult.text,
    };
  } catch (err) {
    const isConfigError =
      err instanceof OcrConfigurationError ||
      (err instanceof Error && err.name === "OcrConfigurationError") ||
      (err instanceof Error && err.message.toLowerCase().includes("configuration"));

    console.error(
      "[obru-pipeline] Processing error:",
      isConfigError
        ? "OCR service configuration error (missing API key)."
        : (err instanceof Error ? err.message : "Processing error"),
    );

    const safeError = isConfigError
      ? "Text extraction is unavailable due to a service configuration error."
      : "Text extraction could not be completed. You can retry anytime.";

    await supabase
      .from("memories")
      .update({
        status: "failed",
        processing_error: safeError,
        updated_at: new Date().toISOString(),
      })
      .eq("id", memoryId)
      .eq("user_id", userId);

    return {
      id: memoryId,
      status: "failed",
      processed: false,
      error: safeError,
    };
  }
}

export async function understandAndSaveMemory(
  supabase: SupabaseClient<Database>,
  userId: string,
  memoryId: string,
): Promise<{ id: string; title: string | null; summary: string | null }> {
  const result = await processMemoryRecord(supabase, userId, memoryId);
  return { id: result.id, title: null, summary: null };
}

export async function searchMemories(
  supabase: SupabaseClient<Database>,
  userId: string,
  query: string,
): Promise<SearchOutput> {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return { results: [], answer: "", confident: false };
  }

  // 1. Search in title and content
  const { data: rows, error } = await supabase
    .from("memories")
    .select("id, user_id, title, content, summary, status, created_at")
    .eq("user_id", userId)
    .is("archived_at", null)
    .or(`title.ilike.%${trimmed}%,content.ilike.%${trimmed}%`)
    .order("created_at", { ascending: false })
    .limit(8);

  if (error) {
    console.error("[obru] search error:", error);
    return { results: [], answer: "", confident: false };
  }

  // 2. Search in memory_chunks (OCR extracted text)
  const { data: chunkMatches } = await supabase
    .from("memory_chunks")
    .select("memory_id, content")
    .eq("user_id", userId)
    .ilike("content", `%${trimmed}%`)
    .limit(8);

  const foundMemoryIds = new Set((rows ?? []).map((r) => r.id));
  const extraChunkMap = new Map<string, string>();
  for (const c of chunkMatches ?? []) {
    if (!foundMemoryIds.has(c.memory_id)) {
      extraChunkMap.set(c.memory_id, c.content);
    }
  }

  const allRows = [...(rows ?? [])];
  const extraIds = Array.from(extraChunkMap.keys());
  if (extraIds.length > 0) {
    const { data: extraMemories } = await supabase
      .from("memories")
      .select("id, user_id, title, content, summary, status, created_at")
      .eq("user_id", userId)
      .is("archived_at", null)
      .in("id", extraIds)
      .limit(8);

    if (extraMemories) {
      for (const em of extraMemories) {
        // If memory has no user text, use matching OCR snippet
        if (!em.content && extraChunkMap.has(em.id)) {
          em.content = extraChunkMap.get(em.id) ?? null;
        }
        allRows.push(em);
      }
    }
  }

  const results: SearchResult[] = allRows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    title: r.title,
    content: r.content,
    summary: r.summary,
    status: r.status,
    created_at: r.created_at,
  }));

  return { results, answer: "", confident: false };
}
