import katex from 'katex';
import { memo, useMemo } from 'react';
import { KATEX_MACROS } from '@/lib/katex-macros';
import { cn } from '@/lib/utils';

interface Props {
  tex: string;
  display?: boolean;
  className?: string;
}

/** Renders TeX with KaTeX. Display math scrolls horizontally on narrow screens instead of shrinking. */
export const Tex = memo(function Tex({ tex, display = false, className }: Props) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', macros: { ...KATEX_MACROS } });
    } catch {
      return `<span class="text-danger">${tex.replace(/</g, '&lt;')}</span>`;
    }
  }, [tex, display]);
  if (display) return <div className={cn('math-display', className)} dangerouslySetInnerHTML={{ __html: html }} />;
  return <span className={cn('math-inline', className)} dangerouslySetInnerHTML={{ __html: html }} />;
});
