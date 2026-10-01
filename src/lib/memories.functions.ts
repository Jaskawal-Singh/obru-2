import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  createMemoryRecord,
  processMemoryRecord,
  searchMemories,
} from "./memory.service";

const createSchema = z.object({
  title: z.string().max(200).optional(),
  content: z.string().max(20000).optional(),
  hasImage: z.boolean().optional(),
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
    return processMemoryRecord(context.supabase, context.userId, data.id);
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
    // Clean up any storage objects belonging to this memory before deletion
    const { data: assets } = await context.supabase
      .from("memory_assets")
      .select("storage_path")
      .eq("memory_id", data.id)
      .eq("user_id", context.userId);

    if (assets && assets.length > 0) {
      const paths = assets.map((a) => a.storage_path).filter(Boolean);
      if (paths.length > 0) {
        await context.supabase.storage.from("captures").remove(paths);
      }
    }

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
        content: z.string().max(20000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("memories")
      .update({
        title: data.title?.trim() || null,
        content: data.content?.trim() || null,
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
    return processMemoryRecord(context.supabase, context.userId, data.id, { isRetry: true });
  });
