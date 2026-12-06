import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Printer } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { loadProblem } from '@/content/registry';
import { buildDailyReview, nextReviewAt } from '@/engine/review';
import { PracticeSession, type SessionItem } from '@/components/practice/PracticeSession';
import { CourseAccent } from '@/components/topic/CourseAccent';
import { PageLoading } from '@/components/layout/PageLoading';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { relativeDays } from '@/lib/utils';
import { ShortcutHelp } from './PracticePage';

export default function ReviewPage() {
  const { catalog, snapshot, now, ready } = useProgress();
  const [items, setItems] = useState<SessionItem[] | null>(null);
  const frozen = useRef(false);

  // Build the queue once per visit so rating a card does not reshuffle the session.
  useEffect(() => {
    if (!ready || frozen.current) return;
    frozen.current = true;
    const queue = buildDailyReview(catalog, snapshot, now);
    void Promise.all(queue.map((q) => loadProblem(q.problemId))).then((loaded) =>
      setItems(loaded.filter((x): x is NonNullable<typeof x> => x !== null).map((x) => ({ problem: x.problem, topicId: x.topicId }))),
    );
  }, [ready, catalog, snapshot, now]);

  const next = nextReviewAt(snapshot, now);
  return (
    <CourseAccent color="#FF9ECF" className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight">
            <CalendarCheck className="size-6 text-pink" /> Daily Review
          </h1>
          <p className="text-sm text-muted">Spaced-repetition problems, interleaved across topics and courses. The topic stays hidden until you reveal the solution.</p>
        </div>
        <div className="flex items-center gap-2">
          <ShortcutHelp />
          <Button asChild variant="ghost" size="sm">
            <Link to="/print/review">
              <Printer /> Print
            </Link>
          </Button>
        </div>
      </header>
      {!items ? (
        <PageLoading />
      ) : items.length === 0 ? (
        <Card className="space-y-2" data-testid="review-empty">
          <p className="text-ink">Nothing is due right now.</p>
          <p className="text-sm text-muted">
            {next ? `Your next review is due ${relativeDays(next, now)}.` : 'Rate some practice problems and they will be scheduled for review here.'} Mixed unit reviews are always available from each course page.
          </p>
        </Card>
      ) : (
        <PracticeSession items={items} mode="review" hideTopics done={{ to: '/', label: 'Back to the dashboard' }} />
      )}
    </CourseAccent>
  );
}
