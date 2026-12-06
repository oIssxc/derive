import { Link } from 'react-router-dom';
import { useProgress } from '@/storage/progress-context';
import { courseProgress } from '@/engine/states';
import { Card } from '@/components/ui/card';
import { ProgressRing } from '@/components/ui/progress-ring';

export default function CoursesPage() {
  const { catalog, states } = useProgress();
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Courses</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {catalog.courses.map((c) => {
          const p = courseProgress(catalog, states, c.id);
          const planned = c.status === 'planned';
          return (
            <Link key={c.id} to={`/course/${c.id}`} className={planned ? 'opacity-45' : ''}>
              <Card className="flex h-full gap-4 transition-colors hover:border-[#3a3a3a]">
                <ProgressRing value={p.fraction} size={64} color={c.color} label={`${c.title} progress`}>
                  <span className="font-mono text-xs text-muted">{Math.round(p.fraction * 100)}%</span>
                </ProgressRing>
                <div className="min-w-0 space-y-1">
                  <p className="font-display text-lg font-semibold" style={{ color: c.color }}>
                    {c.title}
                  </p>
                  <p className="text-sm text-muted">{c.description}</p>
                  <p className="text-xs text-faint">
                    {planned ? 'Planned course: content coming later' : `${c.unitIds.length} units · ${p.total} topics · ${p.ready} written · ${p.mastered} mastered`}
                  </p>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
