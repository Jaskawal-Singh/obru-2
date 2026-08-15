import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { friendlyDate, signedUrl, type Memory } from "@/lib/memory-client";
import { ImageIcon, FileText, Loader2, AlertCircle } from "lucide-react";

export function CaptureThumb({ memory, className = "" }: { memory: Memory; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    signedUrl(memory.image_path).then((value) => {
      if (active) setUrl(value);
    });
    return () => {
      active = false;
    };
  }, [memory.image_path]);

  if (!memory.image_path) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl bg-accent text-accent-foreground ${className}`}
      >
        <FileText className="size-5" />
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-xl bg-muted ${className}`}>
      {url ? (
        <img src={url} alt={memory.title} className="size-full object-cover" loading="lazy" />
      ) : (
        <div className="flex size-full items-center justify-center text-muted-foreground">
          <ImageIcon className="size-5" />
        </div>
      )}
    </div>
  );
}

export function MemoryCard({ memory }: { memory: Memory }) {
  const detail = Object.entries(memory.structured ?? {})
    .filter(([kind]) =>
      ["phone", "email", "url", "address", "location", "date", "price"].includes(kind),
    )
    .slice(0, 2)
    .map(([, value]) => (Array.isArray(value) ? value[0] : value))
    .filter(Boolean) as string[];

  const statusBadge =
    memory.status === "processing" ? (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Loader2 className="size-3 animate-spin" /> Understanding…
      </span>
    ) : memory.status === "failed" ? (
      <span className="inline-flex items-center gap-1 text-xs text-destructive">
        <AlertCircle className="size-3" /> Couldn't read
      </span>
    ) : null;

  return (
    <Link
      to="/memory/$id"
      params={{ id: memory.id }}
      className="surface rise flex gap-4 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"
    >
      <CaptureThumb memory={memory} className="size-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="truncate text-base font-medium">{memory.title}</h3>
          <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">
            {friendlyDate(memory.created_at)}
          </span>
        </div>
        {statusBadge && <div className="mt-1">{statusBadge}</div>}
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{memory.summary}</p>
        {detail.length > 0 && (
          <p className="mt-2 truncate text-sm font-medium text-primary">{detail.join(" · ")}</p>
        )}
      </div>
    </Link>
  );
}
