import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const captureSchema = z.object({
  captureType: z.enum(["photo", "text"]),
  text: z.string().max(20000).optional(),
  imagePath: z.string().max(500).optional(),
});

export const createMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => captureSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { understandCapture, embed, AiUnavailableError } = await import("./ai.server");

    if (!data.text?.trim() && !data.imagePath) {
      throw new Error("There's nothing to remember yet.");
    }

    // The image stays in storage; the model reads it through a short-lived
    // signed URL so we never push megabytes of base64 through the server.
    let imageUrl: string | undefined;
    if (data.imagePath) {
      const { data: signed, error: signedError } = await context.supabase.storage
        .from("captures")
        .createSignedUrl(data.imagePath, 600);
      if (signedError || !signed?.signedUrl) {
        console.error("[obru] signed url failed", signedError);
        throw new Error("Obru couldn't open that photo.");
      }
      imageUrl = signed.signedUrl;
    }

    let understanding;
    try {
      understanding = await understandCapture({
        text: data.text?.trim() || undefined,
        imageUrl,
      });
    } catch (error) {
      if (error instanceof AiUnavailableError) throw new Error(error.message);
      throw new Error("Obru couldn't understand that capture.");
    }

    const searchText = [
      understanding.title,
      understanding.summary,
      understanding.keywords.join(" "),
      understanding.categories.join(" "),
      understanding.entities.map((e) => `${e.label ?? e.kind} ${e.value}`).join(" "),
      data.text ?? "",
    ]
      .join("\n")
      .trim();

    let embedding: number[] | null = null;
    try {
      embedding = await embed(searchText);
    } catch {
      embedding = null; // keyword search still works
    }

    const { data: memory, error } = await context.supabase
      .from("memories")
      .insert({
        user_id: context.userId,
        capture_type: data.captureType,
        title: understanding.title,
        summary: understanding.summary,
        source_text: data.text?.trim() ?? null,
        image_path: data.imagePath ?? null,
        keywords: understanding.keywords,
        categories: understanding.categories,
        structured: understanding.structured as never,
        search_text: searchText.toLowerCase(),
        embedding: embedding ? (JSON.stringify(embedding) as never) : null,
      })
      .select("id, title, summary")
      .single();

    if (error || !memory) {
      console.error("[obru] save failed", error);
      throw new Error("Obru couldn't save this memory.");
    }

    if (understanding.entities.length > 0) {
      await context.supabase.from("memory_entities").insert(
        understanding.entities.slice(0, 40).map((e) => ({
          memory_id: memory.id,
          user_id: context.userId,
          kind: e.kind,
          label: e.label ?? null,
          value: e.value,
        })),
      );
    }

    return memory;
  });

export const searchMemories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ query: z.string().min(1).max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    const { embed, answerFromMemories } = await import("./ai.server");
    const query = data.query.trim();

    let results: any[] = [];
    try {
      const vector = await embed(query);
      const { data: matches, error } = await context.supabase.rpc("match_memories", {
        query_embedding: JSON.stringify(vector) as never,
        match_count: 8,
        keyword: query.toLowerCase(),
      });
      if (error) throw error;
      results = (matches ?? []) as any[];
    } catch (error) {
      console.error("[obru] semantic search fell back", error);
      const { data: rows } = await context.supabase
        .from("memories")
        .select("id, title, summary, capture_type, image_path, keywords, categories, structured, source_text, created_at")
        .ilike("search_text", `%${query.toLowerCase()}%`)
        .order("created_at", { ascending: false })
        .limit(8);
      results = (rows ?? []).map((r) => ({ ...r, similarity: 0.5 }));
    }

    results = results.filter((r) => (r.similarity ?? 0) > 0.18).slice(0, 6);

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
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: memory } = await context.supabase
      .from("memories")
      .select("image_path")
      .eq("id", data.id)
      .maybeSingle();

    const { error } = await context.supabase.from("memories").delete().eq("id", data.id);
    if (error) throw new Error("Obru couldn't delete this memory.");

    if (memory?.image_path) {
      await context.supabase.storage.from("captures").remove([memory.image_path]);
    }
    return { ok: true };
  });

export const updateMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().min(1).max(200),
        summary: z.string().max(2000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("memories")
      .update({ title: data.title, summary: data.summary })
      .eq("id", data.id);
    if (error) throw new Error("Obru couldn't save those changes.");
    return { ok: true };
  });