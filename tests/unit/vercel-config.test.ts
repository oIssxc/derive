import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface VercelConfig {
  outputDirectory: string;
  rewrites: { source: string; destination: string }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

const config = JSON.parse(
  readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8'),
) as VercelConfig;

// Vercel serves real files first, then applies rewrites. A source written as a single
// regex group behaves like this anchored JS regex.
const spa = config.rewrites.find((r) => r.destination === '/index.html');
const spaPattern = new RegExp(`^${spa?.source ?? '$^'}$`);

describe('vercel.json', () => {
  it('builds to the Vite output directory', () => {
    expect(config.outputDirectory).toBe('dist');
  });

  it.each([
    '/',
    '/courses',
    '/course/calc2',
    '/topic/calc2.partial-fractions',
    '/practice/calc2.integration-by-parts',
    '/mixed/unit/calc2.integration-techniques',
    '/formulas/calc2',
    '/print/topic/calc2.trig-substitution',
    '/review',
    '/tree',
    '/settings',
    '/some/unknown/page',
  ])('sends deep link %s to the app shell', (path) => {
    expect(spaPattern.test(path)).toBe(true);
  });

  it('leaves hashed build assets alone so a missing chunk 404s instead of returning HTML', () => {
    expect(spaPattern.test('/assets/index-abc123.js')).toBe(false);
    expect(spaPattern.test('/assets/katex-abc123.woff2')).toBe(false);
  });

  it('never lets the service worker go stale and caches hashed assets forever', () => {
    const header = (source: string) =>
      config.headers.find((h) => h.source === source)?.headers.find((h) => h.key === 'Cache-Control')?.value;
    expect(header('/sw.js')).toMatch(/max-age=0/);
    expect(header('/assets/(.*)')).toMatch(/immutable/);
  });
});
