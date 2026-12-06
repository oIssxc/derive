import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Keyboard, Printer } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { loadPractice } from '@/content/registry';
import { PracticeSession, type SessionItem } from '@/components/practice/PracticeSession';
import { CourseAccent } from '@/components/topic/CourseAccent';
import { PageLoading } from '@/components/layout/PageLoading';
import { Button } from '@/components/ui/button';
import NotFound from './NotFound';

export default function PracticePage() {
  const { topicId = '' } = useParams();
  const [params] = useSearchParams();
  const { catalog } = useProgress();
  const topic = catalog.topicsById.get(topicId);
  const [items, setItems] = useState<SessionItem[] | null>(null);

  useEffect(() => {
    let alive = true;
    setItems(null);
    void loadPractice(topicId).then((ps) => alive && setItems(ps.map((problem) => ({ problem, topicId }))));
    return () => {
      alive = false;
    };
  }, [topicId]);

  if (!topic) return <NotFound />;
  const course = catalog.coursesById.get(topic.courseId)!;
  return (
    <CourseAccent color={course.color} className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/topic/${topic.id}`} className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
            <ArrowLeft className="size-3.5" /> {topic.title}
          </Link>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Practice: {topic.title}</h1>
          <p className="text-xs text-faint">Easy to hard. Solve on paper, then use hints or the walkthrough only as needed.</p>
        </div>
        <div className="flex items-center gap-2">
          <ShortcutHelp />
          <Button asChild variant="ghost" size="sm">
            <Link to={`/print/topic/${topic.id}`}>
              <Printer /> Print
            </Link>
          </Button>
        </div>
      </header>
      {items ? <PracticeSession items={items} mode="practice" startAt={params.get('problem')} done={{ to: `/topic/${topic.id}`, label: 'Back to the lesson' }} /> : <PageLoading />}
    </CourseAccent>
  );
}

export function ShortcutHelp() {
  return (
    <details className="relative text-xs text-muted">
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg px-2 py-1 hover:bg-card-2 hover:text-ink">
        <Keyboard className="size-3.5" /> Shortcuts
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-56 space-y-1 rounded-xl border border-line bg-card p-3 shadow-xl">
        <p><kbd className="font-mono text-ink">H</kbd> next hint</p>
        <p><kbd className="font-mono text-ink">Space</kbd> next walkthrough step</p>
        <p><kbd className="font-mono text-ink">F</kbd> full solution · <kbd className="font-mono text-ink">A</kbd> answer only</p>
        <p><kbd className="font-mono text-ink">1</kbd>–<kbd className="font-mono text-ink">4</kbd> rate yourself</p>
        <p><kbd className="font-mono text-ink">Enter</kbd> next problem</p>
      </div>
    </details>
  );
}
