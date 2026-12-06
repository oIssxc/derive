import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { CalendarCheck, Flame, LayoutDashboard, Menu, Network, School, Search, Settings, X, GraduationCap } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { courseProgress } from '@/engine/states';
import { buildDailyReview } from '@/engine/review';
import { streak, xpToday } from '@/engine/xp';
import { ProgressRing } from '@/components/ui/progress-ring';
import { cn } from '@/lib/utils';
import { PageLoading } from './PageLoading';

export function AppShell() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      {/* mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/85 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button type="button" className="rounded-lg p-2 text-muted hover:bg-card-2 hover:text-ink" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </header>
      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-40 w-[264px] -translate-x-full overflow-y-auto border-r border-line bg-panel transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          open && 'translate-x-0',
        )}
        aria-label="Main navigation"
      >
        <Sidebar />
      </aside>
      <main className="min-w-0 px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <div className="mx-auto max-w-5xl">
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-[#5FF4D0] font-display text-lg font-bold text-black shadow-[0_0_18px_-4px_#5FF4D0]">∂</span>
      <span className="font-display text-lg font-semibold tracking-tight">Derive</span>
    </Link>
  );
}

function Sidebar() {
  const { catalog, states, snapshot, now } = useProgress();
  const due = buildDailyReview(catalog, snapshot, now, 999).length;
  const today = xpToday(snapshot.days, now);
  const goal = snapshot.settings.dailyGoal;
  const str = streak(snapshot.days, goal, now);

  const item = (to: string, icon: React.ReactNode, label: string, badge?: React.ReactNode) => (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cn('flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:bg-card-2 hover:text-ink [&_svg]:size-4', isActive && 'bg-card-2 text-ink')
      }
    >
      {icon}
      <span className="flex-1">{label}</span>
      {badge}
    </NavLink>
  );

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="hidden px-1 pt-2 lg:block">
        <Brand />
      </div>
      <nav className="space-y-1">
        {item('/', <LayoutDashboard />, 'Dashboard')}
        {item(
          '/review',
          <CalendarCheck />,
          'Daily review',
          due > 0 ? <span className="rounded-full bg-pink px-1.5 text-[11px] font-semibold text-black">{due}</span> : null,
        )}
        {item('/tree', <Network />, 'Skill tree')}
        {item('/search', <Search />, 'Search')}
        {item('/class', <School />, 'Study alongside class')}
        {item('/courses', <GraduationCap />, 'All courses')}
      </nav>
      <div>
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Courses</p>
        <nav className="space-y-0.5">
          {catalog.courses.map((c) => {
            const p = courseProgress(catalog, states, c.id);
            const planned = c.status === 'planned';
            return (
              <NavLink
                key={c.id}
                to={`/course/${c.id}`}
                className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3 py-1.5 text-sm text-muted hover:bg-card-2 hover:text-ink', isActive && 'bg-card-2 text-ink', planned && 'opacity-45')}
              >
                <ProgressRing value={p.fraction} size={22} stroke={3} color={c.color} label={`${c.title} progress`} />
                <span className="flex-1 truncate">{c.title}</span>
                {planned ? <span className="text-[10px] uppercase tracking-wider text-faint">planned</span> : <span className="font-mono text-[11px] text-faint">{p.ready ? `${p.mastered}/${p.ready}` : '—'}</span>}
              </NavLink>
            );
          })}
        </nav>
      </div>
      <div className="mt-auto space-y-3">
        <div className="rounded-2xl border border-line bg-card p-3">
          <div className="flex items-center gap-3">
            <ProgressRing value={today / goal} size={44} stroke={5} label="Daily goal">
              <span className="font-mono text-[10px] text-muted">{Math.min(99, Math.round((today / goal) * 100))}%</span>
            </ProgressRing>
            <div className="text-sm">
              <p className="text-ink">
                {today} / {goal} XP
              </p>
              <p className="flex items-center gap-1 text-xs text-muted">
                <Flame className={cn('size-3.5', str > 0 ? 'text-amber' : 'text-faint')} /> {str}-day streak
              </p>
            </div>
          </div>
        </div>
        {item('/settings', <Settings />, 'Settings & backup')}
      </div>
    </div>
  );
}
