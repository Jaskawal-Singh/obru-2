export function ObruMark({ className = "size-9" }: { className?: string }) {
  return (
    <span
      className={`ember inline-flex items-center justify-center rounded-full ${className}`}
      aria-hidden="true"
    >
      <span className="block size-1/3 rounded-full bg-primary-foreground/90" />
    </span>
  );
}

export function ObruWordmark({ subtitle = false }: { subtitle?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <ObruMark className="size-8" />
      <div className="leading-none">
        <div className="font-display text-2xl tracking-tight">Obru</div>
        {subtitle && (
          <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Capture once. Find anytime.
          </div>
        )}
      </div>
    </div>
  );
}
