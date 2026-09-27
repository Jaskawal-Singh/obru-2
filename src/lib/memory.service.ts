/**
 * Obru domain service.
 *
 * This is the orchestration layer between the UI/server functions and the
 * persistence layer. It is server-only and contains business rules for creating,
 * updating, and searching memories in public.memories.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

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

export async function understandAndSaveMemory(
  supabase: SupabaseClient<Database>,
  userId: string,
  memoryId: string,
): Promise<{ id: string; title: string | null; summary: string | null }> {
  const { data: memory, error: fetchError } = await supabase
    .from("memories")
    .select("id, title, content, status")
    .eq("id", memoryId)
    .eq("user_id", userId)
    .single();

  if (fetchError || !memory) {
    console.error("[obru] understandAndSaveMemory fetch failed", fetchError);
    throw new Error("Obru couldn't find this memory.");
  }

  // Placeholder for future AI processing slice. Status is already 'captured'.
  return { id: memory.id, title: memory.title, summary: null };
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

  const results: SearchResult[] = (rows ?? []).map((r) => ({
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
