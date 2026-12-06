import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, CircleCheck, Clock, Lock, Printer, School, SkipForward, Undo2 } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { loadLesson, type LessonModule } from '@/content/registry';
import { FLAG_LABELS } from '@/content/schema';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-ring';
import { Switch } from '@/components/ui/switch';
import { TopicStateBadge } from '@/components/topic/TopicStateBadge';
import { CourseAccent } from '@/components/topic/CourseAccent';
import { STATE_COLOR } from '@/components/topic/state-style';
import { SummaryCard } from '@/components/lesson/SummaryCard';
import { PageLoading } from '@/components/layout/PageLoading';
import NotFound from './NotFound';

const LessonBody = lazy(() => import('@/components/lesson/LessonBody'));

export default function TopicPage() {
  const { topicId = '' } = useParams();
  const { catalog, states, completeLesson, setSkipped, setInClass } = useProgress();
  const topic = catalog.topicsById.get(topicId);
  const [mod, setMod] = useState<LessonModule | null>(null);

  useEffect(() => {
    let alive = true;
    setMod(null);
    if (topic?.status === 'ready') void loadLesson(topic.id).then((m) => alive && setMod(m));
    return () => {
      alive = false;
    };
  }, [topic?.id, topic?.status]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [topicId]);

  if (!topic) return <NotFound />;
  const st = states.get(topic.id);
  const course = catalog.coursesById.get(topic.courseId)!;
  const unit = catalog.unitsById.get(topic.unitId);
  const dependents = (catalog.graph.dependents.get(topic.id) ?? []).map((id) => catalog.topicsById.get(id)!).filter(Boolean);
  const isReady = topic.status === 'ready';
  const state = st?.state ?? 'planned';

  return (
    <CourseAccent color={course.color} className="space-y-8">
      <header className="space-y-4">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
          <Link to={`/course/${course.id}`} style={{ color: course.color }}>
            {course.title}
          </Link>
          <span>/</span>
          {unit && <Link to={`/course/${course.id}#${unit.id}`}>Unit {unit.number}: {unit.title}</Link>}
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{topic.title}</h1>
          <TopicStateBadge state={state} />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" /> ~{topic.estMinutes} min
          </span>
          {isReady && <span>{topic.exampleCount} worked examples · {topic.problemCount} practice problems</span>}
          <code className="font-mono text-faint">{topic.id}</code>
          {topic.flags.map((f) => (
            <Badge key={f} color="#FFD38C">
              {FLAG_LABELS[f]}
            </Badge>
          ))}
        </div>
        {topic.prerequisites.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-faint">Builds on</span>
            {topic.prerequisites.map((pid) => {
              const p = catalog.topicsById.get(pid);
              const ps = states.get(pid)?.state ?? 'planned';
              const pc = p ? catalog.coursesById.get(p.courseId) : undefined;
              return (
                <Link key={pid} to={`/topic/${pid}`} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 hover:border-[#3a3a3a]">
                  <span className="size-2 rounded-full" style={{ background: STATE_COLOR[ps] }} />
                  {pc && pc.id !== course.id && <span style={{ color: pc.color }}>{pc.shortTitle}</span>}
                  <span className="text-ink">{p?.title ?? pid}</span>
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {state === 'locked' && st && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-amber/30 text-sm" data-testid="locked-notice">
          <p className="flex items-center gap-2 text-muted">
            <Lock className="size-4 text-amber" /> Unlocks after you master {st.blockers.map((b) => catalog.topicsById.get(b)?.title ?? b).join(', ')}.
          </p>
          <Button size="sm" variant="outline" onClick={() => void setSkipped(topic.id, true)}>
            <SkipForward /> Skip ahead: I already know this
          </Button>
        </Card>
      )}

      {isReady && (
        <div className="no-print flex flex-wrap items-center gap-2">
          <Button variant="primary" asChild>
            <Link to={`/practice/${topic.id}`} data-testid="start-practice">
              Practice ({topic.problemCount}) <ArrowRight />
            </Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link to={`/print/topic/${topic.id}`}>
              <Printer /> Print worksheet
            </Link>
          </Button>
          {st && !st.skipped && state !== 'mastered' && state !== 'review-due' && state !== 'locked' && (
            <Button variant="ghost" onClick={() => void setSkipped(topic.id, true)}>
              <SkipForward /> I already know this
            </Button>
          )}
          {st?.skipped && (
            <Button variant="ghost" onClick={() => void setSkipped(topic.id, false)}>
              <Undo2 /> Undo “I know this”
            </Button>
          )}
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs text-muted">
            <School className="size-3.5" /> In class now
            <Switch checked={st?.inClass ?? false} onCheckedChange={(v) => void setInClass(topic.id, v)} aria-label="My class is covering this topic now" />
          </label>
        </div>
      )}

      {isReady && st && st.state !== 'mastered' && st.mastery.attempts > 0 && (
        <Card className="space-y-2 p-4">
          <div className="flex justify-between text-xs text-muted">
            <span>Progress to mastery</span>
            <span>
              {st.mastery.score.toFixed(1)} / {st.mastery.needed} points
              {st.mastery.missingClean.length > 0 && ` · needs a clean “Got it” on ${st.mastery.missingClean.map((d) => ['', 'easy', 'medium', 'hard'][d]).join(' and ')}`}
            </span>
          </div>
          <ProgressBar value={st.mastery.progress} />
        </Card>
      )}

      {isReady ? (
        <article>
          {mod ? (
            <Suspense fallback={<PageLoading />}>
              <LessonBody Component={mod.default} />
            </Suspense>
          ) : (
            <PageLoading />
          )}
          <SummaryCard items={topic.summary} title={`${topic.title}: key formulas`} />
          <div className="no-print mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
            {st?.lessonDone ? (
              <p className="flex items-center gap-2 text-sm text-[var(--accent)]">
                <CircleCheck className="size-4" /> Lesson complete
              </p>
            ) : (
              <Button onClick={() => void completeLesson(topic.id)} data-testid="complete-lesson">
                <CircleCheck /> Mark lesson complete (+15 XP)
              </Button>
            )}
            <Button variant="primary" asChild>
              <Link to={`/practice/${topic.id}`}>
                Start practice <ArrowRight />
              </Link>
            </Button>
          </div>
        </article>
      ) : (
        <Card className="space-y-2 text-sm text-muted" data-testid="planned-notice">
          <p className="text-ink">This lesson is planned.</p>
          <p>
            The topic, its prerequisites and what it unlocks are already part of the knowledge graph. Its lesson and practice set will be written in a later phase. If you already know it, mark it so topics that build on it treat it as done.
          </p>
          <Button size="sm" variant="outline" onClick={() => void setSkipped(topic.id, !st?.skipped)}>
            {st?.skipped ? (
              <>
                <Undo2 /> Undo “I know this”
              </>
            ) : (
              <>
                <SkipForward /> I already know this
              </>
            )}
          </Button>
        </Card>
      )}

      {dependents.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">Unlocks</h2>
          <div className="flex flex-wrap gap-2">
            {dependents.map((d) => {
              const dc = catalog.coursesById.get(d.courseId)!;
              return (
                <Link key={d.id} to={`/topic/${d.id}`} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:text-ink">
                  {dc.id !== course.id && <span style={{ color: dc.color }}>{dc.shortTitle} · </span>}
                  {d.title}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </CourseAccent>
  );
}
