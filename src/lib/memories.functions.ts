import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { createMemoryRecord, understandAndSaveMemory, searchMemories } from "./memory.service";

const createSchema = z.object({
  captureType: z.enum(["photo", "text"]),
  text: z.string().max(20000).optional(),
  imagePath: z.string().max(500).optional(),
});

export const createMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => createSchema.parse(input))
  .handler(async ({ data, context }) => {
    return createMemoryRecord(context.supabase, context.userId, data);
  });

export const processMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    return understandAndSaveMemory(context.supabase, context.userId, data.id);
  });

export const searchMemoriesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ query: z.string().min(1).max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    return searchMemories(context.supabase, context.userId, data.query.trim());
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: memory } = await context.supabase
      .from("memories")
      .select("image_path")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();

    const { error } = await context.supabase
      .from("memories")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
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
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error("Obru couldn't save those changes.");
    return { ok: true };
  });

export const retryMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("memories")
      .update({ status: "processing", processing_error: null })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error("Obru couldn't retry this memory.");
    return understandAndSaveMemory(context.supabase, context.userId, data.id);
  });
