import { supabase } from "@/integrations/supabase/client";

export type Memory = {
  id: string;
  title: string;
  summary: string;
  capture_type: string;
  image_path: string | null;
  keywords: string[];
  categories: string[];
  structured: Record<string, unknown>;
  source_text: string | null;
  status: string;
  processing_error: string | null;
  created_at: string;
};

export const SELECT =
  "id, title, summary, capture_type, image_path, keywords, categories, structured, source_text, status, processing_error, created_at";

export async function listMemories(limit = 20): Promise<Memory[]> {
  const { data, error } = await supabase
    .from("memories")
    .select(SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Obru couldn't load your memories.");
  return (data ?? []) as unknown as Memory[];
}

export async function getMemory(id: string): Promise<Memory | null> {
  const { data, error } = await supabase.from("memories").select(SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error("Obru couldn't open this memory.");
  return (data as unknown as Memory) ?? null;
}

export async function signedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from("captures").createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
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
