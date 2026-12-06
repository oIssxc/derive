/**
 * Browser-side content registry. Courses are plug-ins: every folder under
 * content/courses/ is discovered here with import.meta.glob. There is no list
 * of courses to edit anywhere.
 *
 * Eagerly loaded: course.yaml, unit.yaml, lesson frontmatter (?meta) and
 * practice-set metadata (?meta). Lessons and full practice sets are lazy
 * chunks, loaded on demand (and precached by the service worker for offline use).
 */
import type { ComponentType } from 'react';
import { buildCatalog, type Catalog, type Issue, type RawContent } from './catalog';
import type { LessonMeta, PracticeMeta } from './parse';
import { formatZodError, practiceFileSchema, reviewFileSchema, type Problem } from './schema';

const courseFiles = import.meta.glob<unknown>('/content/courses/*/course.yaml', { eager: true, import: 'default' });
const unitFiles = import.meta.glob<unknown>('/content/courses/*/units/*/unit.yaml', { eager: true, import: 'default' });
const lessonMeta = import.meta.glob<LessonMeta>('/content/courses/*/units/*/lessons/*.mdx', { eager: true, query: '?meta', import: 'default' });
const practiceMeta = import.meta.glob<PracticeMeta>('/content/courses/*/units/*/practice/*.yaml', { eager: true, query: '?meta', import: 'default' });
const reviewMeta = import.meta.glob<PracticeMeta>('/content/courses/*/units/*/review.yaml', { eager: true, query: '?meta', import: 'default' });

const lessonModules = import.meta.glob<LessonModule>('/content/courses/*/units/*/lessons/*.mdx');
const practiceModules = import.meta.glob<unknown>('/content/courses/*/units/*/practice/*.yaml', { import: 'default' });
const reviewModules = import.meta.glob<unknown>('/content/courses/*/units/*/review.yaml', { import: 'default' });
const lessonSearchText = import.meta.glob<string>('/content/courses/*/units/*/lessons/*.mdx', { query: '?search', import: 'default' });

export interface LessonModule {
  default: ComponentType<{ components?: Record<string, unknown> }>;
}

const raw: RawContent = { courses: courseFiles, units: unitFiles, lessons: lessonMeta, practice: practiceMeta, reviews: reviewMeta };
const built = buildCatalog(raw);

export const catalog: Catalog = built.catalog;
export const contentIssues: Issue[] = built.issues;

if (import.meta.env.DEV && contentIssues.some((i) => i.level === 'error')) {
  console.warn('[derive] content has errors; run `npm run validate:content`', contentIssues);
}

export async function loadLesson(topicId: string): Promise<LessonModule | null> {
  const t = catalog.topicsById.get(topicId);
  if (!t) return null;
  const loader = lessonModules[t.lessonPath];
  return loader ? loader() : null;
}

const practiceCache = new Map<string, Problem[]>();

/** Full practice set for a topic, sorted easy → hard. */
export async function loadPractice(topicId: string): Promise<Problem[]> {
  const cached = practiceCache.get(topicId);
  if (cached) return cached;
  const t = catalog.topicsById.get(topicId);
  if (!t?.practicePath || t.status !== 'ready') return [];
  const loader = practiceModules[t.practicePath];
  if (!loader) return [];
  const parsed = practiceFileSchema.safeParse(await loader());
  if (!parsed.success) throw new Error(`Invalid practice file ${t.practicePath}: ${formatZodError(parsed.error).join('; ')}`);
  const problems = [...parsed.data.problems].sort((a, b) => a.difficulty - b.difficulty);
  practiceCache.set(topicId, problems);
  return problems;
}

/** A unit's mixed exam-style review set. Each problem carries its `topic`. */
export async function loadUnitReview(unitId: string): Promise<Problem[]> {
  const u = catalog.unitsById.get(unitId);
  if (!u?.reviewPath) return [];
  const loader = reviewModules[u.reviewPath];
  if (!loader) return [];
  const parsed = reviewFileSchema.safeParse(await loader());
  if (!parsed.success) throw new Error(`Invalid review file ${u.reviewPath}: ${formatZodError(parsed.error).join('; ')}`);
  return parsed.data.problems;
}

/** Find any problem by id (practice sets and unit review sets). */
export async function loadProblem(problemId: string): Promise<{ problem: Problem; topicId: string } | null> {
  const topicId = catalog.problemTopic.get(problemId);
  if (!topicId) return null;
  const fromTopic = (await loadPractice(topicId)).find((p) => p.id === problemId);
  if (fromTopic) return { problem: fromTopic, topicId };
  const unitId = problemId.includes('.review.') ? problemId.slice(0, problemId.indexOf('.review.')) : null;
  if (unitId) {
    const p = (await loadUnitReview(unitId)).find((x) => x.id === problemId);
    if (p) return { problem: p, topicId };
  }
  return null;
}

export async function loadLessonSearchText(topicId: string): Promise<string> {
  const t = catalog.topicsById.get(topicId);
  const loader = t ? lessonSearchText[t.lessonPath] : undefined;
  return loader ? loader() : '';
}

export function courseColor(courseId: string): string {
  return catalog.coursesById.get(courseId)?.color ?? '#5FF4D0';
}
