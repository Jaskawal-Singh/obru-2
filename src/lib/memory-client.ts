import { supabase } from "@/integrations/supabase/client";

export type MemoryAsset = {
  id: string;
  memory_id: string;
  user_id: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  original_filename: string | null;
  created_at: string;
};

export type MemoryChunk = {
  id: string;
  memory_id: string;
  user_id: string;
  chunk_index: number;
  chunk_type: string;
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type Memory = {
  id: string;
  user_id: string;
  title: string | null;
  content: string | null;
  summary: string | null;
  status: string;
  processing_error: string | null;
  source_metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  assets?: MemoryAsset[];
  chunks?: MemoryChunk[];
};

export const MEMORY_SELECT =
  "id, user_id, title, content, summary, status, processing_error, source_metadata, created_at, updated_at, archived_at";

export async function listMemories(limit = 20): Promise<Memory[]> {
  const { data, error } = await supabase
    .from("memories")
    .select(MEMORY_SELECT)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[obru] listMemories failed:", error);
    throw new Error("Obru couldn't load your memories.");
  }
  return (data ?? []) as unknown as Memory[];
}

export async function getMemory(id: string): Promise<Memory | null> {
  const { data: memory, error } = await supabase
    .from("memories")
    .select(MEMORY_SELECT)
    .eq("id", id)
    .is("archived_at", null)
    .maybeSingle();

  if (error) {
    console.error("[obru] getMemory failed:", error);
    throw new Error("Obru couldn't open this memory.");
  }

  if (!memory) return null;

  const { data: assets, error: assetError } = await supabase
    .from("memory_assets")
    .select("id, memory_id, user_id, storage_path, mime_type, file_size_bytes, original_filename, created_at")
    .eq("memory_id", id)
    .order("created_at", { ascending: true });

  if (assetError) {
    console.error("[obru] getMemory assets failed:", assetError);
  }

  const { data: chunks, error: chunkError } = await supabase
    .from("memory_chunks")
    .select("id, memory_id, user_id, chunk_index, chunk_type, content, metadata, created_at")
    .eq("memory_id", id)
    .order("chunk_index", { ascending: true });

  if (chunkError) {
    console.error("[obru] getMemory chunks failed:", chunkError);
  }

  return {
    ...(memory as unknown as Memory),
    assets: (assets as MemoryAsset[]) ?? [],
    chunks: (chunks as MemoryChunk[]) ?? [],
  };
}

export function getImageExtension(filename: string, mimeType: string): string {
  const nameParts = filename.split(".");
  if (nameParts.length > 1) {
    const ext = nameParts.pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (ext && ["jpg", "jpeg", "png", "webp", "gif", "heic", "svg", "bmp", "avif"].includes(ext)) {
      return ext === "jpeg" ? "jpg" : ext;
    }
  }

  switch (mimeType.toLowerCase()) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    case "image/svg+xml":
      return "svg";
    case "image/avif":
      return "avif";
    case "image/heic":
      return "heic";
    case "image/jpeg":
    default:
      return "jpg";
  }
}

export async function getAssetSignedUrl(storagePath: string, expiresIn = 3600): Promise<string> {
  const { data, error } = await supabase.storage
    .from("captures")
    .createSignedUrl(storagePath, expiresIn);

  if (error || !data?.signedUrl) {
    console.error("[obru] createSignedUrl failed:", error?.message);
    throw new Error("Could not load image.");
  }

  return data.signedUrl;
}

export type SaveMemoryWithAssetInput = {
  createMemoryFn: (payload: {
    data: {
      title?: string | undefined;
      content?: string | undefined;
      hasImage?: boolean | undefined;
    };
  }) => Promise<{
    id: string;
    title: string | null;
    content: string | null;
  }>;
  processMemoryFn?: (payload: {
    data: { id: string };
  }) => Promise<unknown>;
  title?: string | undefined;
  content?: string | undefined;
  imageFile?: File | null | undefined;
};

export async function saveMemoryWithAsset({
  createMemoryFn,
  processMemoryFn,
  title,
  content,
  imageFile,
}: SaveMemoryWithAssetInput): Promise<{ id: string }> {
  // 1. Verify user session
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData.user?.id;
  if (!userId) {
    throw new Error("You must be signed in to create a memory.");
  }

  // 2. Step 1: Create memory record first
  const trimmedContent = content?.trim() || undefined;
  const trimmedTitle = title?.trim() || undefined;
  const hasImage = Boolean(imageFile);

  const memory = await createMemoryFn({
    data: {
      title: trimmedTitle,
      content: trimmedContent,
      hasImage,
    },
  });

  const memoryId = memory.id;

  // Text-only memory: done
  if (!imageFile) {
    if (processMemoryFn) {
      processMemoryFn({ data: { id: memoryId } }).catch((err) => {
        console.error("[obru-pipeline] Async processing trigger error (text):", err);
      });
    }
    return { id: memoryId };
  }

  // 3. Step 2: Upload image to private 'captures' bucket under canonical path
  const assetId = crypto.randomUUID();
  const ext = getImageExtension(imageFile.name, imageFile.type);
  const canonicalPath = `${userId}/${memoryId}/${assetId}.${ext}`;

  try {
    const { error: uploadError } = await supabase.storage
      .from("captures")
      .upload(canonicalPath, imageFile, {
        contentType: imageFile.type,
        upsert: false,
      });

    if (uploadError) {
      throw uploadError;
    }
  } catch (uploadErr) {
    console.error(
      "[obru-capture] Storage upload failed:",
      uploadErr instanceof Error ? uploadErr.message : "Unknown error",
    );
    // Cleanup created memory if upload failed
    try {
      await supabase.from("memories").delete().eq("id", memoryId);
      console.log("[obru-capture] Rollback: cleaned up orphaned memory", memoryId);
    } catch (cleanupErr) {
      console.error("[obru-capture] Rollback failed to delete memory:", cleanupErr);
    }
    throw new Error("Image upload failed. The memory was not saved.");
  }

  // 4. Step 3: Insert memory_assets record
  try {
    const { error: assetError } = await supabase.from("memory_assets").insert({
      id: assetId,
      memory_id: memoryId,
      user_id: userId,
      storage_path: canonicalPath,
      mime_type: imageFile.type,
      file_size_bytes: imageFile.size,
      original_filename: imageFile.name || null,
      asset_metadata: {},
    });

    if (assetError) {
      throw assetError;
    }
  } catch (assetErr) {
    console.error(
      "[obru-capture] Asset metadata insert failed:",
      assetErr instanceof Error ? assetErr.message : "Unknown error",
    );
    // Rollback: remove uploaded file and delete created memory
    try {
      await supabase.storage.from("captures").remove([canonicalPath]);
      console.log("[obru-capture] Rollback: removed uploaded storage object", canonicalPath);
    } catch (storageCleanupErr) {
      console.error("[obru-capture] Rollback failed to remove storage object:", storageCleanupErr);
    }

    try {
      await supabase.from("memories").delete().eq("id", memoryId);
      console.log("[obru-capture] Rollback: cleaned up orphaned memory", memoryId);
    } catch (memoryCleanupErr) {
      console.error("[obru-capture] Rollback failed to delete memory:", memoryCleanupErr);
    }

    throw new Error("Could not save image asset. The memory was not saved.");
  }

  // 5. Step 4: Trigger asynchronous processing seam (non-blocking)
  if (processMemoryFn) {
    processMemoryFn({ data: { id: memoryId } }).catch((err) => {
      console.error("[obru-pipeline] Async processing trigger error (image):", err);
    });
  }

  return { id: memoryId };
}

export function friendlyDate(iso: string): string {
  const date = new Date(iso);
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
