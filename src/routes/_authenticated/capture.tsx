import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { createMemory } from "@/lib/memories.functions";
import { prepareImage, uploadCapture } from "@/lib/memory-client";
import { toast } from "sonner";
import { ArrowLeft, Camera, ImagePlus, Loader2, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/capture")({
  head: () => ({
    meta: [
      { title: "Capture — Obru" },
      { name: "description", content: "Save a photo or a note and let Obru remember it for you." },
      { property: "og:title", content: "Capture — Obru" },
      { property: "og:description", content: "Capture once. Find anytime." },
    ],
  }),
  component: Capture,
});

function Capture() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useServerFn(createMemory);
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      const prepared = await prepareImage(file);
      setPreview(prepared.dataUrl);
      setBlob(prepared.blob);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That file couldn't be used.");
    }
  }

  async function remember() {
    if (saving) return;
    if (!blob && !text.trim()) {
      toast.error("Add a photo or a few words first.");
      return;
    }
    setSaving(true);
    try {
      let imagePath: string | undefined;
      if (blob) imagePath = await uploadCapture(blob);

      const memory = await save({
        data: {
          captureType: blob ? "photo" : "text",
          text: text.trim() || undefined,
          imagePath,
        },
      });

      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Obru will remember this.");
      navigate({ to: "/memory/$id", params: { id: memory.id }, replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error && error.message && error.message.length < 120
          ? error.message
          : "Obru couldn't save that. Please try again.",
      );
      setSaving(false);
    }
  }

  if (saving) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-8 text-center">
        <span className="ember breathe flex size-16 rounded-full" />
        <h1 className="mt-8 text-2xl">Remembering this…</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Obru is reading your capture and picking out what matters.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-32 pt-8">
      <header className="flex items-center gap-3">
        <Link
          to="/home"
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
          aria-label="Back"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-2xl">Capture</h1>
      </header>

      <div className="rise mt-8 space-y-4">
        {preview ? (
          <div className="surface relative overflow-hidden p-0">
            <img src={preview} alt="Your capture" className="max-h-96 w-full object-cover" />
            <button
              onClick={() => {
                setPreview(null);
                setBlob(null);
              }}
              aria-label="Remove photo"
              className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-card/90 shadow-[var(--shadow-soft)]"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => cameraRef.current?.click()}
              className="surface flex flex-col items-center gap-3 py-8 transition-transform active:scale-[0.98]"
            >
              <Camera className="size-6 text-primary" />
              <span className="text-sm font-medium">Take photo</span>
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="surface flex flex-col items-center gap-3 py-8 transition-transform active:scale-[0.98]"
            >
              <ImagePlus className="size-6 text-primary" />
              <span className="text-sm font-medium">Upload image</span>
            </button>
          </div>
        )}

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />

        <div className="surface p-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="Or paste / type anything you want to remember…"
            className="w-full resize-none bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>

      <button
        onClick={remember}
        className="ember fixed bottom-7 left-1/2 flex h-16 w-[min(22rem,calc(100vw-2.5rem))] -translate-x-1/2 items-center justify-center gap-2 rounded-full text-base font-medium shadow-[var(--shadow-lift)] transition-transform active:scale-[0.98]"
      >
        {saving ? <Loader2 className="size-5 animate-spin" /> : "Remember this"}
      </button>
    </main>
  );
}