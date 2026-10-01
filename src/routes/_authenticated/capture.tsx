import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { createMemory, processMemory } from "@/lib/memories.functions";
import { saveMemoryWithAsset } from "@/lib/memory-client";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Image as ImageIcon, X, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/_authenticated/capture")({
  head: () => ({
    meta: [
      { title: "New Memory — Obru" },
      { name: "description", content: "Create a new memory in Obru." },
      { property: "og:title", content: "New Memory — Obru" },
      { property: "og:description", content: "Capture once. Find anytime." },
    ],
  }),
  component: Capture,
});

const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Capture() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useServerFn(createMemory);
  const process = useServerFn(processMemory);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Revoke preview URL on unmount or when image changes
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (e.g. JPG, PNG, WebP).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Validate size limit
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toast.error("Image is too large. Please select an image under 15 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Clean up previous preview URL
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const nextUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(nextUrl);
    setErrorMessage(null);
  }

  function handleRemoveImage() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSave(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (isSaving) return;

    const trimmedContent = content.trim();
    const hasImage = selectedFile !== null;

    if (!trimmedContent && !hasImage) {
      toast.error("Please enter some text or select an image for your memory.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const result = await saveMemoryWithAsset({
        createMemoryFn: create,
        processMemoryFn: process,
        title: title.trim() || undefined,
        content: trimmedContent || undefined,
        imageFile: selectedFile,
      });

      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Memory saved.");
      navigate({ to: "/memory/$id", params: { id: result.id } });
    } catch (err) {
      console.error("[obru] Save memory error:", err);
      const safeMessage =
        err instanceof Error ? err.message : "Obru couldn't save this memory right now. Please try again.";
      setErrorMessage(safeMessage);
      toast.error(safeMessage);
    } finally {
      setIsSaving(false);
    }
  }

  const isFormValid = content.trim().length > 0 || selectedFile !== null;

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-32 pt-8">
      <header className="flex items-center gap-3">
        <Link
          to="/home"
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
          aria-label="Back to memories"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-normal">New memory</h1>
          <p className="text-xs text-muted-foreground">Capture what you want to remember</p>
        </div>
      </header>

      <form onSubmit={handleSave} className="rise mt-8 space-y-4">
        {errorMessage && (
          <div className="surface border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {errorMessage}
          </div>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelect}
          disabled={isSaving}
        />

        {/* Image Attachment Section */}
        {previewUrl && selectedFile ? (
          <div className="surface overflow-hidden rounded-2xl p-3">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black/5 dark:bg-black/30">
              <img
                src={previewUrl}
                alt="Selected preview"
                className="size-full object-contain"
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSaving}
                  className="surface flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <RefreshCw className="size-3.5" />
                  <span>Change</span>
                </button>
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  disabled={isSaving}
                  className="surface flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  aria-label="Remove image"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSaving}
            className="surface flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-border/70 p-6 text-sm text-muted-foreground transition-all hover:border-primary/50 hover:bg-accent/40 active:scale-[0.99]"
          >
            <ImageIcon className="size-5 text-primary" />
            <span className="font-medium">Add a photo</span>
            <span className="text-xs text-muted-foreground/70">(optional)</span>
          </button>
        )}

        <div className="surface p-4">
          <label
            htmlFor="memory-title"
            className="mb-1.5 block text-xs uppercase tracking-wider text-muted-foreground"
          >
            Title (optional)
          </label>
          <input
            id="memory-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isSaving}
            maxLength={200}
            placeholder="e.g. Flight details, Books to read, Meeting note"
            className="w-full bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/60"
          />
        </div>

        <div className="surface p-4">
          <label
            htmlFor="memory-content"
            className="mb-1.5 block text-xs uppercase tracking-wider text-muted-foreground"
          >
            {selectedFile ? "Notes (optional)" : "Content"}
          </label>
          <textarea
            id="memory-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={isSaving}
            rows={selectedFile ? 4 : 8}
            placeholder={
              selectedFile
                ? "Add notes or context for this photo…"
                : "Type or paste what you want Obru to remember…"
            }
            className="w-full resize-none bg-transparent text-base leading-relaxed outline-none placeholder:text-muted-foreground/60"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSaving || !isFormValid}
            className="ember flex h-14 w-full items-center justify-center gap-2 rounded-full text-base font-medium shadow-[var(--shadow-lift)] transition-transform active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
          >
            {isSaving ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                <span>{selectedFile ? "Uploading & saving…" : "Saving memory…"}</span>
              </>
            ) : (
              <>
                <Plus className="size-5" />
                <span>Save memory</span>
              </>
            )}
          </button>
        </div>
      </form>
    </main>
  );
}
