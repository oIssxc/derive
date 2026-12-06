import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";

export function WidgetFrame({
  title,
  caption,
  children,
  controls,
}: {
  title: string;
  caption?: ReactNode;
  children: ReactNode;
  controls?: ReactNode;
}) {
  return (
    <figure
      className="no-print-break my-7 overflow-hidden rounded-2xl border border-[color-mix(in_oklab,var(--accent)_30%,#2a2a2a)] bg-panel"
      data-widget={title}
    >
      <figcaption className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
        <Sparkles className="size-3.5" /> Interactive · {title}
      </figcaption>
      <div className="p-3 sm:p-4">{children}</div>
      {controls && (
        <div className="space-y-3 border-t border-line px-4 py-3">
          {controls}
        </div>
      )}
      {caption && (
        <div className="border-t border-line px-4 py-3 text-sm text-muted">
          {caption}
        </div>
      )}
    </figure>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="w-28 shrink-0 text-muted">{label}</span>
      <input
        type="range"
        className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="w-20 text-right font-mono text-xs text-ink">
        {format ? format(value) : value}
      </span>
    </label>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-2 text-sm"
      role="radiogroup"
      aria-label={label}
    >
      {label && <span className="w-28 shrink-0 text-muted">{label}</span>}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition-colors ${value === o.value ? "border-[var(--accent)] bg-[color-mix(in_oklab,var(--accent)_15%,transparent)] text-ink" : "border-line text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
