# Authoring guide

Everything a learner sees comes from files in `content/courses/`. The app discovers them automatically at build time (`import.meta.glob`), so **adding a course, unit, lesson or problem set never requires touching application code**.

After any content change run:

```bash
npm run syllabus          # regenerate docs/SYLLABUS.md (validate fails if it is stale)
npm run validate:content  # structure, schemas, KaTeX, MDX compile, graph, coverage rules
npm run verify:math       # SymPy checks every problem and every walkthrough step
```

- [Folder layout](#folder-layout)
- [Add a course](#add-a-course)
- [Add a unit](#add-a-unit)
- [Write a lesson](#write-a-lesson)
- [Write a practice set](#write-a-practice-set)
- [Unit review sets](#unit-review-sets)
- [Verify blocks reference](#verify-blocks-reference)
- [Lesson widgets](#lesson-widgets)
- [Rules the validator enforces](#rules-the-validator-enforces)
- [Gotchas](#gotchas)

---

## Folder layout

```
content/courses/
  calc2/
    course.yaml
    units/
      01-integration-techniques/
        unit.yaml
        review.yaml                 # optional: mixed exam-style review for the unit
        lessons/
          ibp.mdx                   # one lesson per topic; the file name is the topic slug
        practice/
          ibp.yaml                  # practice set for the topic of the same name
```

Ids are derived from folders and file names, and the validator checks they match:

| Thing | Id | Example |
| --- | --- | --- |
| Course | folder name | `calc2` |
| Unit | `<course>.<folder without the NN- prefix>` | `calc2.integration-techniques` |
| Topic | `<course>.<lesson file name>` | `calc2.ibp` |
| Problem | `<topic id>.pNN` | `calc2.ibp.p07` |
| Review problem | `<unit id>.review.rNN` | `calc2.integration-techniques.review.r03` |

Topic ids are **global**, so prerequisites can point into any course: `calc2.partial-fractions` lists `precalc.polynomial-division`.

## Add a course

`content/courses/linalg/course.yaml`:

```yaml
id: linalg
title: Linear Algebra
shortTitle: Lin Alg              # optional; used in tight spaces
description: Vector spaces, linear maps, eigen-decomposition and the SVD.
color: "#9CF7A8"                 # the course accent (rings, highlights)
order: 6                         # position in course lists
status: planned                  # planned = stub with no units; active = has units
units: []                        # folder names, in order, once active
```

A `planned` course must have `units: []`. To start writing it, set `status: active` and list unit folders:

```yaml
status: active
units:
  - 01-vectors
  - 02-matrices
```

To scaffold many planned topics at once, add them to `scripts/skeleton-data.ts` and run `npm run skeleton` (it only creates missing files; `--force-meta` also rewrites course and unit YAML).

## Add a unit

`content/courses/calc2/units/02-applications-of-integration/unit.yaml`:

```yaml
id: calc2.applications-of-integration
title: Applications of integration
description: Areas, volumes, work, arc length and more.
flags: [important-ee]            # optional: important-ee | often-included
topics:                          # lesson file names (slugs), in teaching order
  - area-between-curves
  - volumes-slicing
  - disk-washer
```

Every slug in `topics` needs `lessons/<slug>.mdx`, and every lesson must be listed here.

## Write a lesson

A lesson is MDX: Markdown + `$...$` / `$$...$$` math (KaTeX) + a few components. The frontmatter is the topic's metadata.

### A planned topic (skeleton)

```mdx
---
id: calc2.arc-length
title: Arc length
status: planned
prerequisites:
  - calc2.trig-substitution
  - calc1.chain-rule
estMinutes: 25
---
```

Planned topics only need `id`, `title` and `prerequisites`. They show as "Coming soon" and never block anything on their own (their own prerequisites still count).

### A ready topic

```mdx
---
id: calc2.ibp
title: Integration by parts
status: ready
prerequisites:
  - calc2.u-sub-review
  - calc1.product-rule
estMinutes: 45
description: Undo the product rule to integrate products of different kinds of functions.
flags: [important-ee]
summary:                                   # the summary card + formula sheet entries
  - label: Integration by parts
    tex: '\int u\,dv = uv - \int v\,du'
  - label: Choosing u (LIATE)
    tex: '\text{Log} \to \text{Inverse trig} \to \text{Algebraic} \to \text{Trig} \to \text{Exponential}'
---

## The idea

Intuition first, in plain English, then the precise statement.

<IbpPicture />

<KeyIdea>One sentence the learner should remember a month from now.</KeyIdea>

<Definition term="Proper rational function">
A rational function whose numerator has lower degree than its denominator.
</Definition>

<Theorem name="Integration by parts">
If $u$ and $v$ are differentiable, then $\int u\,dv = uv - \int v\,du$.
</Theorem>

## Worked examples

<WorkedExample title="A polynomial times an exponential">
Evaluate $\displaystyle\int x e^x\,dx$.

<Solution>
Let $u = x$ and $dv = e^x\,dx$ ...

$$
\int x e^x\,dx = x e^x - e^x + C.
$$
</Solution>
</WorkedExample>

<WorkedExample title="Second example">
...
</WorkedExample>

<Callout kind="ee" title="Why EE cares">
Laplace transforms of $t\,e^{-at}$ come straight from this.
</Callout>

<Callout kind="warning">
- Common mistake one.
- Common mistake two.
</Callout>
```

Available blocks (no import needed):

| Component | Props | Use |
| --- | --- | --- |
| `<WorkedExample title>` | `title` | A worked example. Needs a `<Solution>` inside. **At least 2 per ready lesson.** |
| `<Solution>` | none | Collapsed on screen (click to reveal), expanded when printed. |
| `<Callout kind title?>` | `kind`: `intuition`, `tip`, `warning`, `ee`, `note` | Side notes. Use `ee` for engineering connections. |
| `<Definition term>` | `term` | A formal definition. |
| `<Theorem name>` | `name` | A theorem or rule. |
| `<KeyIdea>` | none | The one-sentence takeaway. |
| Widgets | see below | Interactive visuals. |

## Write a practice set

`practice/<slug>.yaml`, one per ready topic. **At least 10 problems: about 3 easy, 4 medium, 3 hard, ordered easy → hard.** Pitch them at Stewart / OpenStax / Boyce–DiPrima exercise level.

```yaml
topic: calc2.ibp
problems:
  - id: calc2.ibp.p01
    difficulty: 1                      # 1 easy, 2 medium, 3 hard
    statement: 'Evaluate $\displaystyle\int x e^{x}\,dx$.'
    hints:                             # tiered: nudge → specific → nearly there (at least 2)
      - >-
        A product of a polynomial and an exponential: integration by parts.
      - >-
        Let $u = x$ and $dv = e^x\,dx$.
    steps:                             # the walkthrough: one step per click (at least 2)
      - math: 'u = x,\ dv = e^x\,dx \;\Rightarrow\; du = dx,\ v = e^x'
        why: Differentiating $x$ makes it simpler; $e^x$ is easy to integrate.
      - math: '\int x e^x\,dx = x e^x - \int e^x\,dx'
        why: Apply $\int u\,dv = uv - \int v\,du$.
        expr: 'x*exp(x) - Integral(exp(x), x)'   # machine-checked intermediate state
      - math: '= (x - 1)e^x + C'
        why: Integrate the remaining exponential and factor.
        expr: '(x - 1)*exp(x)'
    answer: '$(x - 1)e^{x} + C$'      # shown as the final answer; also LaTeX cross-checked
    commonMistakes:                    # at least 1
      - >-
        Choosing $u = e^x$, which makes the new integral harder.
    verify:                            # REQUIRED: how verify:math checks this problem
      type: antiderivative
      var: x
      integrand: 'x*exp(x)'
      answer: '(x - 1)*exp(x)'
```

Rich text (`statement`, `hints`, `why`, `answer`, `commonMistakes`) supports `$inline$`, `$$display$$`, `**bold**`, a blank line for a new paragraph, and `\$` for a literal dollar sign. `math` is raw TeX shown in display mode.

### Walkthrough step checks

Any step may carry `expr`: the state of the problem after that step, written in SymPy syntax. `verify:math` checks it against the problem's `verify` block:

- **antiderivative**: `d/dx(expr)` must equal the integrand. Unevaluated integrals are allowed (`x*exp(x) - Integral(exp(x), x)`), and so are integrals in a substituted variable if you say what it is:
  ```yaml
  expr: 'Integral(exp(u)/2, u)'
  sub: { u: 'x**2' }               # also works for trig substitution: { theta: 'asin(x/3)' }
  ```
- **definite / improper / value / numeric**: `expr` must evaluate to the stated value. `Limit(...)` is allowed: `expr: 'Limit(1 - 1/t, t, oo)'`.
- **multi**: use `part: <index>` on a step to check it against one part.

A step may also carry a standalone `check:` block of **any** verify type, for facts that are not "the state of the answer" (a partial fraction decomposition inside an integral problem, an antiderivative inside an improper integral, ...):

```yaml
      - math: 'x = 1:\ A = 2,\qquad x = -2:\ B = 3'
        why: Cover-up method.
        check:
          type: partial-fractions
          var: x
          expr: '(5*x + 1)/((x - 1)*(x + 2))'
          answer: '2/(x - 1) + 3/(x + 2)'
```

## Unit review sets

`units/<NN-slug>/review.yaml`: a mixed, exam-style set across the unit. Problems use the same format plus a `topic` (which drives mastery and FSRS for that problem). The course's cumulative final review is assembled automatically from all unit reviews plus the hardest practice problems.

```yaml
unit: calc2.integration-techniques
title: Integration techniques · mixed exam review
problems:
  - id: calc2.integration-techniques.review.r01
    topic: calc2.ibp
    difficulty: 1
    statement: 'Evaluate $\displaystyle\int x^2\ln x\,dx$.'
    hints: [...]
    steps: [...]
    answer: '...'
    commonMistakes: [...]
    verify: {...}
```

## Verify blocks reference

Expressions use SymPy syntax: `x**2`, `exp(x)`, `log(x)` (natural log), `sqrt(x)`, `asin`, `atan`, `pi`, `E`, `oo`, `Abs(x)`, `Rational(2, 3)`.

| `type` | Required fields | Optional | What is checked |
| --- | --- | --- | --- |
| `antiderivative` | `var`, `integrand`, `answer` | `domain: [lo, hi]` | `d/dx(answer) = integrand` at random points (default domain `[0.15, 0.95]`; widen it when the answer is valid elsewhere) |
| `definite` | `var`, `integrand`, `lower`, `upper`, `value` | `tol` | High-precision quadrature (with a symbolic fallback) equals `value` |
| `improper` | `var`, `integrand`, `lower`, `upper`, and `value` **or** `diverges: true` | `tol` | Infinite limits allowed (`oo`, `-oo`); divergence is checked symbolically |
| `comparison` | `var`, `f`, `g`, `lower`, `upper`, `test` (`direct`/`limit`), `conclusion` (`converges`/`diverges`) | `at`, `L` | Direct: `0 ≤ f ≤ g` (or `f ≥ g ≥ 0`) sampled across the interval, and `∫g` behaves as claimed. Limit: `lim f/g = L` is finite and positive |
| `equal` | `lhs`, `rhs` | `vars`, `domain`, `modConstant: true` | Equal (or equal up to a constant) at random points |
| `value` | `expr`, `value` | `tol` | Numeric equality |
| `derivative` | `var`, `f`, `answer` | `domain`, `order`, `at` | `d/dx f = answer`; with `at`, `answer` is the number f^(order)(at) |
| `limit` | `var`, `expr`, `to`, and `value` **or** `dne: true` | `dir: '+'/'-'`, `tol`; with `dne`: `left`, `right` | SymPy limit. `dne: true` passes only if the one-sided limits differ or the function oscillates (SymPy `AccumBounds`); `left`/`right` pin the one-sided values |
| `epsilon-delta` | `var`, `f`, `a`, `L`, `delta` | `eps` | Checks a δ that works: `L` must be the limit, and for every ε tested (`eps` if given, else 1, 0.1, 0.01, 0.001) the sampled values of `|f − L|` on `0 < |x − a| < δ(ε)` stay below ε. Write δ in terms of `eps`, e.g. `Min(1, eps/7)` |
| `root` | `var`, `f`, `a`, `b` | `target`, `value`, `tol` | IVT check: `f − target` is real, finite and has no jumps on `[a, b]` (sampled) and changes sign. With `value`, the root in `[a, b]` (bisection) must match within `tol` (default 5e-5) |
| `tangent` | `var`, `f`, `at`, `line` | `normal: true` | `line` (the right side of y = …) must equal f(a) + f'(a)(x − a), or the normal line. Numeric step values may be the slope or f(a) |
| `implicit` | `answer` and `F` (or `lhs`, `rhs`) | `var` (x), `dep` (y), `xs`, `at: [x0, y0]`, `slope` | dy/dx = −F_x/F_y. Answers simplified using the curve's own equation are accepted: they are compared at real points on the curve (found at the `xs`) |
| `series-sum` | `term`, `index`, `start`, `value` | `tol` | Sum of the series |
| `series-converges` | `term`, `index`, `start`, `converges` | | SymPy convergence test |
| `interval` | `term`, `index`, `var`, `center`, `radius` | `left`, `right`, `start` | Radius by the ratio test, plus endpoint behaviour |
| `taylor` | `var`, `f`, `x0`, `order`, `polynomial` | `domain` | Exact Taylor polynomial |
| `ode` | `var`, `func`, `ode`, `solution` | `ics: {"y(0)": 1, "y'(0)": 0}`, `domain` | Residual is 0 after substitution; initial conditions hold. Write `ode: "y'' + 4*y = 0"`; any function name works (`func: T`, `ode: "T' = -k*(T - 20)"`) |
| `euler` | `var`, `rhs` (in `var` and `func`), `x0`, `y0`, `h`, `n`, `value` | `func` (default `y`), `tol` | Runs `n` exact Euler steps of size `h` for `y' = rhs` and compares the last value |
| `laplace` | `t`, `s`, `f`, `F` | `domain` (s values) | Transform matches (symbolic, numeric fallback) |
| `inverse-laplace` | `t`, `s`, `F`, `f` | `domain`, `tdomain` | Forward transform of `f` matches `F` |
| `eigen` | `matrix`, `eigenvalues` | `eigenvectors: [{value, vector}]` | Eigenvalues with multiplicity; each vector satisfies `Av = λv` |
| `partial-fractions` | `var`, `expr`, `answer` | `domain` | Equal, and every term is a proper fraction |
| `numeric` | `method` (`left`/`right`/`midpoint`/`trapezoid`/`simpson`), `var`, `f`, `a`, `b`, `n`, `value` | `tol` (default `5e-5`) | Recomputes the rule |
| `error-bound` | `method`, `var`, `f`, `a`, `b`, `K`, and either `n` + `bound` or `tol` + `n_required` | `boundTol` | `K` really bounds `|f''|` or `|f⁽⁴⁾|`; the bound or the smallest `n` is right |
| `solve` | `var`, `equation` (`'lhs = rhs'`, or `lhs` + `rhs`), `solutions` (list, `[]` for none) | `extraneous`, `domain: complex`, `interval` (a real set such as `'Interval.Ropen(0, 2*pi)'`, for trig equations) | The solution set over the reals (or complex numbers) is exactly `solutions`; each `extraneous` value fails the equation. A step `expr` must be one of the solutions |
| `inequality` | `var`, `lhs`, `rel` (`<`, `<=`, `>`, `>=`), `rhs`, `answer` (a SymPy set: `Interval.open(a, b)`, `Interval.Ropen`, `Union(...)`, `EmptySet`) | | The real solution set equals `answer`, endpoints included or excluded correctly. Steps use `check:` |
| `quantity` | `expr`, `answer` (with unit), `given` (with units) | `tol` (relative, default `0.006`), `absTol` | Physics with units: the givens are converted to SI, `expr` is evaluated, its **dimension** must match the answer's unit and its value must match within `tol`. See [Physics problems](#physics-problems-units) |
| `multi` | `parts: [ ...blocks ]` | | Every part passes |
| `ode-implicit` | `var`, `F`, and `rhs` (y′ = rhs) **or** `M`, `N` (M dx + N dy = 0) | `func` (y), `domain`, `at: [x0, y0]` + `C` | F(x, y) = C is an implicit solution: F_x·N − F_y·M ≡ 0; with `at`/`C`, the constant matches |
| `ode-system` | `var`, `funcs: [x, y]`, `odes: ["x' = x + y", ...]`, `solution: {x: ..., y: ...}` | `ics: {"x(0)": 1}`, `domain` | Every equation's residual is 0; initial conditions hold |
| `pde` | `vars: [x, t]`, `func`, `pde: "u_t = 2*u_xx"`, `solution` | `conditions: ["u(0, t) = 0", "u_x(L, t) = 0", "u(x, 0) = sin(x)"]`, `domain` | Residual is 0 (u_x, u_xx, u_t, u_tt, u_xy … are partials); each boundary/initial condition holds |
| `fourier` | `var`, `f`, `L`, and some of `a0`, `an`, `bn` (in `n`) | `kind: full/sine/cosine`, `start`, `tol` | Boyce–DiPrima convention f ~ a0/2 + Σ aₙcos(nπx/L) + bₙsin(nπx/L); coefficients for n = 1…8 recomputed by quadrature (jumps handled) |
| `ode-series` | `var`, `func`, `ode`, `x0`, `order`, `polynomial`, and `ics` **or** `free: [a0, a1]` | | The polynomial is the degree-`order` Taylor polynomial of the series solution about x0 |
| `matrix-exp` | `var`, `matrix`, `answer` (rows) | `fundamental: true` | Φ′ = AΦ and Φ(0) = I (or det Φ(0) ≠ 0 for a fundamental matrix) |
| `matrix` | `op` plus that op's fields: `equal` (`expr`, `mats`, `answer`), `rref`, `echelon`, `inverse`, `solve` (`A`, `b`, `params`), `basis` (`space`: null/col/row/left-null/eigen/span/complement), `independent`, `in-span`, `coords`, `change-of-basis`, `diagonalize`, `projection`, `projection-matrix`, `least-squares`, `orthogonal-basis`, `qr`, `lu`, `svd`, `characteristic`, `map-matrix`, `steady-state`, `quadratic-form`, `definiteness` | `tol`, `answer: none` (singular / inconsistent / not diagonalizable) | Exact SymPy checks of the defining property (AX = I, every parameter value solves Ax = b and the parameter count equals the nullity, bases are independent, inside the space and of the right size, AP = PD...). Matrices are lists of rows; a flat list is a column vector. Full field list in `scripts/linalg_verify.py`. Walkthrough steps use `check:` blocks |
| `classify` | `matrix` (2×2), `kind` | | saddle, stable/unstable node, spiral, star, degenerate node, or center, from trace/determinant |
| `equilibria` | `vars`, `rhs` (list), `points` | | Exactly the real equilibria |
| `stability` | `var`, `f`, `equilibria: [{value, kind}]` | `all: false` | y′ = f(y): each equilibrium is stable/unstable/semistable by the sign of f on each side; the list is complete |
| `lyapunov` | `vars`, `rhs`, `V`, `claim` (`stable` / `asymptotically stable`) | `vdot`, `r` | V(0) = 0, V > 0 and V̇ < 0 (or ≤ 0) sampled near the origin; `vdot` matches ∇V·f |
| `convolution` | `var`, `f`, `g`, `answer` | `lower` (0), `at`, `tol` | ∫ f(τ)g(t − τ) dτ from `lower` to t, checked numerically |
| `fourier-transform` | `t`, `w`, `x`, `X` | `lower`, `upper` (default ±∞), `at`, `inverse: true`, `tol` | X(ω) = ∫ x(t)e^{−jωt} dt (write j as `I`), by quadrature at sample ω; with `inverse`, x(t) = (1/2π)∫ X(ω)e^{jωt} dω at sample t |
| `fourier-coeffs` | `t`, `x`, `T`, and `c0` and/or `cn` (in `n`) | `start` (−T/2), `tol` | c_n = (1/T)∫ x(t)e^{−jnω₀t} dt over one period, n = ±1…±6 |
| `z-transform` | `n`, `z`, `x`, `X` | `start` (0), `stop`, `at` (z in the ROC) | Σ x[n]z^{−n} equals X at sample z |
| `dtft` | `n`, `w`, `x`, `X` | `start`, `stop`, `at` | Σ x[n]e^{−jωn} equals X at sample ω |
| `dft` | `x`, `X` (lists) | `tol` | N-point DFT, entry by entry |
| `dt-convolution` | `x`, `h`, and `y` (lists from index 0) **or** `n` + `answer` (causal expressions) | `upto` | Discrete convolution, exactly for lists, at n = 0…`upto` for expressions |
| `system-props` | `var`, `system` (e.g. `"x(t - 2) + t*x(t)"`) and any of `linear`, `time-invariant`, `causal`, `memoryless` | `discrete: true` | Each stated property is tested with random input signals |
| `manual` | `reason` (15+ characters) | | Not machine-checkable (proofs, sketches, explanations). Listed in the report for human review |

The displayed `answer` is also parsed from LaTeX and compared with the verified answer when possible, so a typo in what the learner *sees* is caught too. Answers the parser can't read (prose, multiple parts) are reported as "not cross-checked", which is not a failure.

`npm run test:verifier` runs the verifier's own test suite: every type must accept correct work and reject a subtly wrong version.

## Physics problems (units)

Numeric physics problems use `type: quantity` (implemented in `scripts/physics_units.py`):

```yaml
    verify:
      type: quantity
      given: {m: '1200 kg', v: '25 m/s', mu: 0.7, g: '9.8 m/s^2'}
      expr: 'v**2/(2*mu*g)'
      answer: '45.6 m'
```

- **Units** are SI symbols with prefixes `G M k c m u n p f`, combined with `*`, `/`, `^`: `'kg*m/s^2'`, `'uC'`, `'kOhm'`, `'W/m^2'`, `'km/h'`. Also `min`, `h`, `L`, `eV`, `atm`, `rpm`, `rev`, `ft`, `mi`, `lb`, `mph`, `kWh`, `percent`. Angles: `deg`, `rad`, `rev` (trig functions receive radians).
- **Dimensions are checked.** A formula that yields m/s for an answer in m fails even if the number happens to match, and so does a sum of unlike units (`v + a`) or a unit inside `sin`/`exp`.
- **Constants** by name (unless redefined in `given`): `eps0`, `mu0`, `ke`, `Gc`, `qe`, `me`, `mp`, `c0`, `kB`, `NA`, `Rgas`, `hP`. Put `g` in `given` (`'9.8 m/s^2'` or `'9.81 m/s^2'`, whichever the problem says).
- **Tolerance** defaults to 0.6 % relative (three significant figures). Answers rounded harder, or computed from rounded intermediate values, can set `tol`.
- **Steps**: a step `expr` is compared with the final answer; an intermediate value goes in a step `check:` of type `quantity`, which **inherits the problem's `given`** (merged across `multi` parts), so it only needs `expr` and `answer`:
  ```yaml
      - math: 'a = \frac{F}{m} = 2.5\ \text{m/s}^2'
        why: Newton's second law.
        check: {type: quantity, expr: 'F/m', answer: '2.5 m/s^2'}
  ```
- **Displayed answer.** `answer: '$45.6$ m'` or `'$v = 45.6\ \text{m/s}$'` or `'$2.5\times10^{4}$ N'` is read back (number, power of ten and unit) and compared with the verified answer, so a typo in what the learner sees is caught.
- Multi-part problems use `multi` with one `quantity` part per answer. Symbolic derivations use the math types (`equal`, `derivative`, `antiderivative`, `ode`, ...).
- Avoid the names `E`, `I`, `S` (constants or functions in SymPy) and `lambda` as given symbols: write `Ef`, `I0`, `lam`.

## Probability and statistics problems

`scripts/stats_funcs.py` adds distribution functions to every verify expression (`value`, `quantity`, step `check:`). They evaluate to numbers once their arguments are numbers. Quantiles take the **lower-tail** probability.

| Function | Meaning |
| --- | --- |
| `zcdf(z)`, `zinv(p)` | standard normal CDF Φ and quantile (`zinv(0.975)` = 1.960). `Phi` stays a free symbol (magnetic flux). |
| `normcdf(x, mu, sigma)`, `norminv(p, mu, sigma)` | normal with mean and SD (units allowed in `quantity`) |
| `tcdf(t, df)`, `tinv(p, df)` | Student t (`tinv(0.975, 9)` = 2.262) |
| `chi2cdf(x, k)`, `chi2inv(p, k)` | chi-square |
| `fcdf(x, d1, d2)`, `finv(p, d1, d2)` | F distribution |
| `binompmf(k, n, p)`, `binomcdf(k, n, p)` | binomial P(X = k), P(X <= k) |
| `poisspmf(k, lam)`, `poisscdf(k, lam)` | Poisson |

Exact counting answers (`binomial(10, 3)`, `factorial(5)`, fractions) use `value` with no `tol`. Answers read from a normal or t table are rounded, so use `quantity` (0.6% default tolerance) or `value` with an explicit small `tol` (half a unit of the last shown digit). Sums are written with `Sum(k*binompmf(k, n, p), (k, 0, n))` or expanded by hand.

## Lesson widgets

Widgets are React components registered in `src/widgets/registry.ts` and usable by name in any lesson:

```mdx
<RiemannExplorer fn="gauss" rule="trapezoid" n={4} />
<ImproperExplorer kind="type1" p={2} />
<TrigSubTriangle />
<IbpPicture />
<PartialFractionsPlot />
```

To add one:

1. Create `src/widgets/MyWidget.tsx` with a **default export**. Wrap it in `WidgetFrame` (title, controls, caption) for consistent styling; `Slider` and `Segmented` are in `WidgetFrame.tsx`. Use Mafs for 2D and `@react-three/fiber` + drei for 3D.
2. Register it in `src/widgets/registry.ts`:
   ```ts
   MyWidget: lazyWidget('MyWidget', () => import('./MyWidget')),
   ```
3. Use `<MyWidget />` in a lesson. The validator rejects unknown component names.

Widgets are lazy-loaded (heavy libraries only download on lessons that use them) and wrapped in an error boundary: if one crashes, the lesson text still renders and the widget shows a small error card.

## Rules the validator enforces

`npm run validate:content` fails on:

- Schema errors in any YAML or frontmatter, with the file and field.
- Ids that don't match their folder or file name; duplicate ids anywhere.
- Broken prerequisite references and prerequisite cycles (across courses too).
- Units listing missing lessons, lessons missing from their unit, practice files without a lesson.
- **Ready topics** without a lesson body, a summary card, at least 2 `<WorkedExample>`s, or at least 10 problems with at least 2 at each difficulty, or with problems out of easy → hard order.
- Any KaTeX error in any math, unbalanced `$`, and MDX that does not compile exactly as the app compiles it.
- Unknown components in lessons.
- Placeholder text (`TODO`, `TBD`, `FIXME`, `lorem`, `XXX`) in shipped content.
- A stale `docs/SYLLABUS.md`.

`npm run verify:math` fails on any problem or step that does not check out, and prints the manual-check list.

## Gotchas

- **YAML colons.** A plain (unquoted) value containing `: ` breaks YAML: `why: At x = 1: A = 2` is a parse error. Use a block scalar:
  ```yaml
  why: >-
    At $x = 1$: $A = 2$.
  ```
  `python3 scripts/lib/fix_plain_scalars.py <file>` converts these automatically.
- **Backslashes.** In YAML, use single quotes for TeX (`'\frac{1}{2}'`). Inside single quotes, write `''` for an apostrophe: `'Simpson''s Rule'`.
- **Apostrophes outside single quotes.** Block scalars (`>-`) and plain scalars (`why: ...`) do no escaping, so write one apostrophe there (`f'(x)`, `Simpson's`), and a second derivative as `f^{\prime\prime}`. `npm run lint:yaml` (part of `npm run check`) rejects a doubled apostrophe in those contexts, and `python3 scripts/lib/fix_block_apostrophes.py FILE` repairs it.
- **Absolute values in Markdown tables.** A `|` inside `$...$` in a table cell splits the cell. Use `\lvert x \rvert` or `\left\lvert ... \right\rvert` in tables.
- **Curly braces in MDX prose** start a JavaScript expression. Keep `{`/`}` inside math.
- **Domains.** If an antiderivative involves `log(x)` or `sqrt(...)`, choose a `domain` where it is real. The default `[0.15, 0.95]` is chosen to be safe for most integrands.
- **YAML numbers.** `1e-9` (no decimal point) is read as a string; the verifier accepts it, but `1.0e-9` is cleaner.
- **Lesson math renders in the browser.** `build/rehype-math-runtime.ts` turns `$...$` / `$$...$$` into `<TexMath>` elements that KaTeX renders client-side (pre-rendering KaTeX HTML at build time made every lesson chunk ~400 KB and pushed the production build past 10 GB of memory). `validate:content` still compiles every lesson with rehype-katex, so a bad formula fails validation before it ships.
