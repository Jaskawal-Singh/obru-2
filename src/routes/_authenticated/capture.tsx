import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { createMemory } from "@/lib/memories.functions";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Sparkles } from "lucide-react";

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

function Capture() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useServerFn(createMemory);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSave(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (isSaving) return;

    const trimmedContent = content.trim();
    if (!trimmedContent) {
      toast.error("Please enter some text for your memory.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      await create({
        data: {
          title: title.trim() || undefined,
          content: trimmedContent,
        },
      });

      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Memory saved.");
      navigate({ to: "/home" });
    } catch (err) {
      console.error("[obru] Save memory error:", err);
      const safeMessage = "Obru couldn't save this memory right now. Please try again.";
      setErrorMessage(safeMessage);
      toast.error(safeMessage);
    } finally {
      setIsSaving(false);
    }
  }

  const isFormValid = content.trim().length > 0;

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
            Content
          </label>
          <textarea
            id="memory-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={isSaving}
            rows={8}
            required
            placeholder="Type or paste what you want Obru to remember…"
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
                <span>Saving memory…</span>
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
