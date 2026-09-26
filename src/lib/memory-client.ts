import { supabase } from "@/integrations/supabase/client";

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
  const { data, error } = await supabase
    .from("memories")
    .select(MEMORY_SELECT)
    .eq("id", id)
    .is("archived_at", null)
    .maybeSingle();
  if (error) {
    console.error("[obru] getMemory failed:", error);
    throw new Error("Obru couldn't open this memory.");
  }
  return (data as unknown as Memory) ?? null;
}

/** Downscale a photo so captures stay fast to upload and understand. */
export async function prepareImage(file: File): Promise<{ dataUrl: string; blob: Blob }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("That file type isn't supported. Try a photo instead.");
  }
  const bitmap = await createImageBitmap(file);
  const max = 1400;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Obru couldn't read that image.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.82),
  );
  if (!blob) throw new Error("Obru couldn't read that image.");
  return { dataUrl, blob };
}

export async function uploadCapture(blob: Blob): Promise<string> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error("Please sign in again.");
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("captures")
    .upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw new Error("That photo couldn't be uploaded. Check your connection.");
  return path;
}

export function friendlyDate(iso: string): string {
  const date = new Date(iso);
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
