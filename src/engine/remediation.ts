import type { Catalog, Topic } from '@/content/catalog';
import { ancestorsWithDepth } from '@/content/graph';
import { masteryDetail, needsRemediation } from './mastery';
import { ratingsByTopic } from './states';
import type { ProgressSnapshot } from './types';

export interface RemediationSuggestion {
  topic: Topic;
  /** 1 = direct prerequisite, 2 = prerequisite of a prerequisite, … */
  depth: number;
  reason: string;
  /** The suggested topic has no content yet (planned) */
  planned: boolean;
}

/**
 * When I keep missing problems on a topic, find its weakest prerequisite,
 * looking up to three levels back and across courses (a Calc 2 miss can point
 * to Calc 1 or Precalc). Weakness = 1 − mastery progress; ties go to the
 * closer prerequisite. Topics with content are preferred over planned ones.
 */
export function suggestRemediation(catalog: Catalog, snapshot: ProgressSnapshot, topicId: string, maxDepth = 3): RemediationSuggestion | null {
  const byTopic = ratingsByTopic(snapshot.ratings);
  const cfg = snapshot.settings.mastery;
  if (!needsRemediation(byTopic.get(topicId) ?? [], cfg)) return null;
  return weakestPrerequisite(catalog, snapshot, topicId, maxDepth);
}

export function weakestPrerequisite(catalog: Catalog, snapshot: ProgressSnapshot, topicId: string, maxDepth = 3): RemediationSuggestion | null {
  const byTopic = ratingsByTopic(snapshot.ratings);
  const cfg = snapshot.settings.mastery;
  const ancestors = ancestorsWithDepth(catalog.graph, topicId, maxDepth);
  let best: { topic: Topic; depth: number; weakness: number; missRate: number } | null = null;
  for (const [id, depth] of ancestors) {
    const t = catalog.topicsById.get(id);
    if (!t) continue;
    const ratings = byTopic.get(id) ?? [];
    const d = masteryDetail(ratings, cfg);
    const missRate = ratings.length ? ratings.filter((r) => r.rating === 'missed' || r.rating === 'walkthrough').length / ratings.length : 0;
    const known = Boolean(snapshot.topics.get(id)?.skippedAt);
    // a skipped ("I know this") topic is only weak if ratings say so
    const weakness = t.status === 'planned' ? 0.5 : known && ratings.length === 0 ? 0.35 : Math.max(1 - d.progress, missRate);
    const cand = { topic: t, depth, weakness, missRate };
    const better =
      !best ||
      (best.topic.status === 'planned' && t.status === 'ready') ||
      ((best.topic.status === t.status) &&
        (weakness > best.weakness + 1e-9 || (Math.abs(weakness - best.weakness) < 1e-9 && depth < best.depth)));
    if (better) best = cand;
  }
  if (!best) return null;
  const pct = Math.round((1 - best.weakness) * 100);
  const reason =
    best.topic.status === 'planned'
      ? `“${best.topic.title}” is the foundation this builds on. Its lesson is not written yet; review it from your notes or textbook.`
      : best.missRate > 0
        ? `You have missed or needed the walkthrough on ${Math.round(best.missRate * 100)}% of “${best.topic.title}” problems.`
        : `“${best.topic.title}” is only ${pct}% of the way to mastery, and this topic builds directly on it.`;
  return { topic: best.topic, depth: best.depth, reason, planned: best.topic.status === 'planned' };
}
