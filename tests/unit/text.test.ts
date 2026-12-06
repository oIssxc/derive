import { describe, expect, it } from 'vitest';
import { mathSnippets, paragraphs, plainText, tokenize } from '@/lib/richtext';
import { classifyContentPath, countWorkedExamples, findPlaceholders, lessonMetaFromSource, searchTextFromMdx, splitFrontmatter } from '@/content/parse';

describe('rich text', () => {
  it('splits text, inline math, display math and bold', () => {
    expect(tokenize('Let $x^2$ be **big**: $$\\int f$$')).toEqual([
      { type: 'text', value: 'Let ' },
      { type: 'math', value: 'x^2' },
      { type: 'text', value: ' be ' },
      { type: 'bold', value: 'big' },
      { type: 'text', value: ': ' },
      { type: 'display', value: '\\int f' },
    ]);
  });

  it('treats \\$ as a literal dollar sign', () => {
    expect(tokenize('costs \\$5 and $y$')).toEqual([
      { type: 'text', value: 'costs $5 and ' },
      { type: 'math', value: 'y' },
    ]);
  });

  it('leaves an unclosed $ as text', () => {
    expect(tokenize('a $ b')).toEqual([{ type: 'text', value: 'a $ b' }]);
  });

  it('finds math snippets and paragraphs', () => {
    expect(mathSnippets('$a$ and $$b$$')).toEqual([
      { tex: 'a', display: false },
      { tex: 'b', display: true },
    ]);
    expect(paragraphs('one\n\n two \n\n\nthree')).toEqual(['one', 'two', 'three']);
    expect(plainText('Find $x$')).toBe('Find  x');
  });
});

describe('content parsing', () => {
  const src = `---\nid: calc2.ibp\ntitle: IBP\n---\n\nIntro text.\n\n<WorkedExample title="A">x</WorkedExample>\n\n<WorkedExample title="B">y</WorkedExample>\n`;

  it('splits frontmatter and counts worked examples', () => {
    const { data, body } = splitFrontmatter(src);
    expect(data).toMatchObject({ id: 'calc2.ibp' });
    expect(countWorkedExamples(body)).toBe(2);
    expect(lessonMetaFromSource(src)).toMatchObject({ exampleCount: 2, hasBody: true });
  });

  it('extracts searchable text without JSX', () => {
    const text = searchTextFromMdx(splitFrontmatter(src).body);
    expect(text).toContain('Intro text');
    expect(text).not.toContain('<WorkedExample');
  });

  it('classifies content paths', () => {
    expect(classifyContentPath('content/courses/calc2/course.yaml')).toEqual({ kind: 'course', course: 'calc2' });
    expect(classifyContentPath('content/courses/calc2/units/01-integration-techniques/lessons/ibp.mdx')).toMatchObject({
      kind: 'lesson',
      unitSlug: 'integration-techniques',
      slug: 'ibp',
    });
    expect(classifyContentPath('content/courses/calc2/units/01-x/review.yaml')).toMatchObject({ kind: 'review' });
    expect(classifyContentPath('content/courses/calc2/notes.txt')).toBeNull();
  });

  it('detects placeholder text', () => {
    expect(findPlaceholders('All good here')).toEqual([]);
    expect(findPlaceholders('TODO: write this')).toEqual(['TODO']);
  });
});
