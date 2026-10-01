import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { deleteMemory, updateMemory, retryMemory } from "@/lib/memories.functions";
import { friendlyDate, getMemory, getAssetSignedUrl } from "@/lib/memory-client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Copy,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
  AlertCircle,
  Clock,
  CheckCircle2,
  RotateCcw,
  Sparkles,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/memory/$id")({
  head: () => ({
    meta: [
      { title: "Memory — Obru" },
      { name: "description", content: "A memory you asked Obru to keep." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Memory — Obru" },
      { property: "og:description", content: "Capture once. Find anytime." },
    ],
  }),
  component: MemoryDetail,
});

function MemoryDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const remove = useServerFn(deleteMemory);
  const save = useServerFn(updateMemory);
  const retry = useServerFn(retryMemory);

  const {
    data: memory,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["memory", id],
    queryFn: () => getMemory(id),
    refetchInterval: (query) => {
      const st = query.state.data?.status;
      return st === "captured" || st === "processing" ? 2000 : false;
    },
  });

  const primaryAsset = memory?.assets?.[0];
  const ocrChunk = memory?.chunks?.find((c) => c.chunk_type === "ocr_text");

  const {
    data: signedUrl,
    isLoading: isImageLoading,
    isError: isImageError,
  } = useQuery({
    queryKey: ["asset-signed-url", primaryAsset?.storage_path],
    queryFn: () => getAssetSignedUrl(primaryAsset!.storage_path),
    enabled: !!primaryAsset?.storage_path,
    staleTime: 1000 * 60 * 30, // 30 minutes
  });

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    if (!memory) return;
    setTitle(memory.title ?? "");
    setContent(memory.content ?? "");
  }, [memory]);

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <span className="ember breathe size-10 rounded-full" />
      </main>
    );
  }

  if (isError || !memory) {
    return (
      <main className="mx-auto w-full max-w-md px-5 pt-16 text-center">
        <h1 className="text-2xl">This memory isn't here</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          It may have been deleted or does not belong to this account.
        </p>
        <Link
          to="/home"
          className="ember mt-8 inline-flex h-12 items-center rounded-full px-8 text-sm font-medium"
        >
          Back to memories
        </Link>
      </main>
    );
  }

  async function copyContent() {
    const parts = [
      memory!.title,
      memory!.content,
      ocrChunk?.content ? `[Extracted Text]\n${ocrChunk.content}` : null,
    ].filter(Boolean);
    const textToCopy = parts.join("\n\n");
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Couldn't copy to clipboard.");
    }
  }

  async function handleRetry() {
    setIsRetrying(true);
    try {
      await retry({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["memory", id] });
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Processing restarted.");
    } catch (err) {
      console.error("[obru] Retry failed:", err);
      toast.error("Obru couldn't restart processing right now.");
    } finally {
      setIsRetrying(false);
    }
  }

  async function commitEdit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmedContent = content.trim();
    if (!trimmedContent && !primaryAsset) {
      toast.error("Memory content cannot be empty.");
      return;
    }

    setIsSavingEdit(true);
    try {
      await save({
        data: {
          id,
          title: title.trim() || undefined,
          content: trimmedContent || undefined,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["memory", id] });
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      setEditing(false);
      toast.success("Memory updated.");
    } catch (err) {
      console.error("[obru] update failed:", err);
      toast.error("Obru couldn't save those changes.");
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function destroy() {
    if (!confirm("Delete this memory? This cannot be undone.")) return;
    setIsDeleting(true);
    try {
      await remove({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Memory deleted.");
      navigate({ to: "/home", replace: true });
    } catch (err) {
      console.error("[obru] delete failed:", err);
      toast.error("Obru couldn't delete this memory.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-20 pt-8">
      <header className="flex items-center justify-between">
        <Link
          to="/home"
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
          aria-label="Back to feed"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <span className="text-xs text-muted-foreground">
          Captured {friendlyDate(memory.created_at)}
        </span>
      </header>

      <div className="rise mt-6 space-y-6">
        {editing ? (
          <form onSubmit={commitEdit} className="space-y-4">
            <div className="surface p-4">
              <label
                htmlFor="edit-title"
                className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground"
              >
                Title (optional)
              </label>
              <input
                id="edit-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                placeholder="Title"
                className="w-full bg-transparent text-lg font-medium outline-none placeholder:text-muted-foreground/60"
              />
            </div>

            <div className="surface p-4">
              <label
                htmlFor="edit-content"
                className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground"
              >
                {primaryAsset ? "Notes (optional)" : "Content"}
              </label>
              <textarea
                id="edit-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={primaryAsset ? 4 : 8}
                placeholder={primaryAsset ? "Add or edit notes…" : "Memory content…"}
                className="w-full resize-none bg-transparent text-base leading-relaxed outline-none"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setTitle(memory.title ?? "");
                  setContent(memory.content ?? "");
                  setEditing(false);
                }}
                disabled={isSavingEdit}
                className="surface flex h-12 flex-1 items-center justify-center gap-1.5 text-sm font-medium"
              >
                <X className="size-4" /> Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEdit || (!content.trim() && !primaryAsset)}
                className="ember flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-medium"
              >
                {isSavingEdit ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Check className="size-4" />
                )}
                Save
              </button>
            </div>
          </form>
        ) : (
          <>
            <div>
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-2xl font-normal leading-snug">
                  {memory.title?.trim() || "Untitled memory"}
                </h1>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {memory.status === "captured" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    <Clock className="size-3" /> Queued
                  </span>
                )}
                {memory.status === "processing" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    <Loader2 className="size-3 animate-spin" /> Processing…
                  </span>
                )}
                {memory.status === "failed" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">
                    <AlertCircle className="size-3" /> Processing failed
                  </span>
                )}
                {memory.status === "ready" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="size-3" /> Ready
                  </span>
                )}
              </div>
            </div>

            {/* Photo Attachment */}
            {primaryAsset && (
              <div className="surface overflow-hidden rounded-2xl p-2.5">
                {isImageLoading ? (
                  <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-muted/20">
                    <span className="ember breathe size-6 rounded-full" />
                  </div>
                ) : isImageError || !signedUrl ? (
                  <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl bg-destructive/5 p-4 text-center text-destructive">
                    <AlertCircle className="mb-1.5 size-5" />
                    <p className="text-xs">Image could not be loaded</p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl bg-black/5 dark:bg-black/30">
                    <img
                      src={signedUrl}
                      alt={memory.title || "Captured photo"}
                      className="max-h-[500px] w-full rounded-xl object-contain"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Processing Failed Notice & Retry */}
            {memory.status === "failed" && (
              <div className="surface rounded-2xl border border-destructive/20 bg-destructive/5 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                    <div>
                      <p className="text-sm font-medium text-destructive">Processing failed</p>
                      <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                        {memory.processing_error || "Text extraction could not be completed."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetry}
                    disabled={isRetrying}
                    className="surface flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent active:scale-95 disabled:opacity-50"
                  >
                    <RotateCcw className={`size-3.5 ${isRetrying ? "animate-spin" : ""}`} />
                    <span>{isRetrying ? "Retrying…" : "Retry"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Processing State Notice */}
            {memory.status === "processing" && (
              <div className="surface flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">Processing…</p>
                  <p className="text-xs text-muted-foreground">Extracting text from image in background.</p>
                </div>
              </div>
            )}

            {/* Extracted Text (OCR) */}
            {ocrChunk && ocrChunk.content && (
              <section className="surface p-5">
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
                    <Sparkles className="size-3.5 text-primary" />
                    Extracted Text
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(ocrChunk.content);
                      toast.success("Extracted text copied to clipboard.");
                    }}
                    className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Copy extracted text"
                  >
                    <Copy className="size-3" />
                    <span>Copy</span>
                  </button>
                </div>
                <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
                  {ocrChunk.content}
                </div>
              </section>
            )}

            {/* Stored Text Content */}
            {(memory.content || !primaryAsset) && (
              <section className="surface p-5">
                <h2 className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                  {primaryAsset ? "Notes" : "Stored Content"}
                </h2>
                <div className="whitespace-pre-wrap text-base leading-relaxed text-foreground">
                  {memory.content || (
                    <span className="text-muted-foreground italic">No text content stored.</span>
                  )}
                </div>
              </section>
            )}

            <div className="grid grid-cols-3 gap-3 pt-2">
              <button
                onClick={copyContent}
                className="surface flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium transition-transform active:scale-95"
              >
                <Copy className="size-4 text-primary" />
                <span>Copy</span>
              </button>
              <button
                onClick={() => setEditing(true)}
                className="surface flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium transition-transform active:scale-95"
              >
                <Pencil className="size-4 text-primary" />
                <span>Edit</span>
              </button>
              <button
                onClick={destroy}
                disabled={isDeleting}
                className="surface flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium text-destructive transition-transform active:scale-95 disabled:opacity-50"
              >
                <Trash2 className="size-4" />
                <span>{isDeleting ? "Deleting…" : "Delete"}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
