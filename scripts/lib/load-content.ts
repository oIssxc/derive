/**
 * Node-side content loader used by scripts and tests. Reads the same files the
 * Vite app discovers with import.meta.glob and feeds them to the shared,
 * pure `buildCatalog`.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { buildCatalog, type Catalog, type Issue, type RawContent } from '../../src/content/catalog';
import { lessonMetaFromSource, practiceMetaFromSource, classifyContentPath } from '../../src/content/parse';

export const PROJECT_ROOT = join(import.meta.dirname, '..', '..');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

export interface LoadedContent {
  raw: RawContent;
  /** project-relative path -> file text */
  sources: Map<string, string>;
  catalog: Catalog;
  issues: Issue[];
}

export function loadContent(root = PROJECT_ROOT): LoadedContent {
  const base = join(root, 'content', 'courses');
  const raw: RawContent = { courses: {}, units: {}, lessons: {}, practice: {}, reviews: {} };
  const sources = new Map<string, string>();
  const issues: Issue[] = [];
  for (const abs of walk(base).sort()) {
    const rel = relative(root, abs).replace(/\\/g, '/');
    const loc = classifyContentPath(rel);
    if (!loc) {
      if (!rel.endsWith('.DS_Store')) issues.push({ level: 'warning', file: rel, message: 'file is not part of the content format and is ignored' });
      continue;
    }
    const text = readFileSync(abs, 'utf8');
    sources.set(rel, text);
    try {
      switch (loc.kind) {
        case 'course':
          raw.courses[rel] = parseYaml(text);
          break;
        case 'unit':
          raw.units[rel] = parseYaml(text);
          break;
        case 'lesson':
          raw.lessons[rel] = lessonMetaFromSource(text);
          break;
        case 'practice':
          raw.practice[rel] = practiceMetaFromSource(text);
          break;
        case 'review':
          raw.reviews[rel] = practiceMetaFromSource(text);
          break;
      }
    } catch (e) {
      issues.push({ level: 'error', file: rel, message: `could not parse: ${(e as Error).message.split('\n')[0]}` });
    }
  }
  const built = buildCatalog(raw);
  return { raw, sources, catalog: built.catalog, issues: [...issues, ...built.issues] };
}
