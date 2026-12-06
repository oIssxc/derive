import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { topicsOfUnit, unitsOf } from '@/content/catalog';
import { Tex } from '@/components/math/Tex';
import { Button } from '@/components/ui/button';
import { CourseAccent } from '@/components/topic/CourseAccent';
import NotFound from './NotFound';

/** Formula sheet for a course, built from every lesson's summary card. Printable. */
export default function FormulaSheetPage() {
  const { courseId = '' } = useParams();
  const { catalog } = useProgress();
  const course = catalog.coursesById.get(courseId);
  if (!course) return <NotFound />;
  const units = unitsOf(catalog, course.id)
    .map((u) => ({ u, topics: topicsOfUnit(catalog, u.id).filter((t) => t.summary.length > 0) }))
    .filter((x) => x.topics.length > 0);

  return (
    <CourseAccent color={course.color} className="space-y-6">
      <header className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/course/${course.id}`} className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
            <ArrowLeft className="size-3.5" /> {course.title}
          </Link>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{course.title} formula sheet</h1>
          <p className="text-xs text-faint">Built automatically from the summary card of every written lesson.</p>
        </div>
        <Button variant="primary" onClick={() => window.print()}>
          <Printer /> Print
        </Button>
      </header>
      <h1 className="hidden font-display text-xl font-bold print:block">{course.title}: formula sheet</h1>
      {units.length === 0 ? (
        <p className="text-muted">No lessons with summary cards yet.</p>
      ) : (
        <div className="columns-1 gap-6 print-plain md:columns-2 print:columns-2" data-testid="formula-sheet">
          {units.map(({ u, topics }) => (
            <section key={u.id} className="mb-6 break-inside-avoid-column">
              <h2 className="mb-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                Unit {u.number}: {u.title}
              </h2>
              {topics.map((t) => (
                <div key={t.id} className="mb-4 break-inside-avoid rounded-xl border border-line bg-card p-3">
                  <Link to={`/topic/${t.id}`} className="text-sm font-semibold text-ink hover:underline">
                    {t.title}
                  </Link>
                  {t.summary.map((s, i) => (
                    <div key={i} className="mt-1.5">
                      <p className="text-xs text-muted">{s.label}</p>
                      <Tex tex={s.tex} display />
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </CourseAccent>
  );
}
