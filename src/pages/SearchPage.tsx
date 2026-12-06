import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import MiniSearch from 'minisearch';
import { BookOpen, FileQuestionMark, Search as SearchIcon, Waypoints } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { loadLessonSearchText, loadPractice } from '@/content/registry';
import { plainText } from '@/lib/richtext';
import { Card } from '@/components/ui/card';
import { RichInline } from '@/components/math/RichText';
import { TopicStateBadge } from '@/components/topic/TopicStateBadge';

interface Doc {
  id: string;
  kind: 'topic' | 'lesson' | 'problem';
  topicId: string;
  title: string;
  text: string;
  /** rich-text snippet for problems */
  snippet?: string;
}

export default function SearchPage() {
  const { catalog, states } = useProgress();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [docs, setDocs] = useState<Doc[] | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const out: Doc[] = [];
      for (const t of catalog.topics) {
        const course = catalog.coursesById.get(t.courseId);
        out.push({
          id: `topic:${t.id}`,
          kind: 'topic',
          topicId: t.id,
          title: t.title,
          text: [t.description ?? '', course?.title ?? '', t.id, ...t.summary.map((s) => `${s.label} ${s.tex}`)].join(' '),
        });
      }
      const ready = catalog.topics.filter((t) => t.status === 'ready');
      await Promise.all(
        ready.map(async (t) => {
          out.push({ id: `lesson:${t.id}`, kind: 'lesson', topicId: t.id, title: `${t.title} (lesson)`, text: await loadLessonSearchText(t.id) });
          for (const p of await loadPractice(t.id)) {
            out.push({
              id: `problem:${p.id}`,
              kind: 'problem',
              topicId: t.id,
              title: t.title,
              text: [p.statement, p.answer, ...p.hints].map(plainText).join(' '),
              snippet: p.statement,
            });
          }
        }),
      );
      if (alive) setDocs(out);
    })();
    return () => {
      alive = false;
    };
  }, [catalog]);

  const index = useMemo(() => {
    if (!docs) return null;
    const ms = new MiniSearch<Doc>({ fields: ['title', 'text'], storeFields: ['id', 'kind', 'topicId', 'title', 'snippet'], searchOptions: { boost: { title: 3 }, prefix: true, fuzzy: 0.2 } });
    ms.addAll(docs);
    return ms;
  }, [docs]);

  const results = useMemo(() => (index && q.trim().length >= 2 ? index.search(q).slice(0, 60) : []), [index, q]);
  const groups = {
    topic: results.filter((r) => r.kind === 'topic'),
    lesson: results.filter((r) => r.kind === 'lesson'),
    problem: results.filter((r) => r.kind === 'problem'),
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Search</h1>
      <label className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 focus-within:border-[var(--accent)]">
        <SearchIcon className="size-5 text-muted" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
          placeholder="Search topics, lessons and problems (e.g. “partial fractions”, “sec^3”, “Simpson”)"
          className="flex-1 bg-transparent text-ink outline-none placeholder:text-faint"
          aria-label="Search"
          data-testid="search-input"
        />
      </label>
      {!docs && <p className="text-sm text-muted">Building the search index…</p>}
      {docs && q.trim().length >= 2 && results.length === 0 && <p className="text-sm text-muted">No matches for “{q}”.</p>}
      {groups.topic.length > 0 && (
        <Section icon={<Waypoints className="size-4" />} title="Topics">
          {groups.topic.map((r) => {
            const t = catalog.topicsById.get(r.topicId as string)!;
            const c = catalog.coursesById.get(t.courseId)!;
            return (
              <Link key={r.id} to={`/topic/${t.id}`} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-card-2">
                <span className="font-mono text-[11px]" style={{ color: c.color }}>
                  {c.shortTitle}
                </span>
                <span className="flex-1 text-sm text-ink">{t.title}</span>
                <TopicStateBadge state={states.get(t.id)?.state ?? 'planned'} />
              </Link>
            );
          })}
        </Section>
      )}
      {groups.lesson.length > 0 && (
        <Section icon={<BookOpen className="size-4" />} title="Lessons">
          {groups.lesson.map((r) => (
            <Link key={r.id} to={`/topic/${r.topicId as string}`} className="block rounded-xl px-3 py-2 text-sm text-ink hover:bg-card-2">
              {r.title as string}
            </Link>
          ))}
        </Section>
      )}
      {groups.problem.length > 0 && (
        <Section icon={<FileQuestionMark className="size-4" />} title="Problems">
          {groups.problem.map((r) => (
            <Link key={r.id} to={`/practice/${r.topicId as string}?problem=${encodeURIComponent((r.id as string).slice(8))}`} className="block rounded-xl px-3 py-2 hover:bg-card-2">
              <p className="text-[11px] text-faint">{r.title as string}</p>
              <p className="line-clamp-2 text-sm text-ink">
                <RichInline text={(r.snippet as string) ?? ''} />
              </p>
            </Link>
          ))}
        </Section>
      )}
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-faint">
        {icon} {title}
      </h2>
      <Card className="space-y-0.5 p-2">{children}</Card>
    </section>
  );
}
