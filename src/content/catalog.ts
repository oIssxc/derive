/**
 * Builds the in-memory content catalog (courses → units → topics + the
 * knowledge graph) from raw, already-parsed content files, and validates it.
 *
 * The inputs are plain maps keyed by file path so the exact same code runs in
 * the browser (fed by `import.meta.glob`) and in Node (fed by `fs`).
 */
import {
  courseSchema,
  formatZodError,
  topicFrontmatterSchema,
  unitSchema,
  type CourseFile,
  type Flag,
  type SummaryItem,
  type TopicStatus,
} from './schema';
import { classifyContentPath, type LessonMeta, type PracticeMeta } from './parse';
import { buildGraph, findBrokenRefs, findCycles, topoSort, type PrereqGraph } from './graph';

export interface RawContent {
  courses: Record<string, unknown>;
  units: Record<string, unknown>;
  lessons: Record<string, LessonMeta>;
  practice: Record<string, PracticeMeta>;
  reviews: Record<string, PracticeMeta>;
}

export interface Topic {
  id: string;
  slug: string;
  title: string;
  status: TopicStatus;
  prerequisites: string[];
  estMinutes: number;
  description?: string | undefined;
  flags: Flag[];
  summary: SummaryItem[];
  courseId: string;
  unitId: string;
  /** Position of the topic in the whole course (0-based), for ordering. */
  index: number;
  exampleCount: number;
  hasLesson: boolean;
  lessonPath: string;
  practicePath?: string | undefined;
  problemCount: number;
  byDifficulty: { 1: number; 2: number; 3: number };
  problemIds: string[];
}

export interface Unit {
  id: string;
  slug: string;
  folder: string;
  number: number;
  title: string;
  description: string;
  flags: Flag[];
  courseId: string;
  topicIds: string[];
  reviewPath?: string | undefined;
  reviewCount: number;
}

export interface Course {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  color: string;
  order: number;
  status: CourseFile['status'];
  unitIds: string[];
}

export interface Catalog {
  courses: Course[];
  coursesById: Map<string, Course>;
  unitsById: Map<string, Unit>;
  topicsById: Map<string, Topic>;
  /** All topics in a stable global order (course order, then unit, then topic). */
  topics: Topic[];
  graph: PrereqGraph;
  /** problem id -> topic id (practice files) */
  problemTopic: Map<string, string>;
}

export interface Issue {
  level: 'error' | 'warning';
  file: string;
  message: string;
}

export interface ReadyRequirements {
  minExamples: number;
  minProblems: number;
  minPerDifficulty: number;
}

export const READY_REQUIREMENTS: ReadyRequirements = { minExamples: 2, minProblems: 10, minPerDifficulty: 2 };

export function buildCatalog(raw: RawContent): { catalog: Catalog; issues: Issue[] } {
  const issues: Issue[] = [];
  const err = (file: string, message: string) => issues.push({ level: 'error', file, message });

  const coursesById = new Map<string, Course>();
  const unitsById = new Map<string, Unit>();
  const topicsById = new Map<string, Topic>();
  const unitFoldersByCourse = new Map<string, string[]>();

  // ---- courses
  for (const [path, data] of Object.entries(raw.courses)) {
    const loc = classifyContentPath(path);
    const parsed = courseSchema.safeParse(data);
    if (!parsed.success) {
      formatZodError(parsed.error).forEach((m) => err(path, m));
      continue;
    }
    const c = parsed.data;
    if (loc && loc.course !== c.id) err(path, `course id "${c.id}" must match its folder name "${loc.course}"`);
    if (coursesById.has(c.id)) err(path, `duplicate course id "${c.id}"`);
    if (c.status === 'planned' && c.units.length > 0)
      err(path, 'a planned course stub must not list units (set status: active when you add content)');
    coursesById.set(c.id, {
      id: c.id,
      title: c.title,
      shortTitle: c.shortTitle ?? c.title,
      description: c.description,
      color: c.color,
      order: c.order,
      status: c.status,
      unitIds: [],
    });
    unitFoldersByCourse.set(c.id, c.units);
  }

  // ---- units
  const unitByFolder = new Map<string, Unit>(); // key: course/folder
  for (const [path, data] of Object.entries(raw.units)) {
    const loc = classifyContentPath(path);
    if (!loc || loc.kind !== 'unit') {
      err(path, 'unit.yaml is not inside content/courses/<course>/units/<nn-slug>/');
      continue;
    }
    const parsed = unitSchema.safeParse(data);
    if (!parsed.success) {
      formatZodError(parsed.error).forEach((m) => err(path, m));
      continue;
    }
    const u = parsed.data;
    const expected = `${loc.course}.${loc.unitSlug}`;
    if (u.id !== expected) err(path, `unit id "${u.id}" must be "${expected}" (course id + folder slug)`);
    if (unitsById.has(u.id)) err(path, `duplicate unit id "${u.id}"`);
    if (!coursesById.has(loc.course)) err(path, `unit belongs to unknown course folder "${loc.course}"`);
    const unit: Unit = {
      id: u.id,
      slug: loc.unitSlug!,
      folder: loc.unitFolder!,
      number: Number(loc.unitFolder!.slice(0, 2)),
      title: u.title,
      description: u.description,
      flags: u.flags,
      courseId: loc.course,
      topicIds: u.topics.map((t) => `${loc.course}.${t}`),
      reviewCount: 0,
    };
    unitsById.set(u.id, unit);
    unitByFolder.set(`${loc.course}/${loc.unitFolder}`, unit);
  }

  // course.units must match folders exactly
  for (const [courseId, folders] of unitFoldersByCourse) {
    const course = coursesById.get(courseId)!;
    const onDisk = [...unitByFolder.entries()].filter(([k]) => k.startsWith(courseId + '/')).map(([k]) => k.split('/')[1]!);
    for (const f of folders) {
      const unit = unitByFolder.get(`${courseId}/${f}`);
      if (!unit) err(`content/courses/${courseId}/course.yaml`, `units lists "${f}" but units/${f}/unit.yaml does not exist`);
      else course.unitIds.push(unit.id);
    }
    for (const f of onDisk)
      if (!folders.includes(f)) err(`content/courses/${courseId}/course.yaml`, `unit folder "${f}" exists but is not listed in units[]`);
  }

  // ---- lessons / topics
  const lessonByTopic = new Map<string, string>();
  for (const [path, meta] of Object.entries(raw.lessons)) {
    const loc = classifyContentPath(path);
    if (!loc || loc.kind !== 'lesson') {
      err(path, 'lesson is not inside content/courses/<course>/units/<nn-slug>/lessons/');
      continue;
    }
    const parsed = topicFrontmatterSchema.safeParse(meta.frontmatter);
    if (!parsed.success) {
      formatZodError(parsed.error).forEach((m) => err(path, `frontmatter ${m}`));
      continue;
    }
    const fm = parsed.data;
    const expected = `${loc.course}.${loc.slug}`;
    if (fm.id !== expected) err(path, `topic id "${fm.id}" must be "${expected}" (course id + file name)`);
    if (topicsById.has(fm.id)) {
      err(path, `duplicate topic id "${fm.id}" (also in ${topicsById.get(fm.id)!.lessonPath})`);
      continue;
    }
    const unit = unitByFolder.get(`${loc.course}/${loc.unitFolder}`);
    if (!unit) err(path, `lesson is in unit folder "${loc.unitFolder}" which has no valid unit.yaml`);
    if (fm.prerequisites.includes(fm.id)) err(path, 'a topic cannot be its own prerequisite');
    const dupPrereq = fm.prerequisites.filter((p, i) => fm.prerequisites.indexOf(p) !== i);
    if (dupPrereq.length) err(path, `duplicate prerequisites: ${dupPrereq.join(', ')}`);
    lessonByTopic.set(fm.id, path);
    topicsById.set(fm.id, {
      id: fm.id,
      slug: loc.slug!,
      title: fm.title,
      status: fm.status,
      prerequisites: fm.prerequisites,
      estMinutes: fm.estMinutes,
      description: fm.description,
      flags: fm.flags,
      summary: fm.summary,
      courseId: loc.course,
      unitId: unit?.id ?? `${loc.course}.${loc.unitSlug}`,
      index: 0,
      exampleCount: meta.exampleCount,
      hasLesson: meta.hasBody,
      lessonPath: path,
      problemCount: 0,
      byDifficulty: { 1: 0, 2: 0, 3: 0 },
      problemIds: [],
    });
  }

  // unit.topics must match lesson files
  for (const unit of unitsById.values()) {
    const unitPath = `content/courses/${unit.courseId}/units/${unit.folder}/unit.yaml`;
    for (const tid of unit.topicIds) {
      const t = topicsById.get(tid);
      if (!t) err(unitPath, `topics lists "${tid.split('.').pop()}" but lessons/${tid.split('.').pop()}.mdx does not exist`);
      else if (t.unitId !== unit.id) err(unitPath, `topic "${tid}" is listed here but its lesson lives in ${t.unitId}`);
    }
    const dup = unit.topicIds.filter((t, i) => unit.topicIds.indexOf(t) !== i);
    if (dup.length) err(unitPath, `topics lists duplicates: ${dup.join(', ')}`);
  }
  for (const t of topicsById.values()) {
    const unit = unitsById.get(t.unitId);
    if (unit && !unit.topicIds.includes(t.id))
      err(t.lessonPath, `topic "${t.slug}" is not listed in its unit.yaml topics[]`);
  }

  // ---- practice files
  const problemTopic = new Map<string, string>();
  const problemFile = new Map<string, string>();
  const registerProblem = (pid: string, topicId: string, path: string) => {
    if (problemFile.has(pid)) err(path, `duplicate problem id "${pid}" (also in ${problemFile.get(pid)})`);
    problemFile.set(pid, path);
    problemTopic.set(pid, topicId);
  };
  for (const [path, meta] of Object.entries(raw.practice)) {
    const loc = classifyContentPath(path);
    if (!loc || loc.kind !== 'practice') {
      err(path, 'practice file is not inside content/courses/<course>/units/<nn-slug>/practice/');
      continue;
    }
    const expected = `${loc.course}.${loc.slug}`;
    if (meta.topic !== expected) err(path, `practice file must declare topic: ${expected}`);
    const topic = topicsById.get(expected);
    if (!topic) {
      err(path, `practice file has no matching lesson lessons/${loc.slug}.mdx`);
      continue;
    }
    if (topic.unitId !== `${loc.course}.${loc.unitSlug}`) err(path, 'practice file must sit in the same unit folder as its lesson');
    topic.practicePath = path;
    let lastDifficulty = 0;
    meta.problems.forEach((p, i) => {
      const pid = typeof p.id === 'string' ? p.id : '';
      const d = p.difficulty;
      if (!pid.startsWith(expected + '.')) err(path, `problem #${i + 1} id "${pid}" must start with "${expected}."`);
      if (d !== 1 && d !== 2 && d !== 3) err(path, `problem "${pid}" difficulty must be 1, 2 or 3`);
      else {
        topic.byDifficulty[d]++;
        if (d < lastDifficulty) err(path, `problem "${pid}" is out of order: practice sets run from easy (1) to hard (3)`);
        lastDifficulty = d;
      }
      topic.problemIds.push(pid);
      registerProblem(pid, expected, path);
    });
    topic.problemCount = meta.problems.length;
  }

  // ---- unit review sets
  for (const [path, meta] of Object.entries(raw.reviews)) {
    const loc = classifyContentPath(path);
    const unit = loc ? unitByFolder.get(`${loc.course}/${loc.unitFolder}`) : undefined;
    if (!loc || !unit) {
      err(path, 'review.yaml must sit next to a valid unit.yaml');
      continue;
    }
    if (meta.topic !== unit.id) err(path, `review file must declare unit: ${unit.id}`);
    unit.reviewPath = path;
    unit.reviewCount = meta.problems.length;
    meta.problems.forEach((p, i) => {
      const pid = typeof p.id === 'string' ? p.id : '';
      if (!pid.startsWith(unit.id + '.review.')) err(path, `review problem #${i + 1} id "${pid}" must start with "${unit.id}.review."`);
      const tid = typeof p.topic === 'string' ? p.topic : '';
      const t = topicsById.get(tid);
      if (!t) err(path, `review problem "${pid}" has unknown topic "${tid}"`);
      else if (t.courseId !== unit.courseId) err(path, `review problem "${pid}" topic must be in course ${unit.courseId}`);
      registerProblem(pid, tid, path);
    });
  }

  // ---- graph checks
  const graph = buildGraph(topicsById.values());
  for (const { from, missing } of findBrokenRefs(graph)) {
    err(topicsById.get(from)!.lessonPath, `prerequisite "${missing}" does not exist`);
  }
  for (const cyc of findCycles(graph)) {
    err(topicsById.get(cyc[0]!)?.lessonPath ?? 'content', `prerequisite cycle: ${cyc.join(' → ')}`);
  }

  // ---- ready requirements
  for (const t of topicsById.values()) {
    if (t.status !== 'ready') {
      if (t.practicePath) issues.push({ level: 'warning', file: t.practicePath, message: 'planned topic has a practice file (it will be hidden until status: ready)' });
      continue;
    }
    const where = t.lessonPath;
    if (!t.hasLesson) err(where, 'ready topic has no lesson body');
    if (t.exampleCount < READY_REQUIREMENTS.minExamples)
      err(where, `ready topic needs at least ${READY_REQUIREMENTS.minExamples} <WorkedExample> blocks (found ${t.exampleCount})`);
    if (t.summary.length === 0) err(where, 'ready topic needs a summary card (frontmatter `summary`)');
    if (!t.practicePath) err(where, `ready topic has no practice file practice/${t.slug}.yaml`);
    if (t.problemCount < READY_REQUIREMENTS.minProblems)
      err(t.practicePath ?? where, `ready topic needs at least ${READY_REQUIREMENTS.minProblems} practice problems (found ${t.problemCount})`);
    for (const d of [1, 2, 3] as const)
      if (t.byDifficulty[d] < READY_REQUIREMENTS.minPerDifficulty)
        err(t.practicePath ?? where, `ready topic needs at least ${READY_REQUIREMENTS.minPerDifficulty} difficulty-${d} problems (found ${t.byDifficulty[d]})`);
    const course = coursesById.get(t.courseId);
    if (course?.status === 'planned') err(where, 'a planned course cannot contain ready topics');
  }

  // ---- order
  const courses = [...coursesById.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const topics: Topic[] = [];
  for (const c of courses) {
    let i = 0;
    for (const uid of c.unitIds) {
      for (const tid of unitsById.get(uid)?.topicIds ?? []) {
        const t = topicsById.get(tid);
        if (t) {
          t.index = i++;
          topics.push(t);
        }
      }
    }
  }
  // topics not reachable via course/unit lists still need to exist in the list
  for (const t of topicsById.values()) if (!topics.includes(t)) topics.push(t);

  return {
    catalog: { courses, coursesById, unitsById, topicsById, topics, graph, problemTopic },
    issues,
  };
}

/** Topic ids in a learning order that respects prerequisites. */
export function learningOrder(catalog: Catalog): string[] {
  const pos = new Map(catalog.topics.map((t, i) => [t.id, i]));
  return topoSort(catalog.graph, (id) => pos.get(id) ?? 0);
}

export function unitsOf(catalog: Catalog, courseId: string): Unit[] {
  const c = catalog.coursesById.get(courseId);
  return (c?.unitIds ?? []).map((u) => catalog.unitsById.get(u)!).filter(Boolean);
}

export function topicsOfUnit(catalog: Catalog, unitId: string): Topic[] {
  return (catalog.unitsById.get(unitId)?.topicIds ?? []).map((t) => catalog.topicsById.get(t)!).filter(Boolean);
}

export function topicsOfCourse(catalog: Catalog, courseId: string): Topic[] {
  return catalog.topics.filter((t) => t.courseId === courseId);
}
