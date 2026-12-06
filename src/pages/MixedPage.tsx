import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { buildFinalReview, buildUnitReview } from '@/content/sets';
import { PracticeSession, type SessionItem } from '@/components/practice/PracticeSession';
import { CourseAccent } from '@/components/topic/CourseAccent';
import { PageLoading } from '@/components/layout/PageLoading';
import { Button } from '@/components/ui/button';
import NotFound from './NotFound';
import { ShortcutHelp } from './PracticePage';

export default function MixedPage() {
  const { kind = '', id = '' } = useParams();
  const { catalog } = useProgress();
  const [items, setItems] = useState<SessionItem[] | null>(null);
  const unit = kind === 'unit' ? catalog.unitsById.get(id) : undefined;
  const course = kind === 'final' ? catalog.coursesById.get(id) : unit ? catalog.coursesById.get(unit.courseId) : undefined;

  useEffect(() => {
    let alive = true;
    setItems(null);
    const p = kind === 'unit' ? buildUnitReview(id) : buildFinalReview(id);
    void p.then((s) => alive && setItems(s.items));
    return () => {
      alive = false;
    };
  }, [kind, id]);

  if (!course || (kind === 'unit' && !unit) || (kind !== 'unit' && kind !== 'final')) return <NotFound />;
  const title = unit ? `Unit ${unit.number} mixed review: ${unit.title}` : `${course.title}: cumulative final-exam review`;
  return (
    <CourseAccent color={course.color} className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/course/${course.id}`} className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
            <ArrowLeft className="size-3.5" /> {course.title}
          </Link>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-xs text-faint">Exam-style and interleaved: part of the skill is recognizing which technique each problem needs.</p>
        </div>
        <div className="flex items-center gap-2">
          <ShortcutHelp />
          <Button asChild variant="ghost" size="sm">
            <Link to={`/print/${kind}/${id}`}>
              <Printer /> Print
            </Link>
          </Button>
        </div>
      </header>
      {items ? <PracticeSession items={items} mode="mixed" hideTopics done={{ to: `/course/${course.id}`, label: 'Back to the course' }} /> : <PageLoading />}
    </CourseAccent>
  );
}
