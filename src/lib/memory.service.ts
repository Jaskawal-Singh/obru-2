/**
 * Obru domain service.
 *
 * This is the orchestration layer between the UI/server functions and the
 * external AI/OCR/storage services. It is server-only and contains all
 * business rules for turning a capture into a memory and for searching it.
 *
 * New flow:
 *   UI → createServerFn → memory.service.ts → OCR/AI → database
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { extractTextFromImage } from "./ocr.server";

export type CreateMemoryInput = {
  captureType: "photo" | "text";
  text?: string | undefined;
  imagePath?: string | undefined;
};

export type ProcessMemoryInput = {
  memoryId: string;
};

export type SearchResult = {
  id: string;
  title: string;
  summary: string;
  capture_type: string;
  image_path: string | null;
  keywords: string[];
  categories: string[];
  structured: Record<string, string | number | boolean | null | string[] | number[]>;
  source_text: string | null;
  created_at: string;
  similarity: number;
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
): Promise<{ id: string; title: string; summary: string }> {
  if (!input.text?.trim() && !input.imagePath) {
    throw new Error("There's nothing to remember yet.");
  }

  const { data: memory, error } = await supabase
    .from("memories")
    .insert({
      user_id: userId,
      capture_type: input.captureType,
      title: "Remembering…",
      summary: "",
      source_text: input.text?.trim() ?? null,
      image_path: input.imagePath ?? null,
      keywords: [],
      categories: [],
      structured: {},
      search_text: "",
      embedding: null,
      status: "processing",
      processing_error: null,
    })
    .select("id, title, summary")
    .single();

  if (error || !memory) {
    console.error("[obru] createMemoryRecord failed", error);
    throw new Error("Obru couldn't save this memory.");
  }

  return memory;
}

export async function understandAndSaveMemory(
  supabase: SupabaseClient<Database>,
  userId: string,
  memoryId: string,
): Promise<{ id: string; title: string; summary: string }> {
  const { data: memory, error: fetchError } = await supabase
    .from("memories")
    .select("id, source_text, image_path, status")
    .eq("id", memoryId)
    .eq("user_id", userId)
    .single();

  if (fetchError || !memory) {
    console.error("[obru] understandAndSaveMemory fetch failed", fetchError);
    throw new Error("Obru couldn't find this memory.");
  }

  // The image stays in storage; the model reads it through a short-lived
  // signed URL so we never push megabytes of base64 through the server.
  let imageUrl: string | undefined;
  if (memory.image_path) {
    const { data: signed, error: signedError } = await supabase.storage
      .from("captures")
      .createSignedUrl(memory.image_path, 600);
    if (signedError || !signed?.signedUrl) {
      console.error("[obru] signed url failed", signedError);
      throw new Error("Obru couldn't open that photo.");
    }
    imageUrl = signed.signedUrl;
  }

  // OCR layer: seam for future dedicated text-extraction providers.
  let ocrText = "";
  if (imageUrl) {
    try {
      const ocr = await extractTextFromImage(imageUrl);
      ocrText = ocr.text;
    } catch (error) {
      console.error("[obru] OCR extraction failed (non-fatal)", error);
    }
  }

  let understanding;
  try {
    const { understandCapture } = await import("./ai.server");
    understanding = await understandCapture({
      text: memory.source_text?.trim() || undefined,
      imageUrl,
      ocrText: ocrText || undefined,
    });
  } catch (error) {
    await markFailed(supabase, memoryId, userId, error);
    throw error;
  }

  const searchText = [
    understanding.title,
    understanding.summary,
    understanding.keywords.join(" "),
    understanding.categories.join(" "),
    understanding.entities.map((e) => `${e.label ?? e.kind} ${e.value}`).join(" "),
    memory.source_text ?? "",
  ]
    .join("\n")
    .trim();

  let embedding: number[] | null = null;
  try {
    const { embed } = await import("./ai.server");
    embedding = await embed(searchText);
  } catch {
    embedding = null; // keyword search still works
  }

  const { error: updateError } = await supabase
    .from("memories")
    .update({
      title: understanding.title,
      summary: understanding.summary,
      keywords: understanding.keywords,
      categories: understanding.categories,
      structured: understanding.structured as never,
      search_text: searchText.toLowerCase(),
      embedding: embedding ? (JSON.stringify(embedding) as never) : null,
      status: "ready",
      processing_error: null,
    })
    .eq("id", memoryId)
    .eq("user_id", userId);

  if (updateError) {
    console.error("[obru] understandAndSaveMemory update failed", updateError);
    await markFailed(supabase, memoryId, userId, new Error("Obru couldn't save this memory."));
    throw new Error("Obru couldn't save this memory.");
  }

  if (understanding.entities.length > 0) {
    const { error: entityError } = await supabase.from("memory_entities").insert(
      understanding.entities.slice(0, 40).map((e) => ({
        memory_id: memoryId,
        user_id: userId,
        kind: e.kind,
        label: e.label ?? null,
        value: e.value,
      })),
    );
    if (entityError) {
      console.error("[obru] entity insert failed", entityError);
    }
  }

  return { id: memoryId, title: understanding.title, summary: understanding.summary };
}

async function markFailed(
  supabase: SupabaseClient<Database>,
  memoryId: string,
  userId: string,
  error: unknown,
): Promise<void> {
  const message = error instanceof Error ? error.message : "Obru couldn't understand that capture.";
  await supabase
    .from("memories")
    .update({ status: "failed", processing_error: message })
    .eq("id", memoryId)
    .eq("user_id", userId);
}

export async function searchMemories(
  supabase: SupabaseClient<Database>,
  userId: string,
  query: string,
): Promise<SearchOutput> {
  const { embed, answerFromMemories } = await import("./ai.server");

  let results: SearchResult[] = [];
  try {
    const vector = await embed(query);
    const { data: matches, error } = await supabase.rpc("match_memories", {
      query_embedding: JSON.stringify(vector) as never,
      match_count: 8,
      keyword: query.toLowerCase(),
    });
    if (error) throw error;
    results = (matches ?? []).map((r) => ({
      ...r,
      structured: (r.structured ?? {}) as Record<
        string,
        string | number | boolean | null | string[] | number[]
      >,
      similarity: r.similarity ?? 0,
    }));
  } catch (error) {
    console.error("[obru] semantic search fell back", error);
    const { data: rows } = await supabase
      .from("memories")
      .select(
        "id, title, summary, capture_type, image_path, keywords, categories, structured, source_text, created_at",
      )
      .eq("user_id", userId)
      .ilike("search_text", `%${query.toLowerCase()}%`)
      .order("created_at", { ascending: false })
      .limit(8);
    results = (rows ?? []).map((r) => ({
      ...r,
      structured: (r.structured ?? {}) as Record<
        string,
        string | number | boolean | null | string[] | number[]
      >,
      similarity: 0.5,
    }));
  }

  results = results.filter((r) => r.similarity > 0.18).slice(0, 6);

  if (results.length === 0) {
    return { results: [], answer: "", confident: false };
  }

  let answer = "";
  let confident = false;
  try {
    const reply = await answerFromMemories(
      query,
      results.map((r) => ({
        id: r.id,
        title: r.title,
        summary: r.summary,
        created_at: r.created_at,
        structured: r.structured,
        source_text: r.source_text,
      })),
    );
    answer = reply.answer;
    confident = reply.confident;
  } catch {
    answer = "";
  }

  return { results, answer, confident };
}
