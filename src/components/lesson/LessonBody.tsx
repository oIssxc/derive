import type { ComponentType } from 'react';
import { MDXProvider } from '@mdx-js/react';
import { Callout, Definition, KeyIdea, Solution, Theorem, WorkedExample } from './blocks';
import { WIDGETS } from '@/widgets/registry';

/**
 * Every component a lesson can use without importing it. Adding a new lesson
 * widget = add it to src/widgets/registry.ts (see docs/AUTHORING.md).
 */
const components = { WorkedExample, Solution, Callout, Definition, Theorem, KeyIdea, ...WIDGETS };

export default function LessonBody({ Component }: { Component: ComponentType<{ components?: Record<string, unknown> }> }) {
  return (
    <MDXProvider components={components}>
      <div className="prose-lesson" data-testid="lesson-body">
        <Component components={components} />
      </div>
    </MDXProvider>
  );
}
