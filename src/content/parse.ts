/**
 * Pure parsing helpers shared by the Vite plugin, the Node scripts and tests.
 * No Node or browser APIs in here.
 */
import { parse as parseYaml } from 'yaml';

export interface LessonMeta {
  frontmatter: unknown;
  /** Number of <WorkedExample> blocks in the lesson body. */
  exampleCount: number;
  /** Whether the lesson has any body content beyond frontmatter. */
  hasBody: boolean;
  /** Approximate word count of the body (prose only). */
  words: number;
}

export interface PracticeMeta {
  topic: unknown;
  problems: { id: unknown; difficulty: unknown; topic?: unknown }[];
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function splitFrontmatter(raw: string): { data: unknown; body: string } {
  const m = FRONTMATTER_RE.exec(raw);
  if (!m) return { data: undefined, body: raw };
  return { data: parseYaml(m[1] ?? '') as unknown, body: raw.slice(m[0].length) };
}

export function countWorkedExamples(body: string): number {
  return (body.match(/<WorkedExample[\s>]/g) ?? []).length;
}

export function lessonMetaFromSource(raw: string): LessonMeta {
  const { data, body } = splitFrontmatter(raw);
  const prose = stripMdx(body);
  return {
    frontmatter: data,
    exampleCount: countWorkedExamples(body),
    hasBody: body.trim().length > 0,
    words: prose ? prose.split(/\s+/).filter(Boolean).length : 0,
  };
}

export function practiceMetaFromSource(raw: string): PracticeMeta {
  const data = parseYaml(raw) as { topic?: unknown; unit?: unknown; problems?: unknown } | null;
  const problems = Array.isArray(data?.problems) ? (data.problems as Record<string, unknown>[]) : [];
  return {
    topic: data?.topic ?? data?.unit,
    problems: problems.map((p) => ({ id: p.id, difficulty: p.difficulty, topic: p.topic })),
  };
}

/** Very small MDX → plain text conversion used for search and word counts. */
export function stripMdx(body: string): string {
  return body
    .replace(/^import .*$/gm, ' ')
    .replace(/^export .*$/gm, ' ')
    .replace(/<\/?[A-Z][A-Za-z]*[^>]*\/?>/g, ' ')
    .replace(/<\/?[a-z][^>]*>/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]+\$/g, ' ')
    .replace(/[#*_`>|[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Text used for the search index: keeps the TeX source so formula searches work. */
export function searchTextFromMdx(body: string): string {
  return body
    .replace(/^import .*$/gm, ' ')
    .replace(/^export .*$/gm, ' ')
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
    .replace(/[#*_`>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ContentPath {
  kind: 'course' | 'unit' | 'lesson' | 'practice' | 'review';
  course: string;
  unitFolder?: string;
  unitSlug?: string;
  slug?: string;
}

/**
 * Classify a content path. Accepts absolute or project-relative paths that
 * contain `content/courses/...`.
 */
export function classifyContentPath(path: string): ContentPath | null {
  const p = path.replace(/\\/g, '/');
  const i = p.indexOf('content/courses/');
  if (i < 0) return null;
  const rest = p.slice(i + 'content/courses/'.length).split('/');
  const [course, a, unitFolder, b, file] = rest;
  if (!course) return null;
  if (a === 'course.yaml' && rest.length === 2) return { kind: 'course', course };
  if (a !== 'units' || !unitFolder) return null;
  const unitSlug = unitFolder.replace(/^\d{2}-/, '');
  if (b === 'unit.yaml' && rest.length === 4) return { kind: 'unit', course, unitFolder, unitSlug };
  if (b === 'review.yaml' && rest.length === 4) return { kind: 'review', course, unitFolder, unitSlug };
  if (b === 'lessons' && file?.endsWith('.mdx') && rest.length === 5)
    return { kind: 'lesson', course, unitFolder, unitSlug, slug: file.slice(0, -4) };
  if (b === 'practice' && file?.endsWith('.yaml') && rest.length === 5)
    return { kind: 'practice', course, unitFolder, unitSlug, slug: file.slice(0, -5) };
  return null;
}

const FORBIDDEN = [/\bTODO\b/, /\bTBD\b/, /\blorem\b/i, /\bFIXME\b/, /\bXXX\b/];

/** Placeholder text that must never ship in `ready` content. */
export function findPlaceholders(text: string): string[] {
  const found: string[] = [];
  for (const re of FORBIDDEN) {
    const m = re.exec(text);
    if (m) found.push(m[0]);
  }
  return found;
}
