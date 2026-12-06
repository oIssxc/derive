import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Brain, Sparkles, Trophy } from 'lucide-react';
import type { Problem } from '@/content/schema';
import type { PracticeMode, SelfRating } from '@/engine/types';
import { SELF_RATING_LABELS } from '@/engine/types';
import type { RemediationSuggestion } from '@/engine/remediation';
import { useProgress } from '@/storage/progress-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-ring';
import { ProblemWalkthrough, type RevealMeta } from './ProblemWalkthrough';

export interface SessionItem {
  problem: Problem;
  topicId: string;
}

interface Props {
  items: SessionItem[];
  mode: PracticeMode;
  /** Shown on the summary screen's back button. */
  done: { to: string; label: string };
  hideTopics?: boolean;
  /** Start at this problem id (e.g. from a search result). */
  startAt?: string | null | undefined;
}

interface Feedback {
  rating: SelfRating;
  xp: number;
  mastered: string | null;
  remediation: RemediationSuggestion | null;
}

export function PracticeSession({ items, mode, done, hideTopics = false, startAt }: Props) {
  const { rate, catalog } = useProgress();
  const [index, setIndex] = useState(() => Math.max(0, startAt ? items.findIndex((i) => i.problem.id === startAt) : 0));
  const [results, setResults] = useState<(Feedback | null)[]>(() => items.map(() => null));
  const [finished, setFinished] = useState(false);

  const item = items[index];
  const feedback = results[index] ?? null;

  const onRate = useCallback(
    async (rating: SelfRating, meta: RevealMeta) => {
      if (!item) return;
      const res = await rate({
        problemId: item.problem.id,
        topicId: item.topicId,
        difficulty: item.problem.difficulty,
        rating,
        mode,
        hintsUsed: meta.hintsUsed,
        stepsRevealed: meta.stepsRevealed,
      });
      setResults((r) => {
        const next = [...r];
        next[index] = {
          rating,
          xp: res.xp,
          mastered: res.newlyMastered ? (catalog.topicsById.get(item.topicId)?.title ?? item.topicId) : null,
          remediation: res.remediation,
        };
        return next;
      });
    },
    [item, rate, mode, index, catalog],
  );

  const next = useCallback(() => {
    if (index + 1 >= items.length) setFinished(true);
    else {
      setIndex((i) => i + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [index, items.length]);

  useEffect(() => {
    if (!feedback) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key.toLowerCase() === 'n') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [feedback, next]);

  const summary = useMemo(() => {
    const counts: Record<SelfRating, number> = { 'got-it': 0, hints: 0, walkthrough: 0, missed: 0 };
    let xp = 0;
    const mastered: string[] = [];
    for (const r of results) {
      if (!r) continue;
      counts[r.rating]++;
      xp += r.xp;
      if (r.mastered) mastered.push(r.mastered);
    }
    return { counts, xp, mastered, rated: results.filter(Boolean).length };
  }, [results]);

  if (items.length === 0) {
    return (
      <Card className="text-muted">
        Nothing to practice here yet. <Link to={done.to} className="text-[var(--accent)] underline">{done.label}</Link>
      </Card>
    );
  }

  if (finished || !item) {
    return (
      <Card className="reveal space-y-5 p-6" data-testid="session-summary">
        <div className="flex items-center gap-3">
          <Trophy className="size-6 text-[var(--accent)]" />
          <h2 className="font-display text-xl font-semibold">Set complete</h2>
        </div>
        <p className="text-muted">
          You rated {summary.rated} of {items.length} problems and earned <span className="font-semibold text-[var(--accent)]">+{summary.xp} XP</span>.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(summary.counts) as SelfRating[]).map((r) => (
            <div key={r} className="rounded-xl border border-line bg-panel p-3">
              <p className="font-display text-2xl">{summary.counts[r]}</p>
              <p className="text-xs text-muted">{SELF_RATING_LABELS[r]}</p>
            </div>
          ))}
        </div>
        {summary.mastered.length > 0 && (
          <p className="flex items-center gap-2 text-[var(--accent)]">
            <Sparkles className="size-4" /> Mastered: {summary.mastered.join(', ')}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" asChild>
            <Link to={done.to}>{done.label}</Link>
          </Button>
          <Button asChild>
            <Link to="/review">Daily review</Link>
          </Button>
        </div>
      </Card>
    );
  }

  const topic = catalog.topicsById.get(item.topicId);
  return (
    <div className="space-y-5">
      <ProgressBar value={(index + (feedback ? 1 : 0)) / items.length} />
      <ProblemWalkthrough
        key={item.problem.id}
        problem={item.problem}
        position={`Problem ${index + 1} of ${items.length}`}
        topicTitle={topic?.title}
        hideTopicUntilReveal={hideTopics}
        onRate={onRate}
        ratedAs={feedback?.rating ?? null}
      />
      {feedback && (
        <Card className="reveal space-y-3 border-[color-mix(in_oklab,var(--accent)_40%,transparent)]" data-testid="rating-feedback">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              <span className="font-semibold text-[var(--accent)]">+{feedback.xp} XP</span> · {SELF_RATING_LABELS[feedback.rating]}
            </p>
            <Button variant="primary" onClick={next} autoFocus>
              {index + 1 >= items.length ? 'Finish set' : 'Next problem'} <ArrowRight />
            </Button>
          </div>
          {feedback.mastered && (
            <p className="flex items-center gap-2 rounded-xl bg-[color-mix(in_oklab,var(--accent)_12%,transparent)] px-3 py-2 font-medium text-[var(--accent)]" data-testid="mastered-banner">
              <Sparkles className="size-4" /> Topic mastered: {feedback.mastered}. It will come back in Daily Review when it is due.
            </p>
          )}
          {feedback.remediation && (
            <div className="flex items-start gap-3 rounded-xl border border-pink/30 bg-pink/5 p-3 text-sm" data-testid="remediation">
              <Brain className="mt-0.5 size-4 shrink-0 text-pink" />
              <div className="space-y-1">
                <p className="text-ink">
                  Struggling here? Shore up <strong>{feedback.remediation.topic.title}</strong> first.
                </p>
                <p className="text-muted">{feedback.remediation.reason}</p>
                <Link className="inline-flex items-center gap-1 text-pink underline underline-offset-2" to={`/topic/${feedback.remediation.topic.id}`}>
                  Go to {feedback.remediation.topic.title} <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
