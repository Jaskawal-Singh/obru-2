import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { deleteMemory, updateMemory, retryMemory } from "@/lib/memories.functions";
import { friendlyDate, getMemory, signedUrl } from "@/lib/memory-client";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, Copy, Pencil, Share2, Trash2, Check, RotateCcw, Loader2 } from "lucide-react";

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

const LABELS: Record<string, string> = {
  phone: "Phone",
  email: "Email",
  url: "Link",
  person: "Person",
  business: "Business",
  address: "Address",
  location: "Location",
  date: "Date",
  time: "Time",
  price: "Price",
  product: "Product",
  instruction: "Instructions",
  note: "Note",
  other: "Detail",
};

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
    refetch,
  } = useQuery({
    queryKey: ["memory", id],
    queryFn: () => getMemory(id),
  });

  const [url, setUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");

  useEffect(() => {
    if (!memory) return;
    setTitle(memory.title);
    setSummary(memory.summary);
    let active = true;
    signedUrl(memory.image_path).then((value) => active && setUrl(value));
    return () => {
      active = false;
    };
  }, [memory]);

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <span className="ember breathe size-10 rounded-full" />
      </main>
    );
  }

  if (!memory) {
    return (
      <main className="mx-auto w-full max-w-md px-5 pt-16 text-center">
        <h1 className="text-2xl">This memory isn't here</h1>
        <p className="mt-2 text-sm text-muted-foreground">It may have been deleted.</p>
        <Link
          to="/home"
          className="ember mt-8 inline-flex h-12 items-center rounded-full px-8 text-sm"
        >
          Back home
        </Link>
      </main>
    );
  }

  const details = Object.entries(memory.structured ?? {}).flatMap(([kind, value]) =>
    (Array.isArray(value) ? value : [value]).map((v) => ({ kind, value: String(v) })),
  );

  const shareText = [
    memory.title,
    memory.summary,
    ...details.map((d) => `${LABELS[d.kind] ?? d.kind}: ${d.value}`),
  ]
    .filter(Boolean)
    .join("\n");

  async function copyAll() {
    await navigator.clipboard.writeText(shareText);
    toast.success("Copied to your clipboard.");
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: memory!.title, text: shareText });
      } catch {
        /* dismissed */
      }
    } else {
      await copyAll();
    }
  }

  async function commitEdit() {
    try {
      await save({ data: { id, title: title.trim() || memory!.title, summary } });
      await queryClient.invalidateQueries({ queryKey: ["memory", id] });
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      setEditing(false);
      toast.success("Saved.");
    } catch {
      toast.error("Those changes couldn't be saved.");
    }
  }

  async function destroy() {
    if (!confirm("Delete this memory? This can't be undone.")) return;
    try {
      await remove({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Memory deleted.");
      navigate({ to: "/home", replace: true });
    } catch {
      toast.error("Obru couldn't delete this memory.");
    }
  }

  async function handleRetry() {
    try {
      await retry({ data: { id } });
      await refetch();
      await queryClient.invalidateQueries({ queryKey: ["memories"] });
      toast.success("Obru understood this memory.");
    } catch {
      toast.error("Obru still couldn't understand this memory.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-16 pt-8">
      <header className="flex items-center justify-between">
        <Link
          to="/home"
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
          aria-label="Back"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <span className="text-xs text-muted-foreground">
          Captured {friendlyDate(memory.created_at)}
        </span>
      </header>

      <div className="rise mt-6">
        {(memory.status === "processing" || memory.status === "failed") && (
          <div
            className={`surface mb-6 flex items-center gap-4 p-4 ${
              memory.status === "failed" ? "border-destructive/30 bg-destructive/5" : ""
            }`}
          >
            {memory.status === "processing" ? (
              <>
                <Loader2 className="size-5 animate-spin text-primary" />
                <div>
                  <p className="text-sm font-medium">Obru is still understanding this…</p>
                  <p className="text-xs text-muted-foreground">Check back in a moment.</p>
                </div>
              </>
            ) : (
              <>
                <RotateCcw className="size-5 text-destructive" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Obru didn't understand this</p>
                  <p className="text-xs text-muted-foreground">
                    {memory.processing_error || "Something went wrong while reading this capture."}
                  </p>
                </div>
                <button
                  onClick={handleRetry}
                  className="ember flex h-9 items-center justify-center rounded-full px-4 text-xs font-medium"
                >
                  Retry
                </button>
              </>
            )}
          </div>
        )}

        {editing ? (
          <div className="space-y-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-12 rounded-2xl bg-card text-lg"
            />
            <div className="surface p-4">
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={4}
                className="w-full resize-none bg-transparent text-sm outline-none"
              />
            </div>
            <button
              onClick={commitEdit}
              className="ember flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-medium"
            >
              <Check className="size-4" /> Save changes
            </button>
          </div>
        ) : (
          <>
            <h1 className="text-3xl leading-tight">{memory.title}</h1>
            {memory.summary && (
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                {memory.summary}
              </p>
            )}
          </>
        )}

        {memory.categories.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {memory.categories.map((c) => (
              <span
                key={c}
                className="rounded-full bg-accent px-3 py-1 text-xs capitalize text-accent-foreground"
              >
                {c}
              </span>
            ))}
          </div>
        )}

        {details.length > 0 && (
          <section className="surface mt-7 divide-y divide-border p-0">
            {details.map((d, i) => (
              <div
                key={`${d.kind}-${i}`}
                className="flex items-start justify-between gap-4 px-4 py-3.5"
              >
                <span className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                  {LABELS[d.kind] ?? d.kind}
                </span>
                <span className="max-w-[60%] break-words text-right text-sm font-medium">
                  {d.kind === "phone" ? (
                    <a href={`tel:${d.value.replace(/\s/g, "")}`} className="text-primary">
                      {d.value}
                    </a>
                  ) : d.kind === "url" ? (
                    <a href={d.value} target="_blank" rel="noreferrer" className="text-primary">
                      {d.value}
                    </a>
                  ) : d.kind === "email" ? (
                    <a href={`mailto:${d.value}`} className="text-primary">
                      {d.value}
                    </a>
                  ) : (
                    d.value
                  )}
                </span>
              </div>
            ))}
          </section>
        )}

        <section className="mt-8">
          <h2 className="mb-3 px-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">
            Original capture
          </h2>
          {url && (
            <div className="surface overflow-hidden p-0">
              <img src={url} alt={memory.title} className="w-full object-cover" />
            </div>
          )}
          {memory.source_text && (
            <div className="surface mt-3 whitespace-pre-wrap p-4 text-sm leading-relaxed">
              {memory.source_text}
            </div>
          )}
          {!url && !memory.source_text && (
            <p className="text-sm text-muted-foreground">The original capture isn't available.</p>
          )}
        </section>

        <div className="mt-8 grid grid-cols-4 gap-2">
          <Action icon={Copy} label="Copy" onClick={copyAll} />
          <Action icon={Share2} label="Share" onClick={share} />
          <Action icon={Pencil} label="Edit" onClick={() => setEditing((v) => !v)} />
          <Action icon={Trash2} label="Delete" onClick={destroy} destructive />
        </div>
      </div>
    </main>
  );
}

function Action({
  icon: Icon,
  label,
  onClick,
  destructive = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`surface flex flex-col items-center gap-1.5 py-3 text-xs transition-transform active:scale-95 ${
        destructive ? "text-destructive" : ""
      }`}
    >
      <Icon className="size-4" />
      {label}
    </button>
  );
}
