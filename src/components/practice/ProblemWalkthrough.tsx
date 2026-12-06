import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Footprints, Lightbulb, ListChecks, TriangleExclamationPoint } from 'lucide-react';
import type { Problem } from '@/content/schema';
import { SELF_RATINGS, SELF_RATING_LABELS, type SelfRating } from '@/engine/types';
import { RichInline, RichText } from '@/components/math/RichText';
import { Tex } from '@/components/math/Tex';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DifficultyPips } from './DifficultyPips';

export interface RevealMeta {
  hintsUsed: number;
  stepsRevealed: number;
}

interface Props {
  problem: Problem;
  /** e.g. "Problem 3 of 10" */
  position?: string | undefined;
  topicTitle?: string | undefined;
  /** Interleaved review: hide which topic this is until the solution is revealed. */
  hideTopicUntilReveal?: boolean | undefined;
  onRate: (rating: SelfRating, meta: RevealMeta) => void | Promise<void>;
  /** Rating already given (locks the controls). */
  ratedAs?: SelfRating | null | undefined;
  /** Enable global keyboard shortcuts (H, Space, F, A, 1–4). */
  shortcuts?: boolean | undefined;
}

const HINT_LABELS = ['Strategy', 'First move'];

const RATING_STYLE: Record<SelfRating, string> = {
  'got-it': '#5FF4D0',
  hints: '#7ED6FF',
  walkthrough: '#D38CFF',
  missed: '#FF9ECF',
};

export function ProblemWalkthrough({ problem, position, topicTitle, hideTopicUntilReveal, onRate, ratedAs, shortcuts = true }: Props) {
  const [hints, setHints] = useState(0);
  const [steps, setSteps] = useState(0);
  const [answerShown, setAnswerShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const stepsEndRef = useRef<HTMLDivElement>(null);

  // reset when the problem changes
  useEffect(() => {
    setHints(0);
    setSteps(0);
    setAnswerShown(false);
  }, [problem.id]);

  const totalSteps = problem.steps.length;
  const allSteps = steps >= totalSteps;
  const solved = allSteps || answerShown;
  const locked = Boolean(ratedAs) || busy;

  const nextHint = useCallback(() => setHints((h) => Math.min(h + 1, problem.hints.length)), [problem.hints.length]);
  const nextStep = useCallback(() => setSteps((s) => Math.min(s + 1, totalSteps)), [totalSteps]);
  const fullSolution = useCallback(() => {
    setSteps(totalSteps);
    setAnswerShown(true);
  }, [totalSteps]);
  const showAnswer = useCallback(() => setAnswerShown(true), []);

  const rate = useCallback(
    async (r: SelfRating) => {
      if (locked) return;
      setBusy(true);
      try {
        await onRate(r, { hintsUsed: hints, stepsRevealed: steps });
      } finally {
        setBusy(false);
      }
    },
    [locked, onRate, hints, steps],
  );

  useEffect(() => {
    if (steps > 0) stepsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [steps]);

  useEffect(() => {
    if (!shortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      const k = e.key.toLowerCase();
      if (k === 'h') nextHint();
      else if (k === ' ' || e.code === 'Space') {
        e.preventDefault();
        nextStep();
      } else if (k === 'f') fullSolution();
      else if (k === 'a') showAnswer();
      else if (['1', '2', '3', '4'].includes(k)) void rate(SELF_RATINGS[Number(k) - 1]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcuts, nextHint, nextStep, fullSolution, showAnswer, rate]);

  const showTopic = topicTitle && (!hideTopicUntilReveal || solved);

  return (
    <article className="reveal space-y-5" data-testid="walkthrough" aria-label={`Problem ${problem.id}`}>
      <header className="flex flex-wrap items-center gap-3 text-xs text-muted">
        {position && <span className="font-mono text-faint">{position}</span>}
        <DifficultyPips difficulty={problem.difficulty} />
        {showTopic ? <span className="rounded-full border border-line px-2 py-0.5">{topicTitle}</span> : hideTopicUntilReveal ? <span className="rounded-full border border-dashed border-line px-2 py-0.5 text-faint">topic hidden: identify the technique</span> : null}
      </header>

      <div className="rounded-2xl border border-line bg-card p-5 sm:p-6">
        <div className="text-[1.08rem] text-ink" data-testid="statement">
          <RichText text={problem.statement} />
        </div>
        {!solved && hints === 0 && steps === 0 && <p className="mt-4 text-xs text-faint">Work it on paper first. Reveal help only when you need it.</p>}
      </div>

      {hints > 0 && (
        <section aria-label="Hints" className="space-y-2">
          {problem.hints.slice(0, hints).map((h, i) => (
            <div key={i} className="reveal flex gap-3 rounded-xl border border-sky/25 bg-sky/5 p-4" data-testid="hint">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-sky" />
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-sky">
                  Hint {i + 1} · {HINT_LABELS[i] ?? 'Next'}
                </p>
                <div className="text-[0.97rem] text-[#dcdcdc]">
                  <RichInline text={h} />
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {steps > 0 && (
        <section aria-label="Walkthrough" className="space-y-3">
          <ol className="space-y-3">
            {problem.steps.slice(0, steps).map((s, i) => (
              <li key={i} className="reveal rounded-xl border border-line bg-panel p-4" data-testid="step">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--accent)_18%,transparent)] font-mono text-xs text-[var(--accent)]">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    {s.math && <Tex tex={s.math} display className="text-ink" />}
                    <p className="text-[0.95rem] leading-relaxed text-muted">
                      <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wider text-faint">Why</span>
                      <RichInline text={s.why} />
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <div ref={stepsEndRef} />
        </section>
      )}

      {solved && (
        <section className="reveal space-y-3">
          <div className="rounded-xl border border-[color-mix(in_oklab,var(--accent)_45%,transparent)] bg-[color-mix(in_oklab,var(--accent)_7%,transparent)] p-4 glow" data-testid="final-answer">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">Final answer</p>
            <div className="text-lg text-ink">
              <RichText text={problem.answer} />
            </div>
          </div>
          {(allSteps || answerShown) && (
            <div className="rounded-xl border border-amber/25 bg-amber/5 p-4" data-testid="common-mistakes">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber">
                <TriangleExclamationPoint className="size-3.5" /> Common mistakes
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-[0.95rem] text-[#dcdcdc]">
                {problem.commonMistakes.map((m, i) => (
                  <li key={i}>
                    <RichInline text={m} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <div className="no-print sticky bottom-0 z-10 -mx-1 space-y-3 border-t border-line/60 bg-bg/90 px-1 pb-3 pt-3 backdrop-blur">
        <div className="flex flex-wrap gap-2">
          <Button onClick={nextHint} disabled={hints >= problem.hints.length} aria-keyshortcuts="h">
            <Lightbulb /> {hints === 0 ? 'Hint' : hints >= problem.hints.length ? 'No more hints' : 'Next hint'}
            <Kbd>H</Kbd>
          </Button>
          <Button variant="outline" onClick={nextStep} disabled={allSteps} aria-keyshortcuts="Space">
            <Footprints /> {steps === 0 ? 'Walk me through it' : allSteps ? 'All steps shown' : `Next step (${steps}/${totalSteps})`}
            <Kbd>Space</Kbd>
          </Button>
          <Button variant="ghost" onClick={fullSolution} disabled={allSteps && answerShown} aria-keyshortcuts="f">
            <ListChecks /> Show full solution <Kbd>F</Kbd>
          </Button>
          {!solved && (
            <Button variant="ghost" onClick={showAnswer} aria-keyshortcuts="a">
              <Eye /> Check answer <Kbd>A</Kbd>
            </Button>
          )}
        </div>
        <div>
          <p className="mb-2 text-xs text-faint">{ratedAs ? 'Rated. Your rating schedules the next review.' : 'How did it go on paper?'}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Rate yourself">
            {SELF_RATINGS.map((r, i) => (
              <button
                key={r}
                type="button"
                onClick={() => void rate(r)}
                disabled={locked}
                aria-pressed={ratedAs === r}
                aria-keyshortcuts={String(i + 1)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-all disabled:cursor-default',
                  ratedAs === r ? 'text-black' : 'text-ink hover:brightness-125',
                  locked && ratedAs !== r && 'opacity-35',
                )}
                style={{
                  borderColor: `color-mix(in oklab, ${RATING_STYLE[r]} 45%, transparent)`,
                  background: ratedAs === r ? RATING_STYLE[r] : `color-mix(in oklab, ${RATING_STYLE[r]} 8%, transparent)`,
                }}
              >
                <span>{SELF_RATING_LABELS[r]}</span>
                <Kbd>{i + 1}</Kbd>
              </button>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="hidden rounded border border-line bg-black/30 px-1.5 py-px font-mono text-[10px] text-faint sm:inline">{children}</kbd>;
}
