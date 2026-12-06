import { useState, type ReactNode } from 'react';
import { BookOpen, ChevronRight, Lightbulb, Pencil, TriangleExclamationPoint, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A fully worked example. The solution starts collapsed so you can try it first. */
export function WorkedExample({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="avoid-break my-6 rounded-2xl border border-line bg-card p-5" data-worked-example>
      <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
        <Pencil className="size-3.5" /> Worked example
      </p>
      {title && <h3 className="!mt-0 mb-2 font-display text-lg font-semibold text-ink">{title}</h3>}
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function Solution({ children, open: initiallyOpen = false }: { children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <button type="button" className="no-print flex cursor-pointer items-center gap-1.5 text-sm text-[var(--accent)]" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <ChevronRight className={cn('size-4 transition-transform', open && 'rotate-90')} />
        {open ? 'Hide solution' : 'Try it first, then show the solution'}
      </button>
      <div className={cn('mt-3 space-y-3', !open && 'solution-collapsed hidden')}>{children}</div>
    </div>
  );
}

const CALLOUT = {
  intuition: { icon: Lightbulb, color: '#7ED6FF', label: 'Intuition' },
  tip: { icon: Zap, color: '#5FF4D0', label: 'Tip' },
  warning: { icon: TriangleExclamationPoint, color: '#FFD38C', label: 'Watch out' },
  ee: { icon: Zap, color: '#D38CFF', label: 'Why EE cares' },
  note: { icon: BookOpen, color: '#AAAAAA', label: 'Note' },
} as const;

export function Callout({ kind = 'note', title, children }: { kind?: keyof typeof CALLOUT; title?: string; children: ReactNode }) {
  const c = CALLOUT[kind];
  const Icon = c.icon;
  return (
    <aside data-callout={kind} className="avoid-break my-5 rounded-xl border p-4" style={{ borderColor: `color-mix(in oklab, ${c.color} 35%, transparent)`, background: `color-mix(in oklab, ${c.color} 6%, transparent)` }}>
      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: c.color }}>
        <Icon className="size-3.5" /> {title ?? c.label}
      </p>
      <div className="space-y-2 text-[0.98rem] [&>p]:text-[#dcdcdc]">{children}</div>
    </aside>
  );
}

export function Definition({ term, children }: { term: string; children: ReactNode }) {
  return (
    <section className="avoid-break my-5 rounded-xl border-l-2 border-[var(--accent)] bg-card px-4 py-3">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-faint">Definition</p>
      <p className="mb-1 font-display font-semibold text-ink">{term}</p>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

export function Theorem({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="avoid-break my-5 rounded-xl border border-violet/35 bg-violet/5 px-4 py-3">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-violet">Theorem · {name}</p>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

/** Big one-line takeaway. */
export function KeyIdea({ children }: { children: ReactNode }) {
  return <div className="my-6 rounded-xl bg-[color-mix(in_oklab,var(--accent)_10%,transparent)] px-5 py-4 font-display text-lg text-ink">{children}</div>;
}
