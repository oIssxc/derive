# Derive

A personal math learning platform from Precalculus through Differential Equations, built for an engineering student heading into EE.

Every topic has a lesson (intuition, definitions, worked examples, a summary card), a practice set with tiered hints and a step-by-step walkthrough where each step says *why*, and self-ratings that drive mastery and FSRS spaced repetition. **Every problem, and every intermediate walkthrough step that states a result, is machine-checked with SymPy before it can ship.**

| | |
| --- | --- |
| Courses | Precalc · Calc 1 · Calc 2 · Calc 3 · Diff Eq (planned stubs: Linear Algebra, Complex Numbers & Phasors, Fourier & Signals, Probability & Statistics) |
| Coverage | See [`docs/SYLLABUS.md`](docs/SYLLABUS.md) (generated from the content) |
| Writing content | See [`docs/AUTHORING.md`](docs/AUTHORING.md) |

## Features

- **Walkthrough practice.** Statement → tiered hints (`H`) → "Walk me through it" one step per click (`Space`), each with KaTeX math and a plain-English why → full solution (`F`) or just the answer (`A`) → final answer and common mistakes. Rate yourself with `1`–`4`: Got it / Got it with hints / Needed the walkthrough / Missed it.
- **Learning engine.** Topic states locked → available → in progress → mastered → review due, from a cross-course prerequisite graph. "Skip ahead" is always available. Mastery thresholds are configurable. Repeated misses suggest the weakest prerequisite, even in another course.
- **Daily Review** with FSRS (ts-fsrs), interleaved across topics and courses, topic hidden until you reveal the solution. "Study alongside class" puts what your class is covering first.
- **Mixed reviews.** An exam-style review set per unit and a cumulative final review per course.
- **Print.** Any problem set as a worksheet with an answer key and full solutions; a formula sheet per course.
- **Visuals.** Riemann / trapezoid / Simpson explorer, improper-integral explorer, trig-substitution triangle, integration-by-parts picture, partial-fraction plots (more arrive with each course).
- **Motivation.** XP, a daily goal, a streak, a progress ring per course, and a zoomable skill tree of the whole prerequisite graph.
- **Search** across lessons and problems.
- **Offline PWA.** Installable; all content is precached. Progress lives in IndexedDB with JSON export/import.

## Setup

Requirements: Node 20+ and Python 3.10+.

```bash
npm install
python3 -m pip install -r requirements-dev.txt   # SymPy etc. for verify:math
npm run dev                                       # http://localhost:5173
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check and build the production bundle (with the service worker) into `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm run typecheck` | `tsc` in strict mode |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit and component tests |
| `npm run test:e2e` | Playwright end-to-end tests against the production build |
| `npm run test:verifier` | The math verifier's own test suite |
| `npm run validate:content` | Validate all content (schemas, ids, prerequisite graph, coverage rules, KaTeX, MDX) |
| `npm run verify:math` | Check every problem and walkthrough step with SymPy |
| `npm run syllabus` | Regenerate `docs/SYLLABUS.md` |
| `npm run skeleton` | Create any missing planned course / unit / topic files from `scripts/skeleton-data.ts` |
| `npm run check` | Everything above except e2e. Must pass before a phase is called done |

E2E tests use Playwright's Chromium. If it can't be downloaded (`npx playwright install chromium`), point at a local Chrome: `PW_CHROMIUM_PATH=/usr/bin/google-chrome npm run test:e2e`.

## How math verification works

`scripts/verify_math.py` reads every practice and review file. Each problem has a `verify` block that says how to check it, and the script fails the build if anything does not check out:

1. **The answer.** Antiderivatives are differentiated and compared with the integrand at random points. Definite and improper integrals are evaluated with high-precision quadrature (with a symbolic fallback). ODE solutions are substituted back into the equation and the initial conditions. Laplace transforms, eigenvalues, Taylor polynomials, intervals of convergence, numerical-integration rules and error bounds, partial fractions and comparison tests all have dedicated checkers ([full reference](docs/AUTHORING.md#verify-blocks-reference)).
2. **The walkthrough.** Steps that carry an `expr` (the state of the problem after that step) are checked too. For an integral, `d/dx` of the step must still equal the integrand, even while it contains unevaluated integrals like `x*exp(x) - Integral(exp(x), x)` or integrals in a substituted variable (`sub: {u: x**2 + 1}`). A dropped sign or constant halfway through is caught at that step.
3. **What you see.** The displayed LaTeX answer is parsed and compared with the verified answer, so a typo in the rendered math is caught even when the SymPy string is right.
4. **What can't be checked.** Problems that are genuinely not machine-checkable use `verify: {type: manual, reason: ...}`; the report lists them for human review.

`npm run test:verifier` proves the verifier works: for every check type it must accept correct work and reject a subtly wrong version.

## Architecture

```
content/courses/<course>/            course.yaml, units/NN-slug/{unit.yaml, review.yaml, lessons/*.mdx, practice/*.yaml}
src/content/                         zod schemas, catalog builder + validator, prerequisite graph, registry (import.meta.glob)
src/engine/                          pure learning logic: states/unlock, mastery, FSRS, XP/streak, remediation, review
src/storage/                         ProgressStore interface, Dexie (IndexedDB) and in-memory implementations, backups
src/components/, src/pages/          React UI (React Router, Tailwind v4, shadcn-style components)
src/widgets/                         lesson visuals (Mafs, react-three-fiber), lazy-loaded with error boundaries
scripts/                             validator, verifier, syllabus and skeleton generators
build/vite-plugin-content.ts         build-time metadata (`?meta`) and search text (`?search`) for content files
tests/unit, tests/e2e                Vitest and Playwright
```

- Courses are plug-ins: drop a folder into `content/courses/` and it is discovered at build time.
- Topic ids are global, so prerequisites cross courses (Calc 2 partial fractions → Precalc polynomial division).
- The engine is pure functions over a `ProgressSnapshot`, which keeps it fully unit-testable.
- Storage goes through the `ProgressStore` interface, so a sync backend (e.g. Supabase) is one new class.

## Deploying to Vercel

The repo deploys as a static site.

1. Import the repository in Vercel (framework preset: **Vite**).
2. Build command `npm run build`, output directory `dist` (the defaults).
3. Deploy. `vercel.json` already rewrites client-side routes to `index.html` and sets cache headers so the service worker updates promptly.

Or from the CLI: `npx vercel` (preview) and `npx vercel --prod`.

Progress is stored per browser. Use **Settings → Export backup** to move it between devices.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `H` | Next hint |
| `Space` | Next walkthrough step |
| `F` | Show full solution |
| `A` | Check answer |
| `1`–`4` | Rate: Got it / with hints / needed walkthrough / missed |
| `Enter` or `N` | Next problem |
