/**
 * Problem-set assembly for practice, mixed review, final review and worksheets.
 */
import { catalog, loadPractice, loadProblem, loadUnitReview } from './registry';
import { topicsOfUnit, unitsOf } from './catalog';
import { seededShuffle } from '@/engine/review';
import type { Problem } from './schema';

export interface ProblemSet {
  title: string;
  subtitle?: string | undefined;
  items: { problem: Problem; topicId: string }[];
}

export async function buildTopicSet(topicId: string): Promise<ProblemSet> {
  const t = catalog.topicsById.get(topicId);
  const ps = await loadPractice(topicId);
  return { title: t?.title ?? topicId, subtitle: 'Practice set · easy to hard', items: ps.map((problem) => ({ problem, topicId })) };
}

/** A unit's mixed exam-style review set. */
export async function buildUnitReview(unitId: string): Promise<ProblemSet> {
  const u = catalog.unitsById.get(unitId);
  const ps = await loadUnitReview(unitId);
  return {
    title: u ? `Unit ${u.number}: ${u.title}` : unitId,
    subtitle: 'Mixed exam-style review',
    items: ps.map((problem) => ({ problem, topicId: problem.topic ?? '' })),
  };
}

/** Every practice problem in a unit, topic by topic (for printing). */
export async function buildUnitAll(unitId: string): Promise<ProblemSet> {
  const u = catalog.unitsById.get(unitId);
  const items: ProblemSet['items'] = [];
  for (const t of topicsOfUnit(catalog, unitId)) {
    if (t.status !== 'ready') continue;
    for (const problem of await loadPractice(t.id)) items.push({ problem, topicId: t.id });
  }
  return { title: u ? `Unit ${u.number}: ${u.title}` : unitId, subtitle: 'All practice problems', items };
}

/**
 * Cumulative final-exam review for a course: every unit review problem plus
 * the hard (difficulty 3) problems of each ready topic, interleaved with a
 * fixed shuffle so the printed and on-screen versions match.
 */
export async function buildFinalReview(courseId: string): Promise<ProblemSet> {
  const c = catalog.coursesById.get(courseId);
  const items: ProblemSet['items'] = [];
  for (const u of unitsOf(catalog, courseId)) {
    for (const problem of await loadUnitReview(u.id)) items.push({ problem, topicId: problem.topic ?? '' });
    for (const t of topicsOfUnit(catalog, u.id)) {
      if (t.status !== 'ready') continue;
      for (const problem of (await loadPractice(t.id)).filter((p) => p.difficulty === 3)) items.push({ problem, topicId: t.id });
    }
  }
  const shuffled = seededShuffle(items, hash(courseId));
  // Final review runs roughly easy → hard while still interleaving topics.
  shuffled.sort((a, b) => a.problem.difficulty - b.problem.difficulty);
  return { title: c ? `${c.title}: final-exam review` : courseId, subtitle: 'Cumulative, interleaved', items: shuffled };
}

export async function buildProblemList(problemIds: string[], title: string): Promise<ProblemSet> {
  const loaded = await Promise.all(problemIds.map((id) => loadProblem(id)));
  return { title, items: loaded.filter((x): x is NonNullable<typeof x> => x !== null).map((x) => ({ problem: x.problem, topicId: x.topicId })) };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
