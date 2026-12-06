import { Sigma } from 'lucide-react';
import type { SummaryItem } from '@/content/schema';
import { Tex } from '@/components/math/Tex';

export function SummaryCard({ items, title = 'Key formulas' }: { items: SummaryItem[]; title?: string }) {
  if (!items.length) return null;
  return (
    <section className="avoid-break mt-10 rounded-2xl border border-[color-mix(in_oklab,var(--accent)_40%,transparent)] bg-[linear-gradient(160deg,color-mix(in_oklab,var(--accent)_9%,#1a1a1a),#151515)] p-5 glow" data-testid="summary-card">
      <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
        <Sigma className="size-5 text-[var(--accent)]" /> {title}
      </h2>
      <dl className="divide-y divide-line/70">
        {items.map((s, i) => (
          <div key={i} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(0,13rem)_1fr] sm:items-center sm:gap-4">
            <dt className="text-sm text-muted">{s.label}</dt>
            <dd className="min-w-0">
              <Tex tex={s.tex} display />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
