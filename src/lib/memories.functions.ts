import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { createMemoryRecord, understandAndSaveMemory, searchMemories } from "./memory.service";

const createSchema = z.object({
  title: z.string().max(200).optional(),
  content: z.string().min(1, "Memory content cannot be empty").max(20000),
});

export const createMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => createSchema.parse(input))
  .handler(async ({ data, context }) => {
    return createMemoryRecord(context.supabase, context.userId, data);
  });

export const processMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    return understandAndSaveMemory(context.supabase, context.userId, data.id);
  });

export const searchMemoriesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ query: z.string().min(1).max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    return searchMemories(context.supabase, context.userId, data.query.trim());
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("memories")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);

    if (error) {
      console.error("[obru] deleteMemory failed:", error);
      throw new Error("Obru couldn't delete this memory.");
    }

    return { ok: true };
  });

export const updateMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().max(200).optional(),
        content: z.string().min(1, "Content cannot be empty").max(20000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("memories")
      .update({
        title: data.title?.trim() || null,
        content: data.content.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .eq("user_id", context.userId);

    if (error) {
      console.error("[obru] updateMemory failed:", error);
      throw new Error("Obru couldn't save those changes.");
    }

    return { ok: true };
  });

export const retryMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    return understandAndSaveMemory(context.supabase, context.userId, data.id);
  });
