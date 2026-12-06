/**
 * Vite plugin that serves lightweight metadata views of content files so the
 * app can build the whole knowledge graph without bundling every lesson:
 *
 *   lesson.mdx?meta     -> { frontmatter, exampleCount, hasBody, words }
 *   practice.yaml?meta  -> { topic, problems: [{ id, difficulty, topic }] }
 *   lesson.mdx?search   -> plain text of the lesson for the search index
 *
 * Plain `*.yaml` imports are handled by @rollup/plugin-yaml and `*.mdx` by
 * @mdx-js/rollup; both ignore ids that carry a query string.
 */
import { readFile } from 'node:fs/promises';
import type { Plugin } from 'vite';
import { lessonMetaFromSource, practiceMetaFromSource, searchTextFromMdx, splitFrontmatter } from '../src/content/parse';

const META = /\.(mdx|yaml)\?meta$/;
const SEARCH = /\.mdx\?search$/;

export function contentPlugin(): Plugin {
  return {
    name: 'derive-content',
    enforce: 'pre',
    async load(id) {
      if (META.test(id)) {
        const file = id.replace(/\?meta$/, '');
        this.addWatchFile(file);
        const raw = await readFile(file, 'utf8');
        const meta = file.endsWith('.mdx') ? lessonMetaFromSource(raw) : practiceMetaFromSource(raw);
        return `export default ${JSON.stringify(meta)};`;
      }
      if (SEARCH.test(id)) {
        const file = id.replace(/\?search$/, '');
        this.addWatchFile(file);
        const raw = await readFile(file, 'utf8');
        const { body } = splitFrontmatter(raw);
        return `export default ${JSON.stringify(searchTextFromMdx(body))};`;
      }
      return null;
    },
  };
}

/**
 * Wrap a transform plugin (MDX, YAML) so it ignores our `?meta` / `?search`
 * virtual views of the same files. @mdx-js/rollup strips query strings before
 * filtering, so without this it would compile the metadata module as MDX.
 */
export function skipQueries(plugin: Plugin): Plugin {
  const transform = plugin.transform;
  if (!transform) return { enforce: 'pre', ...plugin };
  const handler = typeof transform === 'function' ? transform : transform.handler;
  return {
    enforce: 'pre',
    ...plugin,
    transform(code, id, opts) {
      if (/\?(?:meta|search)(?:&|$)/.test(id)) return null;
      return (handler as (this: unknown, c: string, i: string, o: unknown) => unknown).call(this, code, id, opts) as ReturnType<typeof handler>;
    },
  } as Plugin;
}
