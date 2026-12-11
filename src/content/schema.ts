/**
 * Zod schemas for every authored content file.
 *
 * These are the single source of truth for the content format. They are used
 * by the app at runtime, by `npm run validate:content`, and by the tests.
 * See docs/AUTHORING.md for a human-friendly description of every field.
 */
import { z } from 'zod';

/** Lower-case slug segment: `integration-techniques`, `ibp`, `calc2`. */
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lower-case slug like "partial-fractions"');

/** Global id: dot-separated slugs, e.g. `calc2.ibp` or `calc2.integration-techniques`. */
export const idSchema = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/,
    'must be a dotted id like "calc2.ibp"',
  );

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'must be a #RRGGBB color');

export const courseStatusSchema = z.enum(['active', 'planned']);
export const topicStatusSchema = z.enum(['planned', 'ready']);

/** Flags render as badges, e.g. "Important for EE". */
export const flagSchema = z.enum(['important-ee', 'often-included']);

export const courseSchema = z
  .object({
    id: slugSchema,
    title: z.string().min(1),
    shortTitle: z.string().min(1).optional(),
    description: z.string().min(1),
    color: hexColorSchema,
    order: z.number().int(),
    status: courseStatusSchema,
    units: z.array(z.string().regex(/^\d{2}-[a-z0-9-]+$/, 'unit folders look like "01-limits"')).default([]),
  })
  .strict();

export const unitSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    description: z.string().min(1),
    flags: z.array(flagSchema).default([]),
    topics: z.array(slugSchema).min(1),
  })
  .strict();

export const summaryItemSchema = z
  .object({
    label: z.string().min(1),
    tex: z.string().min(1),
  })
  .strict();

export const topicFrontmatterSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1),
    status: topicStatusSchema,
    prerequisites: z.array(idSchema).default([]),
    estMinutes: z.number().int().positive().default(25),
    description: z.string().optional(),
    flags: z.array(flagSchema).default([]),
    /** Key formulas shown in the lesson's summary card and on the course formula sheet. */
    summary: z.array(summaryItemSchema).default([]),
  })
  .strict();

/* ------------------------------------------------------------------ verify */

/**
 * Verification blocks are interpreted by scripts/verify_math.py (SymPy).
 * The TypeScript side only checks that the `type` is known and that the
 * block is an object; the Python verifier checks every field in depth.
 */
export const verifyTypes = [
  'quantity',
  'antiderivative',
  'definite',
  'improper',
  'comparison',
  'epsilon-delta',
  'root',
  'tangent',
  'implicit',
  'equal',
  'value',
  'derivative',
  'limit',
  'series-sum',
  'series-converges',
  'ode',
  'euler',
  'laplace',
  'inverse-laplace',
  'eigen',
  'partial-fractions',
  'taylor',
  'interval',
  'numeric',
  'error-bound',
  'solve',
  'inequality',
  'ode-implicit',
  'ode-system',
  'pde',
  'fourier',
  'ode-series',
  'matrix-exp',
  'matrix',
  'classify',
  'equilibria',
  'stability',
  'lyapunov',
  'convolution',
  'fourier-transform',
  'fourier-coeffs',
  'z-transform',
  'dtft',
  'dft',
  'dt-convolution',
  'system-props',
  'multi',
  'manual',
] as const;

export type VerifyType = (typeof verifyTypes)[number];

export const verifySchema: z.ZodType<VerifyBlock> = z.lazy(() =>
  z
    .object({
      type: z.enum(verifyTypes),
      reason: z.string().optional(),
      parts: z.array(verifySchema).optional(),
    })
    .loose()
    .superRefine((v, ctx) => {
      if (v.type === 'manual' && (!v.reason || v.reason.trim().length < 15)) {
        ctx.addIssue({ code: 'custom', message: 'verify: manual needs a `reason` justifying why it cannot be machine-checked' });
      }
      if (v.type === 'multi' && (!v.parts || v.parts.length === 0)) {
        ctx.addIssue({ code: 'custom', message: 'verify: multi needs a non-empty `parts` list' });
      }
    }),
);

export interface VerifyBlock {
  type: VerifyType;
  reason?: string | undefined;
  parts?: VerifyBlock[] | undefined;
  [key: string]: unknown;
}

export const stepSchema = z
  .object({
    /** Display math (KaTeX, display mode, no $ delimiters). */
    math: z.string().optional(),
    /** Plain-English explanation; may contain inline $math$. */
    why: z.string().min(1),
    /** SymPy expression for the state of the problem after this step (chain check). */
    expr: z.string().optional(),
    /** Substitutions used to express `expr` back in terms of the original variable. */
    sub: z.record(z.string(), z.string()).optional(),
    /** For multi-part problems: which part (0-based) `expr` belongs to. */
    part: z.number().int().nonnegative().optional(),
    /** A standalone verification block for this step. */
    check: verifySchema.optional(),
  })
  .strict()
  .refine((s) => s.math !== undefined || s.why.length > 0, 'a step needs math or why');

export const problemSchema = z
  .object({
    id: idSchema,
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    /** Only used in unit review sets: which topic this problem exercises. */
    topic: idSchema.optional(),
    statement: z.string().min(1),
    hints: z.array(z.string().min(1)).min(2, 'give at least two tiered hints (strategy, then first move)'),
    steps: z.array(stepSchema).min(2, 'a walkthrough needs at least two steps'),
    answer: z.string().min(1),
    commonMistakes: z.array(z.string().min(1)).min(1),
    verify: verifySchema,
  })
  .strict();

export const practiceFileSchema = z
  .object({
    topic: idSchema,
    problems: z.array(problemSchema).min(1),
  })
  .strict();

export const reviewFileSchema = z
  .object({
    unit: idSchema,
    title: z.string().default('Mixed review'),
    problems: z.array(problemSchema.extend({ topic: idSchema })).min(1),
  })
  .strict();

export type CourseFile = z.infer<typeof courseSchema>;
export type UnitFile = z.infer<typeof unitSchema>;
export type TopicFrontmatter = z.infer<typeof topicFrontmatterSchema>;
export type SummaryItem = z.infer<typeof summaryItemSchema>;
export type Step = z.infer<typeof stepSchema>;
export type Problem = z.infer<typeof problemSchema>;
export type PracticeFile = z.infer<typeof practiceFileSchema>;
export type ReviewFile = z.infer<typeof reviewFileSchema>;
export type Difficulty = Problem['difficulty'];
export type TopicStatus = z.infer<typeof topicStatusSchema>;
export type Flag = z.infer<typeof flagSchema>;

export const FLAG_LABELS: Record<Flag, string> = {
  'important-ee': 'Important for EE',
  'often-included': 'Often included · important for EE',
};

/** Format a zod error as short human-readable lines. */
export function formatZodError(err: z.ZodError): string[] {
  return err.issues.map((i) => `${i.path.length ? i.path.join('.') + ': ' : ''}${i.message}`);
}
