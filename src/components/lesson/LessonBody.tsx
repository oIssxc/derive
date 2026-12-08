import type { ComponentType } from 'react';
import { MDXProvider } from '@mdx-js/react';
import { Callout, Definition, KeyIdea, Solution, Theorem, WorkedExample } from './blocks';
import { WIDGETS } from '@/widgets/registry';
import { Tex } from '@/components/math/Tex';

/** Lesson math: build/rehype-math-runtime.ts turns $...$ and $$...$$ into <TexMath tex=... display />. */
function TexMath({ tex, display }: { tex: string; display?: boolean }) {
  return <Tex tex={tex} display={Boolean(display)} />;
}

/**
 * Every component a lesson can use without importing it. Adding a new lesson
 * widget = add it to src/widgets/registry.ts (see docs/AUTHORING.md).
 */
const components = { WorkedExample, Solution, Callout, Definition, Theorem, KeyIdea, TexMath, ...WIDGETS };

export default function LessonBody({ Component }: { Component: ComponentType<{ components?: Record<string, unknown> }> }) {
  return (
    <MDXProvider components={components}>
      <div className="prose-lesson" data-testid="lesson-body">
        <Component components={components} />
      </div>
    </MDXProvider>
  );
}
