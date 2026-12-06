/**
 * A tiny two-course catalog for engine tests, built through the real
 * `buildCatalog` so the fixtures always obey the content rules.
 *
 *   alg (course 1):  alg.basics → alg.factoring
 *   calc (course 2): calc.limits (needs alg.factoring) → calc.derivs → calc.chain
 *                    calc.future (planned, needs calc.derivs)
 *                    calc.after-future (needs calc.future: a planned prereq must not block)
 */
import { buildCatalog, type Catalog, type RawContent } from '@/content/catalog';
import type { LessonMeta, PracticeMeta } from '@/content/parse';

type T = { slug: string; status?: 'ready' | 'planned'; prereqs?: string[]; problems?: [number, number, number] };

function lesson(course: string, t: T): LessonMeta {
  return {
    frontmatter: {
      id: `${course}.${t.slug}`,
      title: t.slug.replace(/-/g, ' '),
      status: t.status ?? 'ready',
      prerequisites: t.prereqs ?? [],
      estMinutes: 20,
      summary: [{ label: 'Key', tex: 'x' }],
    },
    exampleCount: t.status === 'planned' ? 0 : 2,
    hasBody: t.status !== 'planned',
    words: 500,
  };
}

function practice(course: string, t: T): PracticeMeta {
  const [e, m, h] = t.problems ?? [3, 4, 3];
  const problems: PracticeMeta['problems'] = [];
  let n = 1;
  for (const [d, count] of [[1, e], [2, m], [3, h]] as const)
    for (let i = 0; i < count; i++) problems.push({ id: `${course}.${t.slug}.p${String(n++).padStart(2, '0')}`, difficulty: d });
  return { topic: `${course}.${t.slug}`, problems };
}

export function makeRaw(): RawContent {
  const raw: RawContent = { courses: {}, units: {}, lessons: {}, practice: {}, reviews: {} };
  const courses: { id: string; order: number; color: string; topics: T[] }[] = [
    {
      id: 'alg',
      order: 1,
      color: '#7ED6FF',
      topics: [{ slug: 'basics' }, { slug: 'factoring', prereqs: ['alg.basics'] }],
    },
    {
      id: 'calc',
      order: 2,
      color: '#5FF4D0',
      topics: [
        { slug: 'limits', prereqs: ['alg.factoring'] },
        { slug: 'derivs', prereqs: ['calc.limits'] },
        { slug: 'chain', prereqs: ['calc.derivs'] },
        { slug: 'future', status: 'planned', prereqs: ['calc.derivs'] },
        { slug: 'after-future', prereqs: ['calc.future'] },
      ],
    },
  ];
  for (const c of courses) {
    const base = `content/courses/${c.id}`;
    raw.courses[`${base}/course.yaml`] = {
      id: c.id,
      title: c.id.toUpperCase(),
      description: `${c.id} course`,
      color: c.color,
      order: c.order,
      status: 'active',
      units: ['01-main'],
    };
    raw.units[`${base}/units/01-main/unit.yaml`] = {
      id: `${c.id}.main`,
      title: 'Main',
      description: 'The only unit',
      topics: c.topics.map((t) => t.slug),
    };
    for (const t of c.topics) {
      raw.lessons[`${base}/units/01-main/lessons/${t.slug}.mdx`] = lesson(c.id, t);
      if (t.status !== 'planned') raw.practice[`${base}/units/01-main/practice/${t.slug}.yaml`] = practice(c.id, t);
    }
  }
  return raw;
}

export function makeCatalog(): Catalog {
  const { catalog, issues } = buildCatalog(makeRaw());
  const errors = issues.filter((i) => i.level === 'error');
  if (errors.length) throw new Error(`fixture catalog is invalid:\n${errors.map((e) => `${e.file}: ${e.message}`).join('\n')}`);
  return catalog;
}
