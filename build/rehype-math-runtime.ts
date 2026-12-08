/**
 * rehype plugin: turn remark-math's math nodes into `<TexMath tex="..." display />`
 * JSX elements that KaTeX renders in the browser (src/components/math/Tex.tsx),
 * instead of baking KaTeX's HTML into every lesson at build time.
 *
 * Why: pre-rendered KaTeX HTML is roughly 50 times the size of its TeX source. With
 * several hundred lessons the production build needed over 10 GB of memory (more than
 * the build machine has) and every lesson chunk was ~400 KB. Rendering at runtime keeps
 * lesson chunks small and the build within memory. KaTeX errors are still caught at
 * validate time: scripts/validate-content.ts compiles every lesson with rehype-katex.
 */
import type { Element, ElementContent, Root } from 'hast';
import { toText } from 'hast-util-to-text';
import { SKIP, visitParents } from 'unist-util-visit-parents';

export const MATH_COMPONENT = 'TexMath';

function mathElement(tex: string, display: boolean): ElementContent {
  const attributes = [{ type: 'mdxJsxAttribute', name: 'tex', value: tex }];
  if (display) attributes.push({ type: 'mdxJsxAttribute', name: 'display', value: null as unknown as string });
  return {
    type: display ? 'mdxJsxFlowElement' : 'mdxJsxTextElement',
    name: MATH_COMPONENT,
    attributes,
    children: [],
  } as unknown as ElementContent;
}

export default function rehypeMathRuntime() {
  return function (tree: Root) {
    visitParents(tree, 'element', (element: Element, parents) => {
      const classes = Array.isArray(element.properties.className) ? element.properties.className : [];
      const languageMath = classes.includes('language-math');
      const mathDisplay = classes.includes('math-display');
      const mathInline = classes.includes('math-inline');
      if (!languageMath && !mathDisplay && !mathInline) return;

      let parent = parents[parents.length - 1];
      let scope: Element = element;
      let display = mathDisplay;
      if (element.tagName === 'code' && languageMath && parent && parent.type === 'element' && parent.tagName === 'pre') {
        scope = parent;
        parent = parents[parents.length - 2];
        display = true;
      }
      if (!parent || !('children' in parent)) return;
      const tex = toText(scope, { whitespace: 'pre' });
      const index = (parent.children as ElementContent[]).indexOf(scope);
      (parent.children as ElementContent[]).splice(index, 1, mathElement(tex, display));
      return SKIP;
    });
  };
}
