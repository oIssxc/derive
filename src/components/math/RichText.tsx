import { Fragment, memo } from 'react';
import { paragraphs, tokenize } from '@/lib/richtext';
import { cn } from '@/lib/utils';
import { Tex } from './Tex';

/** Inline rich text: $math$, $$display$$, **bold**, \$ for a literal dollar sign. */
export const RichInline = memo(function RichInline({ text }: { text: string }) {
  return (
    <>
      {tokenize(text).map((s, i) => {
        switch (s.type) {
          case 'math':
            return <Tex key={i} tex={s.value} />;
          case 'display':
            return <Tex key={i} tex={s.value} display />;
          case 'bold':
            return (
              <strong key={i} className="font-semibold text-ink">
                {s.value}
              </strong>
            );
          default:
            return <Fragment key={i}>{s.value}</Fragment>;
        }
      })}
    </>
  );
});

/** Block rich text: blank lines separate paragraphs. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const ps = paragraphs(text);
  return (
    <div className={cn('space-y-2 leading-relaxed', className)}>
      {ps.map((p, i) => (
        <p key={i}>
          <RichInline text={p} />
        </p>
      ))}
    </div>
  );
}
