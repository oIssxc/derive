import { Link } from 'react-router-dom';
import { ArrowRight, Brain, CalendarCheck, Flame, School, Sparkles, Target } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { buildDailyReview, nextReviewAt } from '@/engine/review';
import { courseProgress, nextUp, ratingsByTopic } from '@/engine/states';
import { needsRemediation } from '@/engine/mastery';
import { weakestPrerequisite } from '@/engine/remediation';
import { lastNDays, streak, xpToday } from '@/engine/xp';
import { Card, CardEyebrow, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ProgressRing } from '@/components/ui/progress-ring';
import { TopicRow } from '@/components/topic/TopicRow';
import { relativeDays } from '@/lib/utils';

export default function Dashboard() {
  const { catalog, states, snapshot, now, ready } = useProgress();
  const due = buildDailyReview(catalog, snapshot, now, 999);
  const goal = snapshot.settings.dailyGoal;
  const today = xpToday(snapshot.days, now);
  const str = streak(snapshot.days, goal, now);
  const nextReview = nextReviewAt(snapshot, now);
  const classTopics = catalog.topics.filter((t) => states.get(t.id)?.inClass);
  const classCourses = new Set(classTopics.map((t) => t.courseId));
  const upNext = nextUp(catalog, states, 5, classCourses.size ? (t) => classCourses.has(t.courseId) : undefined);
  const masteredCount = [...states.values()].filter((s) => s.state === 'mastered' || s.state === 'review-due').length;
  const byTopic = ratingsByTopic(snapshot.ratings);
  const struggling = catalog.topics
    .filter((t) => needsRemediation(byTopic.get(t.id) ?? [], snapshot.settings.mastery))
    .map((t) => ({ topic: t, suggestion: weakestPrerequisite(catalog, snapshot, t.id) }))
    .slice(0, 3);
  const days = lastNDays(snapshot.days, 14, now);
  const maxDay = Math.max(goal, ...days.map((d) => d.xp));

  return (
    <div className="space-y-8" data-ready={ready}>
      <header className="space-y-1">
        <p className="text-sm text-muted">{new Date(now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {today >= goal ? 'Goal reached. Nice work.' : due.length ? 'Reviews are waiting.' : 'Ready to learn something?'}
        </h1>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="flex items-center gap-4 p-4">
          <ProgressRing value={today / goal} size={56} label="Daily goal progress">
            <Target className="size-4 text-[var(--accent)]" />
          </ProgressRing>
          <div>
            <CardEyebrow>Daily goal</CardEyebrow>
            <p className="font-display text-xl" data-testid="xp-today">
              {today}
              <span className="text-sm text-muted"> / {goal} XP</span>
            </p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="grid size-14 place-items-center rounded-full bg-amber/10">
            <Flame className={str ? 'size-6 text-amber' : 'size-6 text-faint'} />
          </div>
          <div>
            <CardEyebrow>Streak</CardEyebrow>
            <p className="font-display text-xl">
              {str} <span className="text-sm text-muted">day{str === 1 ? '' : 's'}</span>
            </p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4" style={{ ['--accent' as string]: '#FF9ECF' }}>
          <div className="grid size-14 place-items-center rounded-full bg-pink/10">
            <CalendarCheck className="size-6 text-pink" />
          </div>
          <div>
            <CardEyebrow>Reviews due</CardEyebrow>
            <p className="font-display text-xl" data-testid="due-count">
              {due.length}
            </p>
            {due.length === 0 && nextReview && <p className="text-xs text-faint">next {relativeDays(nextReview, now)}</p>}
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="grid size-14 place-items-center rounded-full bg-mint/10">
            <Sparkles className="size-6 text-mint" />
          </div>
          <div>
            <CardEyebrow>Mastered</CardEyebrow>
            <p className="font-display text-xl">
              {masteredCount} <span className="text-sm text-muted">topics</span>
            </p>
          </div>
        </Card>
      </div>

      {due.length > 0 && (
        <Card className="glow flex flex-wrap items-center justify-between gap-4 border-pink/40" style={{ ['--accent' as string]: '#FF9ECF' }}>
          <div>
            <CardTitle>Daily Review</CardTitle>
            <p className="text-sm text-muted">
              {due.length} problem{due.length === 1 ? '' : 's'} due, interleaved across {new Set(due.map((d) => d.topicId)).size} topic(s). Reviews earn 1.5× XP.
            </p>
          </div>
          <Button variant="primary" asChild>
            <Link to="/review">
              Start review <ArrowRight />
            </Link>
          </Button>
        </Card>
      )}

      {struggling.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Brain className="size-5 text-pink" /> Shore up a foundation
          </h2>
          {struggling.map(({ topic, suggestion }) => (
            <Card key={topic.id} className="border-pink/30 p-4 text-sm" data-testid="remediation-card">
              <p className="text-ink">
                You have been missing problems in <strong>{topic.title}</strong>.
              </p>
              {suggestion && (
                <p className="mt-1 text-muted">
                  {suggestion.reason}{' '}
                  <Link className="text-pink underline underline-offset-2" to={`/topic/${suggestion.topic.id}`}>
                    Review {suggestion.topic.title}
                  </Link>
                </p>
              )}
            </Card>
          ))}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <School className="size-5 text-sky" /> In class now
            </h2>
            <Link to="/class" className="text-xs text-muted hover:text-ink">
              Edit
            </Link>
          </div>
          {classTopics.length ? (
            <Card className="space-y-0.5 p-2">
              {classTopics.map((t) => (
                <TopicRow key={t.id} topic={t} showCourse />
              ))}
            </Card>
          ) : (
            <Card className="text-sm text-muted">
              Mark the topics your class is covering and the dashboard will focus on them.{' '}
              <Link className="text-sky underline underline-offset-2" to="/class">
                Study alongside class
              </Link>
            </Card>
          )}
          <h2 className="pt-3 font-display text-lg font-semibold">Up next</h2>
          <Card className="space-y-0.5 p-2" data-testid="up-next">
            {upNext.length ? upNext.map((t) => <TopicRow key={t.id} topic={t} showCourse />) : <p className="p-3 text-sm text-muted">Everything available is mastered. Check the skill tree.</p>}
          </Card>
        </section>
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Courses</h2>
          <div className="grid grid-cols-2 gap-3">
            {catalog.courses.map((c) => {
              const p = courseProgress(catalog, states, c.id);
              return (
                <Link key={c.id} to={`/course/${c.id}`} className={c.status === 'planned' ? 'opacity-40' : ''}>
                  <Card className="flex h-full flex-col items-center gap-2 p-4 text-center transition-colors hover:border-[#3a3a3a]">
                    <ProgressRing value={p.fraction} size={58} color={c.color} label={`${c.title}: ${p.mastered} of ${p.ready} ready topics mastered`}>
                      <span className="font-mono text-[11px] text-muted">{Math.round(p.fraction * 100)}%</span>
                    </ProgressRing>
                    <p className="text-sm text-ink">{c.title}</p>
                    <p className="text-[11px] text-faint">{c.status === 'planned' ? 'Planned' : `${p.ready}/${p.total} topics written`}</p>
                  </Card>
                </Link>
              );
            })}
          </div>
          <Card className="p-4">
            <CardEyebrow className="mb-3">Last 14 days</CardEyebrow>
            <div className="flex h-20 items-end gap-1" aria-label="XP per day for the last 14 days">
              {days.map((d) => (
                <div key={d.date} className="flex-1" title={`${d.date}: ${d.xp} XP`}>
                  <div
                    className="w-full rounded-t"
                    style={{ height: `${Math.max(3, (d.xp / maxDay) * 80)}px`, background: d.xp >= goal ? '#5FF4D0' : d.xp > 0 ? '#2f6f60' : '#232323' }}
                  />
                </div>
              ))}
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}
