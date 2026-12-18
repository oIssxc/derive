/**
 * npm run validate:content
 *
 * Validates every file under content/:
 *   - schemas (course.yaml, unit.yaml, lesson frontmatter, practice + review YAML)
 *   - ids match folders, no duplicates, unit/course listings match the files
 *   - prerequisite references exist and the knowledge graph has no cycles
 *   - `ready` topics: lesson body, ≥2 worked examples, summary card, ≥10 problems
 *     with every difficulty represented, problems ordered easy → hard
 *   - every TeX snippet in practice files and lessons renders with KaTeX
 *   - no placeholder text (TODO, TBD, Lorem, FIXME) in ready content
 *   - docs/SYLLABUS.md is up to date
 *
 * Exits non-zero on any error.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import katex from 'katex';
import { compile } from '@mdx-js/mdx';
import rehypeKatex from 'rehype-katex';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';
import { visit } from 'unist-util-visit';
import { parse as parseYaml } from 'yaml';
import { loadContent, PROJECT_ROOT } from './lib/load-content';
import { renderSyllabus } from './lib/syllabus';
import { formatZodError, practiceFileSchema, reviewFileSchema, type Problem } from '../src/content/schema';
import { findPlaceholders, splitFrontmatter } from '../src/content/parse';
import { mathSnippets } from '../src/lib/richtext';
import { KATEX_MACROS } from '../src/lib/katex-macros';
import type { Issue } from '../src/content/catalog';

const { catalog, issues, sources } = loadContent();
const all: Issue[] = [...issues];
const err = (file: string, message: string) => all.push({ level: 'error', file, message });

function checkTex(file: string, where: string, tex: string, display: boolean) {
  try {
    katex.renderToString(tex, { throwOnError: true, displayMode: display, strict: 'ignore', macros: { ...KATEX_MACROS } });
  } catch (e) {
    err(file, `${where}: KaTeX error: ${(e as Error).message.replace(/^KaTeX parse error: /, '')}`);
  }
}

function checkRich(file: string, where: string, text: string) {
  for (const m of mathSnippets(text)) checkTex(file, where, m.tex, m.display);
  const stray = text.replace(/\\\$/g, '').split('$').length - 1;
  if (stray % 2 !== 0) err(file, `${where}: unbalanced $ (write \\$ for a literal dollar sign)`);
}

function checkProblem(file: string, p: Problem) {
  const w = (s: string) => `${p.id} ${s}`;
  checkRich(file, w('statement'), p.statement);
  p.hints.forEach((h, i) => checkRich(file, w(`hint ${i + 1}`), h));
  p.steps.forEach((s, i) => {
    if (s.math) checkTex(file, w(`step ${i + 1} math`), s.math, true);
    checkRich(file, w(`step ${i + 1} why`), s.why);
  });
  checkRich(file, w('answer'), p.answer);
  p.commonMistakes.forEach((m, i) => checkRich(file, w(`common mistake ${i + 1}`), m));
}

// ---- deep-validate practice + review files
for (const [path, text] of sources) {
  const isPractice = path.includes('/practice/');
  const isReview = path.endsWith('/review.yaml');
  if (!isPractice && !isReview) continue;
  let data: unknown;
  try {
    data = parseYaml(text);
  } catch (e) {
    err(path, `YAML error: ${(e as Error).message.split('\n')[0]}`);
    continue;
  }
  const parsed = isReview ? reviewFileSchema.safeParse(data) : practiceFileSchema.safeParse(data);
  if (!parsed.success) {
    formatZodError(parsed.error).forEach((m) => err(path, m));
    continue;
  }
  for (const p of parsed.data.problems) checkProblem(path, p as Problem);
  const placeholders = findPlaceholders(text);
  if (placeholders.length) err(path, `placeholder text is not allowed in shipped content: ${placeholders.join(', ')}`);
}

// ---- ready lessons: TeX + placeholders
for (const t of catalog.topics) {
  if (t.status !== 'ready') continue;
  const src = sources.get(t.lessonPath) ?? '';
  const { body } = splitFrontmatter(src);
  const placeholders = findPlaceholders(body);
  if (placeholders.length) err(t.lessonPath, `placeholder text is not allowed in a ready lesson: ${placeholders.join(', ')}`);
  for (const s of t.summary) checkTex(t.lessonPath, `summary "${s.label}"`, s.tex, true);
  // Display math blocks
  for (const m of body.matchAll(/\$\$([\s\S]+?)\$\$/g)) checkTex(t.lessonPath, 'display math', m[1]!.trim(), true);
  // Inline math (outside display blocks)
  const inlineSrc = body.replace(/\$\$[\s\S]+?\$\$/g, ' ');
  for (const m of inlineSrc.matchAll(/(?<![\\$])\$([^$\n]+?)\$(?!\$)/g)) checkTex(t.lessonPath, 'inline math', m[1]!.trim(), false);
}

// ---- ready lessons: compile the MDX exactly like the app does, and check every component exists.
// Catches JSX/expression errors (e.g. a stray `{`), and math broken by Markdown itself
// (e.g. a `|` inside $...$ in a table cell splits the cell and leaves half a formula).
const BLOCK_COMPONENTS = ['WorkedExample', 'Solution', 'Callout', 'Definition', 'Theorem', 'KeyIdea'];
const widgetSource = readFileSync(join(PROJECT_ROOT, 'src', 'widgets', 'registry.ts'), 'utf8');
const WIDGET_NAMES = [...widgetSource.matchAll(/^\s+([A-Z]\w*):\s*lazyWidget/gm)].map((m) => m[1]!);
const KNOWN_COMPONENTS = new Set([...BLOCK_COMPONENTS, ...WIDGET_NAMES]);

function collectJsxNames() {
  return (tree: unknown, file: { data: Record<string, unknown> }) => {
    const names = new Set<string>();
    const exprs: { value: string; line?: number }[] = [];
    visit(tree as never, (node: { type: string; name?: string | null; value?: string; position?: { start: { line: number } } }) => {
      if ((node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.name) names.add(node.name);
      // A bare {...} in prose is a JS expression in MDX: `## Why e^{st} works` compiles, then crashes the page
      // with "st is not defined". Lessons never need prose expressions, so every one is an error.
      if (node.type === 'mdxFlowExpression' || node.type === 'mdxTextExpression') exprs.push({ value: node.value ?? '', line: node.position?.start.line });
    });
    file.data.jsxNames = [...names];
    file.data.proseExpressions = exprs;
  };
}

for (const t of catalog.topics) {
  if (t.status !== 'ready') continue;
  const src = sources.get(t.lessonPath) ?? '';
  try {
    const out = await compile(src, {
      providerImportSource: '@mdx-js/react',
      remarkPlugins: [remarkFrontmatter, [remarkMdxFrontmatter, { name: 'frontmatter' }], remarkMath, remarkGfm, collectJsxNames],
      rehypePlugins: [[rehypeKatex, { strict: false, throwOnError: true, macros: { ...KATEX_MACROS } }]],
    });
    // rehype-katex reports bad TeX as a file message and renders a red .katex-error span instead of throwing.
    for (const m of out.messages) {
      if (/katex/i.test(String(m.source ?? '')) || /KaTeX/.test(m.reason)) err(t.lessonPath, `math error${m.line ? ` at ${m.line}:${m.column}` : ''}: ${m.reason.split('\n')[0]}${m.cause instanceof Error ? ` (${m.cause.message.split('\n')[0]})` : ''}`);
    }
    if (out.messages.length === 0 && String(out.value).includes('katex-error')) err(t.lessonPath, 'math error: KaTeX could not render a formula');
    for (const x of (out.data.proseExpressions as { value: string; line?: number }[] | undefined) ?? []) {
      err(t.lessonPath, `braces outside math${x.line ? ` at line ${x.line}` : ''}: {${x.value.slice(0, 40)}} is run as JavaScript and crashes the page; wrap the formula in $...$`);
    }
    for (const name of (out.data.jsxNames as string[] | undefined) ?? []) {
      if (/^[A-Z]/.test(name) && !KNOWN_COMPONENTS.has(name)) {
        err(t.lessonPath, `unknown component <${name}>: add it to src/widgets/registry.ts or LessonBody (known: ${[...KNOWN_COMPONENTS].join(', ')})`);
      }
    }
  } catch (e) {
    const ex = e as { message: string; line?: number; column?: number; place?: { line?: number; column?: number; start?: { line: number; column: number } } };
    const line = ex.line ?? ex.place?.line ?? ex.place?.start?.line;
    const col = ex.column ?? ex.place?.column ?? ex.place?.start?.column;
    err(t.lessonPath, `MDX compile error${line ? ` at ${line}:${col}` : ''}: ${ex.message.split('\n')[0]}`);
  }
}

// ---- SYLLABUS.md freshness
const syllabusPath = join(PROJECT_ROOT, 'docs', 'SYLLABUS.md');
const expected = renderSyllabus(catalog);
if (!existsSync(syllabusPath) || readFileSync(syllabusPath, 'utf8') !== expected) {
  err('docs/SYLLABUS.md', 'is out of date: run `npm run syllabus`');
}

// ---- report
const errors = all.filter((i) => i.level === 'error');
const warnings = all.filter((i) => i.level === 'warning');
const ready = catalog.topics.filter((t) => t.status === 'ready');
for (const w of warnings) console.warn(`warning  ${w.file}: ${w.message}`);
for (const e of errors) console.error(`error    ${e.file}: ${e.message}`);
console.log(
  `\nvalidate:content: ${catalog.courses.length} courses, ${catalog.unitsById.size} units, ${catalog.topics.length} topics ` +
    `(${ready.length} ready), ${catalog.problemTopic.size} problems · ${errors.length} error(s), ${warnings.length} warning(s)`,
);
process.exit(errors.length ? 1 : 0);
