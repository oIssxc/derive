import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent, PROJECT_ROOT } from './lib/load-content';
import { renderSyllabus } from './lib/syllabus';

const { catalog } = loadContent();
mkdirSync(join(PROJECT_ROOT, 'docs'), { recursive: true });
writeFileSync(join(PROJECT_ROOT, 'docs', 'SYLLABUS.md'), renderSyllabus(catalog));
console.log('docs/SYLLABUS.md written');
