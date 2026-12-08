import { describe, expect, it } from 'vitest';
import { compile } from '@mdx-js/mdx';
import remarkMath from 'remark-math';
import rehypeMathRuntime from '../../build/rehype-math-runtime';

async function js(src: string) {
  return String(await compile(src, { remarkPlugins: [remarkMath], rehypePlugins: [rehypeMathRuntime] }));
}

describe('rehype-math-runtime', () => {
  it('turns inline math into <TexMath tex> without pre-rendered KaTeX HTML', async () => {
    const out = await js('Energy is $E = \\tfrac12 mv^2$ here.');
    expect(out).toContain('TexMath');
    expect(out).toContain('E = \\\\tfrac12 mv^2');
    expect(out).not.toContain('katex');
  });
  it('turns display math into a display TexMath', async () => {
    const out = await js('$$\n\\int_0^1 x\\,dx = \\frac12\n$$');
    expect(out).toMatch(/TexMath[\s\S]*display: true/);
    expect(out).toContain('\\\\int_0^1 x');
  });
  it('keeps math inside components', async () => {
    const out = await js('<Callout kind="tip">Use $F = ma$.</Callout>');
    expect(out).toContain('F = ma');
    expect(out).toContain('TexMath');
  });
});
