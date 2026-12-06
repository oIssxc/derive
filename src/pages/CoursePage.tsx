import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Printer, Shuffle, Sigma, Trophy } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { courseProgress } from '@/engine/states';
import { topicsOfUnit, unitsOf } from '@/content/catalog';
import { FLAG_LABELS } from '@/content/schema';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProgressRing } from '@/components/ui/progress-ring';
import { TopicRow } from '@/components/topic/TopicRow';
import { CourseAccent } from '@/components/topic/CourseAccent';
import NotFound from './NotFound';

export default function CoursePage() {
  const { courseId = '' } = useParams();
  const { catalog, states } = useProgress();
  const course = catalog.coursesById.get(courseId);
  if (!course) return <NotFound />;
  const p = courseProgress(catalog, states, course.id);
  const units = unitsOf(catalog, course.id);
  const readyUnits = units.filter((u) => topicsOfUnit(catalog, u.id).some((t) => t.status === 'ready'));

  return (
    <CourseAccent color={course.color} className="space-y-8">
      <header className="flex flex-wrap items-center gap-5">
        <ProgressRing value={p.fraction} size={84} stroke={7} color={course.color} label={`${course.title} progress`}>
          <span className="font-display text-lg">{Math.round(p.fraction * 100)}%</span>
        </ProgressRing>
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-glow" style={{ color: course.color }}>
            {course.title}
          </h1>
          <p className="max-w-2xl text-muted">{course.description}</p>
          <p className="text-xs text-faint">
            {p.mastered} of {p.ready} written topics mastered · {p.total} topics in the course
          </p>
        </div>
      </header>

      {course.status === 'planned' ? (
        <Card className="text-muted">
          This course is a planned stub. It shows up greyed out in the skill tree, and it becomes live as soon as units are added to its folder (see docs/AUTHORING.md).
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link to={`/formulas/${course.id}`}>
                <Sigma /> Formula sheet
              </Link>
            </Button>
            {readyUnits.length > 0 && (
              <>
                <Button asChild variant="outline">
                  <Link to={`/mixed/final/${course.id}`}>
                    <Trophy /> Final-exam review
                  </Link>
                </Button>
                <Button asChild variant="ghost">
                  <Link to={`/print/final/${course.id}`}>
                    <Printer /> Print final review
                  </Link>
                </Button>
              </>
            )}
          </div>
          <div className="space-y-6">
            {units.map((u) => {
              const topics = topicsOfUnit(catalog, u.id);
              const ready = topics.filter((t) => t.status === 'ready').length;
              return (
                <section key={u.id} className="space-y-2" id={u.id}>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-faint">Unit {u.number}</p>
                      <h2 className="flex flex-wrap items-center gap-2 font-display text-xl font-semibold">
                        {u.title}
                        {u.flags.map((f) => (
                          <Badge key={f} color="#FFD38C">
                            {FLAG_LABELS[f]}
                          </Badge>
                        ))}
                      </h2>
                      <p className="max-w-2xl text-sm text-muted">{u.description}</p>
                    </div>
                    {ready > 0 && (
                      <div className="flex gap-2">
                        {u.reviewCount > 0 && (
                          <Button asChild size="sm" variant="outline">
                            <Link to={`/mixed/unit/${u.id}`}>
                              <Shuffle /> Mixed review
                            </Link>
                          </Button>
                        )}
                        <Button asChild size="sm" variant="ghost">
                          <Link to={`/print/unit/${u.id}`}>
                            <Printer /> Worksheet
                          </Link>
                        </Button>
                      </div>
                    )}
                  </div>
                  <Card className="space-y-0.5 p-2">
                    {topics.map((t) => (
                      <TopicRow key={t.id} topic={t} />
                    ))}
                  </Card>
                  {ready === 0 && <p className="px-1 text-xs text-faint">Lessons for this unit are planned. The topics and prerequisites are already in the skill tree.</p>}
                </section>
              );
            })}
          </div>
          <Link to="/tree" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            See how it all connects in the skill tree <ArrowRight className="size-3.5" />
          </Link>
        </>
      )}
    </CourseAccent>
  );
}
