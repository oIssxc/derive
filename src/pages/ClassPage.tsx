import { useState } from 'react';
import { School } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { topicsOfUnit, unitsOf } from '@/content/catalog';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { TopicStateBadge } from '@/components/topic/TopicStateBadge';
import { CourseAccent } from '@/components/topic/CourseAccent';
import { Segmented } from '@/widgets/WidgetFrame';

/** "Study alongside class": mark the topics my class is covering now. */
export default function ClassPage() {
  const { catalog, states, setInClass } = useProgress();
  const active = catalog.courses.filter((c) => c.status === 'active');
  const [courseId, setCourseId] = useState(active.find((c) => c.id === 'calc2')?.id ?? active[0]?.id ?? '');
  const course = catalog.coursesById.get(courseId);
  const count = [...states.values()].filter((s) => s.inClass).length;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight">
          <School className="size-6 text-sky" /> Study alongside class
        </h1>
        <p className="max-w-2xl text-sm text-muted">
          Switch on the topics your class is covering right now. The dashboard puts them first, &quot;Up next&quot; focuses on their course, and Daily Review shows them first in each round. {count} topic(s) marked.
        </p>
      </header>
      <Segmented value={courseId} onChange={setCourseId} options={active.map((c) => ({ value: c.id, label: c.title }))} label="Course" />
      {course && (
        <CourseAccent color={course.color} className="space-y-5">
          {unitsOf(catalog, course.id).map((u) => (
            <section key={u.id}>
              <h2 className="mb-2 font-display font-semibold">
                Unit {u.number}: {u.title}
              </h2>
              <Card className="divide-y divide-line/60 p-0">
                {topicsOfUnit(catalog, u.id).map((t) => {
                  const st = states.get(t.id);
                  return (
                    <label key={t.id} className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-card-2">
                      <Switch checked={st?.inClass ?? false} onCheckedChange={(v) => void setInClass(t.id, v)} aria-label={`${t.title} is in class now`} />
                      <span className="flex-1 text-ink">{t.title}</span>
                      <TopicStateBadge state={st?.state ?? 'planned'} />
                    </label>
                  );
                })}
              </Card>
            </section>
          ))}
        </CourseAccent>
      )}
    </div>
  );
}
