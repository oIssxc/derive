export function PageLoading() {
  return (
    <div className="grid min-h-[40vh] place-items-center" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="size-2 animate-ping rounded-full bg-[var(--accent)]" /> Loading…
      </div>
    </div>
  );
}
