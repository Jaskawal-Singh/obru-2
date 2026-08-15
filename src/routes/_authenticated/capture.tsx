import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { createMemory, processMemory } from "@/lib/memories.functions";
import { prepareImage, uploadCapture } from "@/lib/memory-client";
import { toast } from "sonner";
import { ArrowLeft, Camera, ImagePlus, Loader2, X, RotateCcw } from "lucide-react";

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

type Phase = "idle" | "uploading" | "processing" | "error";

function Capture() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useServerFn(createMemory);
  const process = useServerFn(processMemory);
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [memoryId, setMemoryId] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      const prepared = await prepareImage(file);
      setPreview(prepared.dataUrl);
      setBlob(prepared.blob);
      setError(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That file couldn't be used.");
    }
  }

  async function remember() {
    if (phase !== "idle") return;
    if (!blob && !text.trim()) {
      toast.error("Add a photo or a few words first.");
      return;
    }
    setPhase("uploading");
    setError(null);

    let imagePath: string | undefined;
    try {
      if (blob) imagePath = await uploadCapture(blob);
    } catch (err) {
      setPhase("error");
      setError(err instanceof Error ? err.message : "That photo couldn't be uploaded.");
      return;
    }

    setPhase("processing");
    let memory;
    try {
      memory = await create({
        data: {
          captureType: blob ? "photo" : "text",
          text: text.trim() || undefined,
          imagePath,
        },
      });
      setMemoryId(memory.id);
    } catch (err) {
      setPhase("error");
      setError(err instanceof Error ? err.message : "Obru couldn't save that.");
      return;
    }

    try {
      await process({ data: { id: memory.id } });
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Obru will remember this.");
      navigate({ to: "/memory/$id", params: { id: memory.id }, replace: true });
    } catch (err) {
      setPhase("error");
      setMemoryId(memory.id);
      setError(err instanceof Error ? err.message : "Obru couldn't understand that.");
    }
  }

  async function retry() {
    if (!memoryId || phase !== "error") return;
    setPhase("processing");
    setError(null);
    try {
      await process({ data: { id: memoryId } });
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Obru will remember this.");
      navigate({ to: "/memory/$id", params: { id: memoryId }, replace: true });
    } catch (err) {
      setPhase("error");
      setError(err instanceof Error ? err.message : "Obru couldn't understand that.");
    }
  }

  if (phase === "uploading" || phase === "processing") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-8 text-center">
        <span className="ember breathe flex size-16 rounded-full" />
        <h1 className="mt-8 text-2xl">
          {phase === "uploading" ? "Uploading your capture…" : "Understanding this…"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {phase === "uploading"
            ? "Obru is saving your photo safely."
            : "Obru is reading your capture and picking out what matters."}
        </p>
      </main>
    );
  }

  if (phase === "error") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-8 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <X className="size-7" />
        </span>
        <h1 className="mt-8 text-2xl">This didn't save</h1>
        <p className="mt-2 max-w-xs text-sm text-muted-foreground">{error}</p>
        <div className="mt-8 flex gap-3">
          <button
            onClick={() => setPhase("idle")}
            className="surface inline-flex h-12 items-center justify-center px-6 text-sm font-medium"
          >
            Go back
          </button>
          {memoryId && (
            <button
              onClick={retry}
              className="ember inline-flex h-12 items-center justify-center gap-2 px-6 text-sm font-medium"
            >
              <RotateCcw className="size-4" /> Try again
            </button>
          )}
        </div>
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
        Remember this
      </button>
    </main>
  );
}
