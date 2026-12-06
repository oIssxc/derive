/**
 * Generates the course/unit/lesson skeleton from scripts/skeleton-data.ts.
 *
 *   npm run skeleton            # create missing files only (safe to re-run)
 *   npm run skeleton -- --force-meta   # also rewrite course.yaml / unit.yaml
 *
 * Lesson files are never overwritten: once a topic has been written it is
 * owned by its author.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stringify } from 'yaml';
import { SKELETON, parseTopics } from './skeleton-data';

const root = join(import.meta.dirname, '..', 'content', 'courses');
const forceMeta = process.argv.includes('--force-meta');
let created = 0;
let kept = 0;

function write(path: string, text: string, overwrite: boolean) {
  if (existsSync(path) && !overwrite) {
    kept++;
    return;
  }
  writeFileSync(path, text);
  created++;
}

for (const course of SKELETON) {
  const cdir = join(root, course.id);
  mkdirSync(cdir, { recursive: true });
  const courseYaml = {
    id: course.id,
    title: course.title,
    shortTitle: course.shortTitle,
    description: course.description,
    color: course.color,
    order: course.order,
    status: course.status,
    units: course.units.map((u) => u.folder),
  };
  write(join(cdir, 'course.yaml'), stringify(courseYaml, { lineWidth: 0 }), forceMeta);

  for (const unit of course.units) {
    const udir = join(cdir, 'units', unit.folder);
    mkdirSync(join(udir, 'lessons'), { recursive: true });
    const topics = parseTopics(course.id, unit.topics);
    const unitYaml: Record<string, unknown> = {
      id: `${course.id}.${unit.folder.replace(/^\d{2}-/, '')}`,
      title: unit.title,
      description: unit.description,
    };
    if (unit.flags?.length) unitYaml.flags = unit.flags;
    unitYaml.topics = topics.map((t) => t.slug);
    write(join(udir, 'unit.yaml'), stringify(unitYaml, { lineWidth: 0 }), forceMeta);

    for (const t of topics) {
      const fm = stringify(
        {
          id: `${course.id}.${t.slug}`,
          title: t.title,
          status: 'planned',
          prerequisites: t.prerequisites,
          estMinutes: 25,
        },
        { lineWidth: 0, flowCollectionPadding: false },
      );
      write(join(udir, 'lessons', `${t.slug}.mdx`), `---\n${fm}---\n`, false);
    }
  }
}
console.log(`skeleton: ${created} file(s) written, ${kept} existing file(s) kept`);
