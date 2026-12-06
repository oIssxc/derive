/**
 * Tokenizer for the small "rich text" format used in practice-problem YAML:
 *
 *   - `$...$` inline math, `$$...$$` display math (KaTeX)
 *   - `\$` a literal dollar sign (e.g. money amounts)
 *   - `**bold**`
 *   - blank line = new paragraph
 */
export type Segment =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'math'; value: string }
  | { type: 'display'; value: string };

export function tokenize(src: string): Segment[] {
  const out: Segment[] = [];
  let buf = '';
  const flush = () => {
    if (buf) pushText(out, buf);
    buf = '';
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === '\\' && src[i + 1] === '$') {
      buf += '$';
      i += 2;
      continue;
    }
    if (ch === '$') {
      const display = src[i + 1] === '$';
      const open = display ? 2 : 1;
      const close = findClose(src, i + open, display);
      if (close < 0) {
        buf += ch;
        i++;
        continue;
      }
      flush();
      out.push({ type: display ? 'display' : 'math', value: src.slice(i + open, close).trim() });
      i = close + open;
      continue;
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

function findClose(src: string, from: number, display: boolean): number {
  for (let j = from; j < src.length; j++) {
    if (src[j] === '\\') {
      j++;
      continue;
    }
    if (src[j] === '$') {
      if (display) {
        if (src[j + 1] === '$') return j;
      } else return j;
    }
  }
  return -1;
}

function pushText(out: Segment[], text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  for (const p of parts) {
    if (!p) continue;
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) out.push({ type: 'bold', value: p.slice(2, -2) });
    else out.push({ type: 'text', value: p });
  }
}

/** Split into paragraphs on blank lines. */
export function paragraphs(src: string): string[] {
  return src
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** All TeX snippets in a rich-text string (for validation). */
export function mathSnippets(src: string): { tex: string; display: boolean }[] {
  return tokenize(src)
    .filter((s): s is { type: 'math' | 'display'; value: string } => s.type === 'math' || s.type === 'display')
    .map((s) => ({ tex: s.value, display: s.type === 'display' }));
}

/** Plain text for search indexes: keeps TeX source. */
export function plainText(src: string): string {
  return tokenize(src)
    .map((s) => s.value)
    .join(' ');
}
