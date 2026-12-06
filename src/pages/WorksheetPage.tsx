import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { buildFinalReview, buildProblemList, buildTopicSet, buildUnitAll, buildUnitReview, type ProblemSet } from '@/content/sets';
import { buildDailyReview } from '@/engine/review';
import { RichInline, RichText } from '@/components/math/RichText';
import { Tex } from '@/components/math/Tex';
import { DIFFICULTY_LABEL } from '@/components/practice/DifficultyPips';
import { PageLoading } from '@/components/layout/PageLoading';

/**
 * Print-friendly worksheet: problems first (with room to work), then an
 * answer key, then full worked solutions. Rendered on a white "paper" page.
 */
export default function WorksheetPage() {
  const { kind = '', id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { catalog, snapshot, now, ready } = useProgress();
  const [set, setSet] = useState<ProblemSet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const showKey = params.get('key') !== '0';
  const showSolutions = params.get('solutions') !== '0';
  const all = params.get('all') === '1';

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const load = async (): Promise<ProblemSet> => {
      switch (kind) {
        case 'topic':
          return buildTopicSet(id);
        case 'unit': {
          const u = catalog.unitsById.get(id);
          return all || !u?.reviewCount ? buildUnitAll(id) : buildUnitReview(id);
        }
        case 'final':
          return buildFinalReview(id);
        case 'review':
          return buildProblemList(
            buildDailyReview(catalog, snapshot, now).map((r) => r.problemId),
            'Daily review',
          );
        default:
          throw new Error('Unknown worksheet type');
      }
    };
    load()
      .then((s) => alive && setSet(s))
      .catch((e: unknown) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, id, all, ready]);

  const toggle = (key: string, on: boolean) => {
    const p = new URLSearchParams(params);
    if (on) p.delete(key);
    else p.set(key, '0');
    setParams(p, { replace: true });
  };

  if (error) return <p className="p-8 text-danger">{error}</p>;
  if (!set) return <PageLoading />;
  const course = (() => {
    const first = set.items[0];
    const t = first ? catalog.topicsById.get(first.topicId) : undefined;
    return t ? catalog.coursesById.get(t.courseId) : catalog.coursesById.get(id);
  })();

  return (
    <div className="min-h-screen bg-[#e9e9e9] text-black print:bg-white">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-black/10 bg-white/90 px-4 py-3 text-sm backdrop-blur">
        <button type="button" onClick={() => history.back()} className="inline-flex cursor-pointer items-center gap-1 text-black/60 hover:text-black">
          <ArrowLeft className="size-4" /> Back
        </button>
        <span className="text-black/40">|</span>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={showKey} onChange={(e) => toggle('key', e.target.checked)} /> Answer key
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={showSolutions} onChange={(e) => toggle('solutions', e.target.checked)} /> Full solutions
        </label>
        {kind === 'unit' && catalog.unitsById.get(id)?.reviewCount ? (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => {
                const p = new URLSearchParams(params);
                if (e.target.checked) p.set('all', '1');
                else p.delete('all');
                setParams(p, { replace: true });
              }}
            />{' '}
            Every topic problem (instead of the mixed review set)
          </label>
        ) : null}
        <button type="button" onClick={() => window.print()} className="ml-auto inline-flex cursor-pointer items-center gap-2 rounded-lg bg-black px-4 py-2 font-medium text-white" data-testid="print-button">
          <Printer className="size-4" /> Print
        </button>
      </div>

      <article className="print-plain mx-auto my-6 max-w-[820px] bg-white px-8 py-10 shadow-sm print:my-0 print:max-w-none print:px-0 print:py-0 print:shadow-none sm:px-12" data-testid="worksheet">
        <header className="mb-8 border-b-2 border-black pb-4">
          <p className="text-xs uppercase tracking-[0.2em] text-black/60">Derive · {course?.title ?? 'Worksheet'}</p>
          <h1 className="font-display text-2xl font-bold">{set.title}</h1>
          {set.subtitle && <p className="text-sm text-black/70">{set.subtitle} · {set.items.length} problems</p>}
          <div className="mt-4 flex gap-8 text-sm text-black/70">
            <span>Name ________________________</span>
            <span>Date ______________</span>
          </div>
        </header>

        {set.items.length === 0 && <p className="text-black/60">There are no problems in this set right now.</p>}

        <ol className="space-y-8">
          {set.items.map(({ problem }, i) => (
            <li key={problem.id} className="avoid-break" data-testid="worksheet-problem">
              <div className="flex gap-3">
                <span className="font-display text-lg font-bold">{i + 1}.</span>
                <div className="min-w-0 flex-1">
                  <p className="mb-1 text-[11px] uppercase tracking-wider text-black/50">{DIFFICULTY_LABEL[problem.difficulty]}</p>
                  <RichText text={problem.statement} />
                  <div className="mt-2 h-28 print:h-40" aria-hidden />
                </div>
              </div>
            </li>
          ))}
        </ol>

        {showKey && set.items.length > 0 && (
          <section className="print-break mt-12" data-testid="answer-key">
            <h2 className="mb-4 border-b-2 border-black pb-2 font-display text-xl font-bold">Answer key</h2>
            <ol className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {set.items.map(({ problem }, i) => (
                <li key={problem.id} className="avoid-break flex gap-2">
                  <span className="font-bold">{i + 1}.</span>
                  <div className="min-w-0">
                    <RichInline text={problem.answer} />
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {showSolutions && set.items.length > 0 && (
          <section className="print-break mt-12" data-testid="full-solutions">
            <h2 className="mb-4 border-b-2 border-black pb-2 font-display text-xl font-bold">Full solutions</h2>
            <ol className="space-y-8">
              {set.items.map(({ problem, topicId }, i) => (
                <li key={problem.id} className="avoid-break">
                  <p className="mb-1 font-bold">
                    {i + 1}. <span className="font-normal text-black/60">{catalog.topicsById.get(topicId)?.title}</span>
                  </p>
                  <div className="mb-2 text-sm">
                    <RichText text={problem.statement} />
                  </div>
                  <ol className="space-y-2 border-l-2 border-black/15 pl-4">
                    {problem.steps.map((s, j) => (
                      <li key={j} className="text-sm">
                        {s.math && <Tex tex={s.math} display />}
                        <p className="text-black/75">
                          <RichInline text={s.why} />
                        </p>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-2 text-sm">
                    <strong>Answer: </strong>
                    <RichInline text={problem.answer} />
                  </p>
                  <p className="mt-1 text-xs text-black/70">
                    <strong>Common mistakes: </strong>
                    {problem.commonMistakes.map((m, k) => (
                      <span key={k}>
                        <RichInline text={m} />{' '}
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </article>
    </div>
  );
}
