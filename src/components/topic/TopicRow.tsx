import { Link } from 'react-router-dom';
import { School } from 'lucide-react';
import type { Topic } from '@/content/catalog';
import { useProgress } from '@/storage/progress-context';
import { ProgressBar } from '@/components/ui/progress-ring';
import { cn } from '@/lib/utils';
import { TopicStateBadge } from './TopicStateBadge';
import { STATE_COLOR } from './state-style';

export function TopicRow({ topic, showCourse = false }: { topic: Topic; showCourse?: boolean }) {
  const { states, catalog } = useProgress();
  const st = states.get(topic.id);
  const state = st?.state ?? 'planned';
  const planned = state === 'planned';
  const course = catalog.coursesById.get(topic.courseId);
  return (
    <Link
      to={`/topic/${topic.id}`}
      className={cn('group flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-colors hover:border-line hover:bg-card-2', planned && 'opacity-50')}
      data-topic={topic.id}
    >
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: STATE_COLOR[state], boxShadow: state === 'mastered' ? `0 0 8px ${STATE_COLOR[state]}` : undefined }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-ink group-hover:text-white">
          {showCourse && course && <span className="mr-1.5 font-mono text-[11px]" style={{ color: course.color }}>{course.shortTitle}</span>}
          {topic.title}
        </p>
        {!planned && st && st.state !== 'mastered' && st.mastery.attempts > 0 && <ProgressBar value={st.mastery.progress} className="mt-1.5 h-1 max-w-48" />}
      </div>
      {st?.inClass && <School className="size-3.5 text-sky" aria-label="In class now" />}
      {!planned && topic.problemCount > 0 && <span className="hidden font-mono text-[11px] text-faint sm:inline">{topic.problemCount}p</span>}
      <TopicStateBadge state={state} />
    </Link>
  );
}
