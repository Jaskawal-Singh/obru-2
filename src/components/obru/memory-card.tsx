import { Link } from "@tanstack/react-router";
import { friendlyDate, type Memory } from "@/lib/memory-client";
import { FileText, Loader2, AlertCircle, Image as ImageIcon, Clock } from "lucide-react";

export function MemoryCard({ memory }: { memory: Memory }) {
  const hasImage =
    Boolean(memory.source_metadata && (memory.source_metadata as Record<string, unknown>)["has_image"]) ||
    Boolean(memory.assets && memory.assets.length > 0);

  const displayTitle =
    memory.title?.trim() ||
    memory.content?.trim().split("\n")[0]?.slice(0, 50) ||
    (hasImage ? "Photo memory" : "Untitled memory");

  const displaySnippet =
    memory.content?.trim() || memory.summary?.trim() || (hasImage ? "Photo captured" : "");

  const statusBadge =
    memory.status === "captured" ? (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Clock className="size-3" /> Queued
      </span>
    ) : memory.status === "processing" ? (
      <span className="inline-flex items-center gap-1 text-xs text-primary font-medium">
        <Loader2 className="size-3 animate-spin" /> Processing…
      </span>
    ) : memory.status === "failed" ? (
      <span className="inline-flex items-center gap-1 text-xs text-destructive font-medium">
        <AlertCircle className="size-3" /> Processing failed
      </span>
    ) : null;

  return (
    <Link
      to="/memory/$id"
      params={{ id: memory.id }}
      className="surface rise flex items-start gap-4 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"
    >
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        {hasImage ? (
          <ImageIcon className="size-5 text-primary" />
        ) : (
          <FileText className="size-5 text-primary" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="truncate text-base font-medium">{displayTitle}</h3>
          <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">
            {friendlyDate(memory.created_at)}
          </span>
        </div>
        {statusBadge && <div className="mt-1">{statusBadge}</div>}
        {displaySnippet && (
          <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground leading-relaxed">
            {displaySnippet}
          </p>
        )}
      </div>
    </Link>
  );
}
