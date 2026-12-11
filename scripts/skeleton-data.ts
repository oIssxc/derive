/**
 * The full topic skeleton for the five core courses plus the planned course
 * stubs. `npm run skeleton` turns this into course.yaml / unit.yaml / lesson
 * stub files. It never overwrites an existing lesson, so once a topic is
 * written (status: ready) the generator leaves it alone.
 *
 * Topic line format:  slug | Title | prereq, prereq, ...
 * A prerequisite without a dot is a topic in the same course.
 */

export interface SkeletonUnit {
  folder: string;
  title: string;
  description: string;
  flags?: ('important-ee' | 'often-included')[];
  topics: string;
}

export interface SkeletonCourse {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  color: string;
  order: number;
  status: 'active' | 'planned';
  units: SkeletonUnit[];
}

export const SKELETON: SkeletonCourse[] = [
  {
    id: 'precalc',
    title: 'Precalculus',
    shortTitle: 'Precalc',
    description: 'Algebra, functions, trigonometry, complex numbers and the analytic geometry every calculus course assumes.',
    color: '#FF9ECF',
    order: 1,
    status: 'active',
    units: [
      {
        folder: '01-algebra-foundations',
        title: 'Algebra foundations',
        description: 'Exponents, radicals, factoring and rational expressions: the algebra every later topic leans on.',
        topics: `
exponents-radicals | Exponents and radicals |
polynomials-factoring | Polynomials and factoring | exponents-radicals
rational-expressions | Rational expressions | polynomials-factoring
complex-fractions | Complex fractions | rational-expressions`,
      },
      {
        folder: '02-equations-inequalities',
        title: 'Equations and inequalities',
        description: 'Linear, quadratic, rational, radical and absolute-value equations, and polynomial and rational inequalities.',
        topics: `
linear-equations | Linear equations |
quadratic-factoring | Quadratic equations by factoring | polynomials-factoring, linear-equations
completing-the-square | Completing the square | quadratic-factoring
quadratic-formula | The quadratic formula | completing-the-square
rational-equations | Rational equations | rational-expressions, quadratic-formula
radical-equations | Radical equations | exponents-radicals, quadratic-formula
absolute-value-equations | Absolute-value equations and inequalities | linear-equations
polynomial-inequalities | Polynomial inequalities | quadratic-factoring
rational-inequalities | Rational inequalities | polynomial-inequalities, rational-expressions`,
      },
      {
        folder: '03-functions',
        title: 'Functions',
        description: 'Domain and range, piecewise definitions, transformations, composition, inverses and average rate of change.',
        topics: `
domain-range | Domain and range | rational-expressions, exponents-radicals
piecewise-functions | Piecewise functions | domain-range
transformations | Transformations of functions | domain-range
composition | Composition of functions | domain-range
inverse-functions | One-to-one functions and inverses | composition
average-rate-of-change | Average rate of change | domain-range, linear-equations`,
      },
      {
        folder: '04-polynomial-rational-functions',
        title: 'Polynomial and rational functions',
        description: 'Division algorithms, the remainder and factor theorems, zeros (real and complex), end behavior and asymptotes.',
        topics: `
polynomial-division | Long and synthetic division | polynomials-factoring
remainder-factor-theorems | Remainder and factor theorems | polynomial-division
rational-zeros | The rational zeros theorem | remainder-factor-theorems
complex-zeros-fta | Complex zeros and the Fundamental Theorem of Algebra | rational-zeros, complex-arithmetic
end-behavior | End behavior and graphs of polynomials | transformations, polynomials-factoring
rational-functions | Rational functions and asymptotes | end-behavior, polynomial-division, domain-range`,
      },
      {
        folder: '05-exponential-logarithmic',
        title: 'Exponential and logarithmic functions',
        description: 'Exponential and log graphs, log properties, solving equations, and growth, decay and compound interest.',
        topics: `
exponential-graphs | Exponential functions and their graphs | transformations, exponents-radicals
logarithmic-functions | Logarithmic functions and their graphs | exponential-graphs, inverse-functions
log-properties | Properties of logarithms | logarithmic-functions
exp-log-equations | Solving exponential and logarithmic equations | log-properties, quadratic-formula
growth-decay | Growth, decay and compound interest | exp-log-equations`,
      },
      {
        folder: '06-trigonometry',
        title: 'Trigonometry',
        description: 'Radians, the unit circle, trig graphs, inverse trig, identities, trig equations and triangle laws.',
        topics: `
angles-radians | Angles and radian measure |
unit-circle | The unit circle | angles-radians
trig-any-angle | Trig functions of any angle | unit-circle
right-triangle-trig | Right-triangle trigonometry | angles-radians
trig-graphs | Graphs and transformations of trig functions | trig-any-angle, transformations
inverse-trig | Inverse trig functions | trig-graphs, inverse-functions
pythagorean-identities | Fundamental and Pythagorean identities | trig-any-angle, rational-expressions
sum-difference | Sum and difference formulas | pythagorean-identities
double-half-angle | Double- and half-angle formulas | sum-difference
product-to-sum | Product-to-sum and sum-to-product formulas | sum-difference
trig-equations | Solving trig equations | inverse-trig, double-half-angle
law-of-sines | Law of sines | right-triangle-trig, trig-any-angle
law-of-cosines | Law of cosines | law-of-sines`,
      },
      {
        folder: '07-complex-numbers',
        title: 'Complex numbers',
        description: 'Complex arithmetic, polar form, De Moivre’s theorem and nth roots: the language of AC circuits and signals.',
        flags: ['important-ee'],
        topics: `
complex-arithmetic | Complex number arithmetic | quadratic-formula
complex-polar-form | Polar (trigonometric) form | complex-arithmetic, trig-any-angle
de-moivre | De Moivre's theorem | complex-polar-form
complex-roots | nth roots of complex numbers | de-moivre`,
      },
      {
        folder: '08-vectors-matrices',
        title: 'Vectors and matrices',
        description: 'Plane vectors, linear systems, Gaussian elimination, determinants and Cramer’s rule.',
        topics: `
plane-vectors | Vectors in the plane | right-triangle-trig
systems-of-equations | Systems of linear equations | linear-equations
gaussian-elimination | Matrices and Gaussian elimination | systems-of-equations
determinants | Determinants | gaussian-elimination
cramers-rule | Cramer's rule | determinants`,
      },
      {
        folder: '09-analytic-geometry',
        title: 'Analytic geometry',
        description: 'Conic sections, parametric equations, and polar coordinates and graphs.',
        topics: `
conic-sections | Conic sections | completing-the-square, transformations
parametric-equations | Parametric equations | trig-graphs, composition
polar-coordinates | Polar coordinates | trig-any-angle
polar-graphs | Graphs of polar equations | polar-coordinates`,
      },
      {
        folder: '10-sequences-series',
        title: 'Sequences and series basics',
        description: 'Sigma notation, arithmetic and geometric sequences and series, induction and the binomial theorem.',
        topics: `
sigma-notation | Sigma notation |
arithmetic-sequences | Arithmetic sequences and series | sigma-notation, linear-equations
geometric-sequences | Geometric sequences and series | sigma-notation, exponential-graphs
induction | Mathematical induction | sigma-notation
binomial-theorem | The binomial theorem | polynomials-factoring, sigma-notation`,
      },
      {
        folder: '11-preview-of-calculus',
        title: 'Preview of calculus',
        description: 'Intuitive limits and the tangent-line problem: the two questions calculus was invented to answer.',
        topics: `
intuitive-limits | Intuitive limits | rational-functions, piecewise-functions
tangent-line-problem | The tangent-line problem | intuitive-limits, average-rate-of-change`,
      },
    ],
  },
  {
    id: 'calc1',
    title: 'Calculus 1',
    shortTitle: 'Calc 1',
    description: 'Limits, continuity, derivatives and their applications, and the definite integral through u-substitution.',
    color: '#7ED6FF',
    order: 2,
    status: 'active',
    units: [
      {
        folder: '01-limits',
        title: 'Limits',
        description: 'Limits from graphs and tables to limit laws, infinite limits, the squeeze theorem and the ε–δ definition.',
        topics: `
intuitive-limits | Limits: the intuitive idea | precalc.intuitive-limits
limit-laws | Limit laws and algebraic techniques | intuitive-limits, precalc.rational-expressions
one-sided-limits | One-sided limits | intuitive-limits, precalc.piecewise-functions
infinite-limits | Infinite limits and vertical asymptotes | one-sided-limits
limits-at-infinity | Limits at infinity and horizontal asymptotes | limit-laws, precalc.rational-functions
asymptotes | Asymptotes: vertical, horizontal and slant | infinite-limits, limits-at-infinity
squeeze-theorem | The squeeze theorem | limit-laws, precalc.trig-graphs
epsilon-delta | The precise (ε–δ) definition of a limit | limit-laws, precalc.absolute-value-equations`,
      },
      {
        folder: '02-continuity',
        title: 'Continuity',
        description: 'Continuity, the types of discontinuity, and the Intermediate Value Theorem.',
        topics: `
continuity | Continuity and types of discontinuity | one-sided-limits, limit-laws
ivt | The Intermediate Value Theorem | continuity`,
      },
      {
        folder: '03-derivatives',
        title: 'Derivatives',
        description: 'From tangent lines to the full toolkit: product, quotient and chain rules, implicit and logarithmic differentiation.',
        topics: `
tangent-rates | Tangent lines and rates of change | limit-laws, precalc.tangent-line-problem
limit-definition | The derivative as a limit | tangent-rates
differentiability | Differentiability | limit-definition, continuity
power-rule | Power rule and basic differentiation rules | limit-definition
product-quotient | Product and quotient rules | power-rule
trig-derivatives | Derivatives of trigonometric functions | product-quotient, squeeze-theorem
chain-rule | The chain rule | product-quotient, precalc.composition
implicit-differentiation | Implicit differentiation | chain-rule
exp-log-derivatives | Derivatives of exponential and logarithmic functions | chain-rule, precalc.log-properties
log-differentiation | Logarithmic differentiation | exp-log-derivatives
inverse-trig-derivatives | Derivatives of inverse trig functions | implicit-differentiation, precalc.inverse-trig
hyperbolic-functions | Hyperbolic functions and their derivatives | exp-log-derivatives
higher-derivatives | Higher derivatives | chain-rule`,
      },
      {
        folder: '04-applications-of-derivatives',
        title: 'Applications of derivatives',
        description: 'Related rates, approximation, extrema, the Mean Value Theorem, curve sketching, L’Hôpital, optimization and Newton’s method.',
        topics: `
related-rates | Related rates | implicit-differentiation
linear-approximation | Linear approximation and differentials | tangent-rates, chain-rule
critical-points | Critical points and local extrema | chain-rule
extreme-value-theorem | The Extreme Value Theorem and absolute extrema | critical-points, continuity
mean-value-theorem | Rolle's theorem and the Mean Value Theorem | extreme-value-theorem, differentiability
first-derivative-test | Monotonicity and the first derivative test | critical-points, mean-value-theorem
second-derivative-test | Concavity, inflection points and the second derivative test | first-derivative-test, higher-derivatives
curve-sketching | Curve sketching | second-derivative-test, asymptotes
lhopital | L'Hôpital's rule and indeterminate forms | exp-log-derivatives, limits-at-infinity
optimization | Optimization | extreme-value-theorem, first-derivative-test
newtons-method | Newton's method | linear-approximation`,
      },
      {
        folder: '05-integrals',
        title: 'Integrals',
        description: 'Antiderivatives, Riemann sums, the definite integral, both parts of the Fundamental Theorem, and u-substitution.',
        topics: `
antiderivatives | Antiderivatives and initial value problems | power-rule, trig-derivatives, exp-log-derivatives
area-sigma | Sigma notation and area | precalc.sigma-notation, limits-at-infinity
riemann-sums | Riemann sums | area-sigma
definite-integral | The definite integral and its properties | riemann-sums
ftc-part-1 | The Fundamental Theorem of Calculus, part 1 | definite-integral, chain-rule
ftc-part-2 | The Fundamental Theorem of Calculus, part 2 | ftc-part-1, antiderivatives
net-change | Indefinite integrals and the net change theorem | ftc-part-2
u-substitution | u-substitution | net-change, chain-rule
average-value | Average value of a function | ftc-part-2, mean-value-theorem`,
      },
    ],
  },
  {
    id: 'calc2',
    title: 'Calculus 2',
    shortTitle: 'Calc 2',
    description: 'Integration techniques and applications, first differential equations, parametric and polar curves, and infinite series.',
    color: '#5FF4D0',
    order: 3,
    status: 'active',
    units: [
      {
        folder: '01-integration-techniques',
        title: 'Integration techniques',
        description: 'Every standard technique (parts, trig integrals, trig substitution, partial fractions), plus numerical and improper integrals.',
        topics: `
u-sub-review | u-substitution review | calc1.u-substitution
ibp | Integration by parts | u-sub-review, calc1.product-quotient
trig-integrals | Trigonometric integrals | u-sub-review, precalc.double-half-angle, precalc.pythagorean-identities
trig-substitution | Trigonometric substitution | trig-integrals, calc1.inverse-trig-derivatives
partial-fractions | Partial fractions | u-sub-review, precalc.polynomial-division, precalc.systems-of-equations
completing-square | Integrals that need completing the square | u-sub-review, trig-substitution, precalc.completing-the-square
integration-strategy | Strategy for integration | ibp, trig-integrals, trig-substitution, partial-fractions, completing-square
tables-cas | Integration using tables and computer algebra | integration-strategy
approximate-integration | Approximate integration: midpoint, trapezoid and Simpson | calc1.riemann-sums, calc1.higher-derivatives
improper-integrals | Improper integrals: type 1 and type 2 | ibp, partial-fractions, calc1.lhopital
improper-comparison | Comparison tests for improper integrals | improper-integrals`,
      },
      {
        folder: '02-applications-of-integration',
        title: 'Applications of integration',
        description: 'Areas, volumes, work, arc length, surface area, fluid force, centroids, and applications in physics, economics and probability.',
        topics: `
area-between-curves | Area between curves (dx and dy) | calc1.ftc-part-2
volumes-slicing | Volumes by slicing | area-between-curves
disk-washer | The disk and washer methods | volumes-slicing
cylindrical-shells | Cylindrical shells | disk-washer
work | Work: springs, pumping, cables and chains | calc1.ftc-part-2, u-sub-review
arc-length | Arc length | trig-substitution, calc1.chain-rule
surface-area-revolution | Surface area of revolution | arc-length
hydrostatic-force | Hydrostatic force | work
center-of-mass | Moments, center of mass and centroids (Pappus) | area-between-curves, disk-washer
applications-physics-econ | Applications to physics, engineering and economics | area-between-curves, work
probability | Probability: PDFs, mean and median | improper-integrals, ibp`,
      },
      {
        folder: '03-intro-differential-equations',
        title: 'Introduction to differential equations',
        description: 'Modeling with ODEs, direction fields, Euler’s method, separable and linear equations, logistic growth and predator–prey.',
        topics: `
de-modeling | Modeling with differential equations | calc1.antiderivatives
direction-fields | Direction fields | de-modeling
eulers-method | Euler's method | direction-fields, calc1.linear-approximation
separable-equations | Separable equations | de-modeling, u-sub-review, partial-fractions
exponential-growth-decay | Exponential growth and decay | separable-equations, precalc.growth-decay
newtons-cooling | Newton's law of cooling | exponential-growth-decay
mixing-problems | Mixing problems | separable-equations
logistic-equation | The logistic equation | separable-equations, partial-fractions
linear-first-order | Linear first-order equations | separable-equations, ibp, calc1.exp-log-derivatives
predator-prey | Predator–prey systems | logistic-equation, direction-fields`,
      },
      {
        folder: '04-parametric-polar',
        title: 'Parametric equations and polar coordinates',
        description: 'Calculus on parametric and polar curves: tangents, areas, arc length, surface area, and conics in polar form.',
        topics: `
parametric-curves | Parametric curves | precalc.parametric-equations
parametric-tangents | Tangents to parametric curves | parametric-curves, calc1.chain-rule
parametric-area | Area under a parametric curve | parametric-curves, u-sub-review
parametric-arc-length | Arc length of parametric curves | parametric-tangents, arc-length
parametric-surface-area | Surface area for parametric curves | parametric-arc-length, surface-area-revolution
polar-coordinates | Polar coordinates and polar graphs | precalc.polar-graphs
polar-area | Area in polar coordinates | polar-coordinates, trig-integrals
polar-arc-length | Arc length in polar coordinates | polar-coordinates, parametric-arc-length
conic-sections | Conic sections | precalc.conic-sections
polar-conics | Conics in polar form | conic-sections, polar-coordinates`,
      },
      {
        folder: '05-sequences-series',
        title: 'Sequences and series',
        description: 'Convergence tests, power series, Taylor and Maclaurin series, remainders, and Euler’s formula.',
        topics: `
sequences | Sequences: limits, monotone and bounded | calc1.limits-at-infinity, calc1.lhopital
series-basics | Series: geometric, telescoping and harmonic | sequences, precalc.geometric-sequences, partial-fractions
divergence-test | The nth-term test for divergence | series-basics
integral-test | The integral test, p-series and remainder estimates | divergence-test, improper-integrals
comparison-tests | Comparison and limit comparison tests | integral-test
alternating-series | The alternating series test and error bound | divergence-test, sequences
absolute-convergence | Absolute vs conditional convergence | alternating-series, comparison-tests
ratio-root-tests | The ratio and root tests | absolute-convergence
series-strategy | Strategy for testing series | ratio-root-tests, comparison-tests, alternating-series, integral-test
power-series | Power series | ratio-root-tests
radius-interval | Radius and interval of convergence | power-series, series-strategy
functions-as-power-series | Functions as power series | radius-interval
taylor-maclaurin | Taylor and Maclaurin series | functions-as-power-series, calc1.higher-derivatives
common-series | Table of common Maclaurin series | taylor-maclaurin
taylor-remainder | Taylor's inequality and the remainder | taylor-maclaurin
binomial-series | The binomial series | taylor-maclaurin, precalc.binomial-theorem
taylor-applications | Applications of Taylor polynomials | taylor-remainder, common-series
eulers-formula | Euler's formula and complex exponentials | common-series, precalc.complex-polar-form`,
      },
    ],
  },
  {
    id: 'diffeq',
    title: 'Differential Equations',
    shortTitle: 'Diff Eq',
    description: 'First-order and linear ODEs, Laplace transforms, systems and stability, series solutions, and Fourier series.',
    color: '#D38CFF',
    order: 4,
    status: 'active',
    units: [
      {
        folder: '01-foundations',
        title: 'Foundations',
        description: 'Classifying differential equations, what a solution is, initial value problems and direction fields.',
        topics: `
classification | Classification of differential equations | calc2.de-modeling
solutions-ivps | Solutions and initial value problems | classification, calc1.antiderivatives
direction-fields | Direction fields | solutions-ivps, calc2.direction-fields`,
      },
      {
        folder: '02-first-order',
        title: 'First-order equations',
        description: 'Separable, linear, exact and substitution methods, existence and uniqueness, stability, modeling and numerical methods.',
        topics: `
separable | Separable equations | solutions-ivps, calc2.separable-equations
linear-integrating-factor | Linear equations and integrating factors | separable, calc2.linear-first-order
exact-equations | Exact equations | separable, calc3.partial-derivatives
integrating-factors-exact | Integrating factors for exactness | exact-equations
homogeneous-substitution | Homogeneous equations and substitution | separable
bernoulli | Bernoulli equations | linear-integrating-factor, homogeneous-substitution
existence-uniqueness | Existence and uniqueness theorems | solutions-ivps, linear-integrating-factor
autonomous-equations | Autonomous equations, phase lines and stability | separable, calc1.first-derivative-test
modeling-mixing-cooling | Modeling: mixing tanks and Newton cooling | linear-integrating-factor
modeling-mechanics | Modeling: falling bodies with drag | separable, linear-integrating-factor
modeling-population-finance | Modeling: population and finance | autonomous-equations, linear-integrating-factor
rc-rl-circuits | RC and RL circuits | linear-integrating-factor
numerical-methods | Numerical methods: Euler, improved Euler and RK4 | direction-fields, calc2.eulers-method`,
      },
      {
        folder: '03-second-order-linear',
        title: 'Second-order and higher linear equations',
        description: 'Constant-coefficient equations, the Wronskian, reduction of order, Cauchy–Euler, nonhomogeneous methods, vibrations and RLC circuits.',
        topics: `
constant-coeff-real | Constant coefficients: distinct real roots | linear-integrating-factor, precalc.quadratic-formula
constant-coeff-complex | Constant coefficients: complex roots | constant-coeff-real, calc2.eulers-formula
constant-coeff-repeated | Constant coefficients: repeated roots | constant-coeff-real
wronskian | Superposition, the Wronskian and fundamental sets | constant-coeff-real, precalc.determinants
abels-theorem | Abel's theorem | wronskian
reduction-of-order | Reduction of order | constant-coeff-repeated, wronskian
cauchy-euler | Cauchy–Euler equations | constant-coeff-complex, constant-coeff-repeated
undetermined-coefficients | Undetermined coefficients | constant-coeff-complex, constant-coeff-repeated
variation-of-parameters | Variation of parameters | wronskian, undetermined-coefficients
higher-order-linear | Higher-order linear equations | constant-coeff-complex, constant-coeff-repeated, wronskian
free-vibrations | Mechanical vibrations: free and damped motion | constant-coeff-complex, constant-coeff-repeated
forced-vibrations | Forced vibrations, resonance and beats | free-vibrations, undetermined-coefficients
rlc-circuits | RLC circuits | forced-vibrations, rc-rl-circuits`,
      },
      {
        folder: '04-series-solutions',
        title: 'Series solutions',
        description: 'Power-series solutions at ordinary points, the Frobenius method at regular singular points, and Bessel and Legendre equations.',
        topics: `
ordinary-points | Power series solutions near ordinary points | constant-coeff-real, calc2.taylor-maclaurin
frobenius | Regular singular points and the Frobenius method | ordinary-points, cauchy-euler
bessel-legendre | Bessel and Legendre equations | frobenius`,
      },
      {
        folder: '05-laplace-transforms',
        title: 'Laplace transforms',
        description: 'Transforms, inverse transforms, solving IVPs, step and impulse forcing, convolution and transfer functions.',
        flags: ['important-ee'],
        topics: `
laplace-definition | Definition and existence of the Laplace transform | calc2.improper-integrals, calc2.ibp
laplace-properties | Properties and table of Laplace transforms | laplace-definition
inverse-laplace | Inverse transforms and partial fractions | laplace-properties, calc2.partial-fractions, calc2.completing-square
laplace-ivp | Solving IVPs with Laplace transforms | inverse-laplace, constant-coeff-complex
step-functions | Step functions and discontinuous forcing | laplace-ivp
dirac-delta | Impulses and the Dirac delta | step-functions
convolution | Convolution | laplace-ivp
transfer-functions | Transfer functions | convolution, dirac-delta`,
      },
      {
        folder: '06-systems',
        title: 'Systems of differential equations',
        description: 'Eigenvalue methods for linear systems, the phase plane, fundamental matrices, the matrix exponential and nonhomogeneous systems.',
        topics: `
linear-algebra-review | Linear algebra review: matrices, determinants, eigenvalues | precalc.determinants, precalc.gaussian-elimination
higher-order-to-systems | Converting higher-order equations to systems | linear-algebra-review, constant-coeff-real
real-eigenvalues | Systems with real distinct eigenvalues | higher-order-to-systems
complex-eigenvalues | Systems with complex eigenvalues | real-eigenvalues, constant-coeff-complex
repeated-eigenvalues | Systems with repeated eigenvalues | real-eigenvalues
phase-plane | The phase plane and classification of equilibria | real-eigenvalues, complex-eigenvalues, repeated-eigenvalues
matrix-exponential | Fundamental matrices and the matrix exponential | phase-plane, calc2.taylor-maclaurin
nonhomogeneous-systems | Nonhomogeneous linear systems | matrix-exponential, variation-of-parameters`,
      },
      {
        folder: '07-nonlinear-systems',
        title: 'Nonlinear systems and stability',
        description: 'Equilibria, linearization with the Jacobian, competing species, predator–prey, and Lyapunov’s method.',
        topics: `
equilibria | Equilibria of nonlinear systems | phase-plane, autonomous-equations
linearization | Linearization via the Jacobian | equilibria, calc3.partial-derivatives
competing-species | Competing species | linearization
predator-prey | Predator–prey models | linearization, calc2.predator-prey
lyapunov | Introduction to Lyapunov's method | linearization`,
      },
      {
        folder: '08-fourier-series-pdes',
        title: 'Fourier series and intro PDEs',
        description: 'Often included in the course and important for EE: Fourier series, even and odd extensions, and the heat and wave equations.',
        flags: ['often-included'],
        topics: `
fourier-series | Fourier series | calc2.ibp, calc2.trig-integrals
even-odd-extensions | Even and odd extensions | fourier-series
separation-of-variables | Separation of variables | even-odd-extensions, constant-coeff-complex
heat-equation | The heat equation | separation-of-variables
wave-equation | The wave equation | separation-of-variables`,
      },
    ],
  },
  {
    id: 'calc3',
    title: 'Calculus 3',
    shortTitle: 'Calc 3',
    description: 'Vectors and 3D geometry, vector functions, partial derivatives, multiple integrals and vector calculus, ending at Maxwell’s equations.',
    color: '#FFD38C',
    order: 5,
    status: 'active',
    units: [
      {
        folder: '01-vectors-3d',
        title: 'Vectors and 3D geometry',
        description: '3D coordinates, vectors, dot and cross products, lines and planes, and quadric surfaces.',
        topics: `
coordinates-3d | Three-dimensional coordinate systems | precalc.plane-vectors
vectors | Vectors in three dimensions | coordinates-3d
dot-product | The dot product and projections | vectors
cross-product | The cross product: area and torque | dot-product, precalc.determinants
lines-planes | Equations of lines and planes | cross-product
quadric-surfaces | Cylinders and quadric surfaces | coordinates-3d, precalc.conic-sections`,
      },
      {
        folder: '02-vector-functions',
        title: 'Vector functions',
        description: 'Space curves, calculus of vector functions, arc length and curvature, the TNB frame, and motion in space.',
        topics: `
space-curves | Vector functions and space curves | vectors, calc2.parametric-curves
vector-function-calculus | Derivatives and integrals of vector functions | space-curves, calc1.chain-rule
arc-length-curvature | Arc length and curvature | vector-function-calculus, calc2.arc-length
tnb-frame | The TNB frame | arc-length-curvature, cross-product
motion-in-space | Motion in space: velocity and acceleration | vector-function-calculus, tnb-frame`,
      },
      {
        folder: '03-partial-derivatives',
        title: 'Partial derivatives',
        description: 'Functions of several variables, partial derivatives, tangent planes, the chain rule, gradients, extrema and Lagrange multipliers.',
        topics: `
multivariable-functions | Functions of several variables and level curves | coordinates-3d
multivariable-limits | Limits and continuity in several variables | multivariable-functions, calc1.continuity
partial-derivatives | Partial derivatives and Clairaut's theorem | multivariable-functions, calc1.chain-rule
tangent-planes | Tangent planes and linear approximation | partial-derivatives, lines-planes, calc1.linear-approximation
differentials | Differentials | tangent-planes
chain-rule | The multivariable chain rule and implicit differentiation | partial-derivatives
gradient | Directional derivatives and the gradient | chain-rule, dot-product
extrema | Local and absolute extrema | gradient, calc1.second-derivative-test
lagrange | Lagrange multipliers | extrema`,
      },
      {
        folder: '04-multiple-integrals',
        title: 'Multiple integrals',
        description: 'Double and triple integrals, polar, cylindrical and spherical coordinates, applications, and change of variables.',
        topics: `
double-integrals-rectangles | Double integrals over rectangles and Fubini's theorem | calc1.ftc-part-2, multivariable-functions
double-integrals-general | Double integrals over general regions | double-integrals-rectangles, calc2.area-between-curves
double-integrals-polar | Double integrals in polar coordinates | double-integrals-general, calc2.polar-coordinates
double-integral-applications | Applications: mass, center of mass and moments of inertia | double-integrals-general, calc2.center-of-mass
surface-area | Surface area | double-integrals-polar, partial-derivatives
triple-integrals | Triple integrals | double-integrals-general
cylindrical-coordinates | Triple integrals in cylindrical coordinates | triple-integrals, double-integrals-polar
spherical-coordinates | Triple integrals in spherical coordinates | cylindrical-coordinates
change-of-variables | Change of variables and Jacobians | triple-integrals, precalc.determinants`,
      },
      {
        folder: '05-vector-calculus',
        title: 'Vector calculus',
        description: 'Line and surface integrals, conservative fields, Green’s, Stokes’ and the divergence theorems, and Maxwell’s equations.',
        flags: ['important-ee'],
        topics: `
vector-fields | Vector fields | gradient
line-integrals-scalar | Line integrals of scalar functions | vector-fields, arc-length-curvature
line-integrals-vector | Line integrals of vector fields and work | line-integrals-scalar, dot-product
fundamental-theorem-line-integrals | The fundamental theorem for line integrals | line-integrals-vector
conservative-fields | Conservative fields and potential functions | fundamental-theorem-line-integrals
greens-theorem | Green's theorem | conservative-fields, double-integrals-general
curl-divergence | Curl and divergence | vector-fields, cross-product
parametric-surfaces | Parametric surfaces and their areas | surface-area, cross-product
surface-integrals | Surface integrals and flux | parametric-surfaces
stokes-theorem | Stokes' theorem | surface-integrals, curl-divergence, greens-theorem
divergence-theorem | The divergence theorem | surface-integrals, curl-divergence, triple-integrals
maxwell | Closing: vector calculus and Maxwell's equations | stokes-theorem, divergence-theorem`,
      },
    ],
  },
  {
    id: 'linalg',
    title: 'Linear Algebra',
    shortTitle: 'Lin Alg',
    description: 'Planned: vector spaces, linear maps, eigen-decomposition and the SVD.',
    color: '#9CF7A8',
    order: 6,
    status: 'planned',
    units: [],
  },
  {
    id: 'phasors',
    title: 'Complex Numbers & Phasors',
    shortTitle: 'Phasors',
    description: 'Planned: complex arithmetic for AC circuit analysis, phasors and impedance.',
    color: '#FFB38A',
    order: 7,
    status: 'planned',
    units: [],
  },
  {
    id: 'signals',
    title: 'Fourier Analysis & Signals',
    shortTitle: 'Signals',
    description: 'Planned: Fourier series and transforms, sampling, convolution and LTI systems.',
    color: '#8AB4FF',
    order: 8,
    status: 'planned',
    units: [],
  },
  {
    id: 'probstats',
    title: 'Probability & Statistics for Engineers',
    shortTitle: 'Prob & Stats',
    description: 'Calculus-based probability, random variables, distributions, sampling, inference, regression, reliability and noise, at the level of Montgomery & Runger and MIT 18.05.',
    color: '#F7E08A',
    order: 9,
    status: 'active',
    units: [
      {
        folder: '01-probability',
        title: 'Probability foundations',
        description: 'Sample spaces, counting, the axioms, conditional probability, independence and Bayes.',
        topics: `
sample-spaces-events | Sample spaces, events and set operations | precalc.binomial-theorem
counting | Counting: permutations and combinations | sample-spaces-events
probability-axioms | Probability axioms and rules | sample-spaces-events
conditional-probability | Conditional probability and the multiplication rule | probability-axioms, counting
independence | Independence and system reliability | conditional-probability
bayes-theorem | Total probability and Bayes' theorem | conditional-probability`,
      },
      {
        folder: '02-discrete-rvs',
        title: 'Discrete random variables',
        description: 'PMFs and CDFs, expectation and variance, and the binomial, geometric, hypergeometric and Poisson families.',
        topics: `
discrete-rvs | Discrete random variables, PMFs and CDFs | probability-axioms
expectation-variance | Expected value and variance | discrete-rvs
binomial-distribution | The binomial distribution | expectation-variance, counting, independence
geometric-negative-binomial | Geometric and negative binomial distributions | binomial-distribution, calc2.series-basics
hypergeometric | The hypergeometric distribution and sampling without replacement | binomial-distribution
poisson-distribution | The Poisson distribution and the Poisson process | binomial-distribution, calc2.taylor-maclaurin`,
      },
      {
        folder: '03-continuous-rvs',
        title: 'Continuous random variables',
        description: 'PDFs and CDFs, uniform, exponential, normal, gamma and Weibull models, and functions of a random variable.',
        topics: `
continuous-rvs | Continuous random variables, PDFs and CDFs | discrete-rvs, calc2.probability
continuous-expectation | Expectation, variance and moments of continuous variables | continuous-rvs, expectation-variance, calc2.ibp
uniform-exponential | Uniform and exponential distributions | continuous-expectation, poisson-distribution
normal-distribution | The normal distribution | continuous-expectation
normal-approximation | Normal approximation to the binomial and Poisson | normal-distribution, binomial-distribution
gamma-weibull | Gamma and Weibull distributions and lifetime models | uniform-exponential
functions-of-rvs | Functions of a random variable | continuous-rvs, calc1.chain-rule`,
      },
      {
        folder: '04-joint-distributions',
        title: 'Joint distributions',
        description: 'Joint, marginal and conditional distributions, covariance and correlation, linear combinations and sums.',
        topics: `
joint-discrete | Joint and marginal distributions (discrete) | discrete-rvs
joint-continuous | Joint densities, marginals and conditionals | joint-discrete, continuous-rvs, calc3.double-integrals-general
independent-rvs | Independent random variables | joint-continuous, independence
covariance-correlation | Covariance and correlation | joint-continuous, continuous-expectation
linear-combinations | Linear combinations: means, variances and error propagation | covariance-correlation
sums-of-rvs | Sums of random variables, convolution and moment generating functions | independent-rvs, linear-combinations`,
      },
      {
        folder: '05-sampling-estimation',
        title: 'Sampling, limit theorems and estimation',
        description: 'Descriptive statistics, sampling distributions, the law of large numbers, the central limit theorem and point estimation.',
        topics: `
descriptive-statistics | Descriptive statistics and data displays | expectation-variance
sampling-distributions | Random samples and sampling distributions | descriptive-statistics, linear-combinations
law-large-numbers | Chebyshev's inequality and the law of large numbers | sampling-distributions
central-limit-theorem | The central limit theorem | sampling-distributions, normal-distribution
t-chi-square-f | The t, chi-square and F distributions | central-limit-theorem, gamma-weibull
point-estimation | Point estimation: bias, variance and MSE | sampling-distributions
maximum-likelihood | Maximum likelihood and method of moments | point-estimation, calc1.optimization, calc1.log-differentiation`,
      },
      {
        folder: '06-inference',
        title: 'Statistical inference',
        description: 'Confidence intervals, hypothesis tests, P-values, power, two-sample comparisons and goodness of fit.',
        topics: `
ci-mean | Confidence intervals for a mean | central-limit-theorem, t-chi-square-f
ci-proportion-variance | Confidence intervals for a proportion and a variance | ci-mean
hypothesis-testing | Hypothesis testing: the framework | ci-mean
tests-mean-proportion | Tests on a mean and a proportion | hypothesis-testing
p-values-power | P-values, errors, power and sample size | tests-mean-proportion
two-sample-inference | Comparing two means and two proportions | tests-mean-proportion
goodness-of-fit | Chi-square goodness of fit and contingency tables | hypothesis-testing, t-chi-square-f`,
      },
      {
        folder: '07-regression-engineering',
        title: 'Regression and engineering applications',
        description: 'Least-squares regression and its inference, quality control, reliability, random signals and noise, and Monte Carlo simulation.',
        flags: ['important-ee'],
        topics: `
simple-linear-regression | Simple linear regression and least squares | covariance-correlation, descriptive-statistics, calc3.extrema
regression-inference | Inference in regression and residual analysis | simple-linear-regression, ci-mean
statistical-process-control | Statistical process control and control charts | sampling-distributions, hypothesis-testing
reliability-engineering | Reliability engineering: failure rates and system reliability | gamma-weibull, independence
random-signals-noise | Random signals and noise: SNR, thermal noise and bit errors | normal-distribution, sums-of-rvs
monte-carlo | Monte Carlo simulation and error propagation | law-large-numbers, linear-combinations`,
      },
    ],
  },
  {
    id: 'physics1',
    title: 'Analytical Physics I (calculus-based mechanics)',
    shortTitle: 'Physics 1',
    description: 'Calculus-based mechanics at the level of OpenStax University Physics Vol. 1: kinematics, Newton\'s laws, energy, momentum, rotation, gravitation, oscillations, fluids and waves.',
    color: '#FF8F7A',
    order: 10,
    status: 'active',
    units: [
      {
        folder: '01-kinematics',
        title: 'Kinematics',
        description: 'Units and vectors, then motion in one, two and three dimensions, with derivatives and integrals doing the work.',
        topics: `
units-measurement | Units, dimensional analysis and significant figures | precalc.exponents-radicals
vectors | Vectors, components and the dot product | precalc.plane-vectors, precalc.right-triangle-trig
motion-1d-calculus | Position, velocity and acceleration | units-measurement, calc1.tangent-rates
constant-acceleration | Constant acceleration and free fall | motion-1d-calculus
motion-from-acceleration | Velocity and position from acceleration | motion-1d-calculus, calc1.antiderivatives
motion-2d-3d | Motion in two and three dimensions | vectors, motion-1d-calculus
projectile-motion | Projectile motion | motion-2d-3d, constant-acceleration
circular-relative-motion | Uniform circular motion and relative motion | motion-2d-3d`,
      },
      {
        folder: '02-newtons-laws',
        title: "Newton's laws",
        description: 'Forces, free-body diagrams, friction, connected objects, circular dynamics and velocity-dependent drag.',
        topics: `
newtons-laws | Newton's laws of motion | vectors, motion-2d-3d
free-body-diagrams | Free-body diagrams, equilibrium and tension | newtons-laws
friction | Friction | free-body-diagrams
inclines-connected | Inclines, pulleys and connected objects | friction
circular-dynamics | Dynamics of circular motion | circular-relative-motion, friction
drag-variable-forces | Drag, terminal velocity and velocity-dependent forces | newtons-laws, calc2.separable-equations`,
      },
      {
        folder: '03-work-energy',
        title: 'Work and energy',
        description: 'Work by variable forces, the work-energy theorem, power, potential energy and energy conservation.',
        topics: `
work | Work done by constant and variable forces | vectors, newtons-laws, calc1.definite-integral
kinetic-energy | Kinetic energy and the work-energy theorem | work
power | Power | kinetic-energy
potential-energy | Conservative forces and potential energy | kinetic-energy, calc1.ftc-part-2
energy-conservation | Conservation of energy | potential-energy
energy-diagrams | Potential energy diagrams and equilibrium | potential-energy, calc1.second-derivative-test`,
      },
      {
        folder: '04-momentum',
        title: 'Momentum and collisions',
        description: 'Impulse, momentum conservation, collisions in one and two dimensions, center of mass and rockets.',
        topics: `
impulse-momentum | Momentum and impulse | newtons-laws, calc1.definite-integral
momentum-conservation | Conservation of momentum and collisions in one dimension | impulse-momentum, energy-conservation
collisions-2d | Collisions in two dimensions | momentum-conservation
center-of-mass | Center of mass | momentum-conservation, calc2.center-of-mass
rocket-variable-mass | Rocket propulsion and variable mass | momentum-conservation, calc1.exp-log-derivatives`,
      },
      {
        folder: '05-rotation',
        title: 'Rotation',
        description: 'Rotational kinematics, moment of inertia by integration, torque, rolling, angular momentum and static equilibrium.',
        topics: `
rotational-kinematics | Rotational kinematics | circular-relative-motion
moment-of-inertia | Rotational kinetic energy and moment of inertia | rotational-kinematics, kinetic-energy, calc2.center-of-mass
torque | Torque, the cross product and Newton's second law for rotation | moment-of-inertia
rotational-work-power | Work, energy and power in rotation | torque, energy-conservation
rolling-motion | Rolling motion | rotational-work-power
angular-momentum | Angular momentum and its conservation | torque, momentum-conservation
static-equilibrium | Static equilibrium and elasticity | torque, free-body-diagrams`,
      },
      {
        folder: '06-gravitation-oscillations',
        title: 'Gravitation and oscillations',
        description: 'Universal gravitation, orbits and escape speed, simple harmonic motion, pendulums, damping and resonance.',
        topics: `
universal-gravitation | Newton's law of universal gravitation | newtons-laws
gravitational-energy | Gravitational potential energy and escape speed | universal-gravitation, potential-energy, calc2.improper-integrals
orbits-kepler | Orbits and Kepler's laws | gravitational-energy, circular-dynamics, angular-momentum
simple-harmonic-motion | Simple harmonic motion | energy-conservation, calc1.trig-derivatives
shm-energy-pendulums | Energy in simple harmonic motion and pendulums | simple-harmonic-motion, moment-of-inertia
damped-driven-oscillations | Damped and driven oscillations and resonance | simple-harmonic-motion, calc2.de-modeling`,
      },
      {
        folder: '07-fluids-waves',
        title: 'Fluids and waves',
        description: 'Pressure and buoyancy, Bernoulli, traveling and standing waves, sound and the Doppler effect.',
        topics: `
fluid-statics | Pressure, Pascal's principle and buoyancy | newtons-laws, calc2.hydrostatic-force
fluid-dynamics | Continuity and Bernoulli's equation | fluid-statics, energy-conservation
traveling-waves | Traveling waves and the wave equation | simple-harmonic-motion, calc1.chain-rule
wave-energy-superposition | Wave energy, interference and standing waves | traveling-waves
sound-doppler | Sound, decibels and the Doppler effect | wave-energy-superposition, precalc.log-properties`,
      },
    ],
  },
  {
    id: 'physics2',
    title: 'Analytical Physics II (calculus-based electricity, magnetism and optics)',
    shortTitle: 'Physics 2',
    description: 'Calculus-based electricity and magnetism, circuits, electromagnetic waves and optics at the level of OpenStax University Physics Vols. 2 and 3.',
    color: '#8AE0FF',
    order: 11,
    status: 'active',
    units: [
      {
        folder: '01-electric-fields',
        title: 'Electric charge and fields',
        description: "Coulomb's law, fields of point charges and continuous distributions, dipoles, flux and Gauss's law.",
        flags: ['important-ee'],
        topics: `
electric-charge | Electric charge and Coulomb's law | physics1.vectors, physics1.newtons-laws
electric-field | The electric field | electric-charge
continuous-charge | Fields of continuous charge distributions | electric-field, calc2.trig-substitution
field-lines-dipoles | Field lines, dipoles and charges moving in fields | electric-field, physics1.projectile-motion
electric-flux | Electric flux | electric-field
gauss-law | Gauss's law | electric-flux`,
      },
      {
        folder: '02-potential-capacitance',
        title: 'Electric potential and capacitance',
        description: 'Potential energy and potential, field from potential, capacitors, stored energy and dielectrics.',
        flags: ['important-ee'],
        topics: `
electric-potential-energy | Electric potential energy | electric-charge, physics1.potential-energy
electric-potential | Electric potential | electric-potential-energy, continuous-charge
field-from-potential | The field from the potential and equipotentials | electric-potential, calc1.chain-rule
capacitance | Capacitors and capacitance | gauss-law, electric-potential
capacitor-combinations-energy | Capacitor combinations and stored energy | capacitance
dielectrics | Dielectrics | capacitor-combinations-energy`,
      },
      {
        folder: '03-current-circuits',
        title: 'Current and DC circuits',
        description: "Current, resistance, power, EMF, resistor networks, Kirchhoff's rules and RC circuits.",
        flags: ['important-ee'],
        topics: `
current-resistance | Current, resistivity and Ohm's law | electric-potential
power-emf | Electrical power, EMF and internal resistance | current-resistance
resistor-networks | Series and parallel resistor networks | power-emf
kirchhoff | Kirchhoff's rules | resistor-networks, precalc.cramers-rule
rc-circuits | RC circuits | kirchhoff, capacitor-combinations-energy, calc2.linear-first-order`,
      },
      {
        folder: '04-magnetism',
        title: 'Magnetic fields and forces',
        description: "Magnetic force on charges and currents, particle orbits, motors, the Biot-Savart law and Ampère's law.",
        flags: ['important-ee'],
        topics: `
magnetic-force | Magnetic force on moving charges | electric-field, physics1.torque, physics1.circular-dynamics
charged-particle-motion | Motion of charged particles in magnetic fields | magnetic-force
force-on-current | Forces and torques on currents and motors | magnetic-force
biot-savart | The Biot-Savart law | force-on-current, continuous-charge
amperes-law | Ampère's law, solenoids and toroids | biot-savart`,
      },
      {
        folder: '05-induction',
        title: 'Electromagnetic induction and inductance',
        description: "Faraday's and Lenz's laws, motional EMF, induced fields, inductance, RL, LC and RLC circuits.",
        flags: ['important-ee'],
        topics: `
faraday-lenz | Faraday's law and Lenz's law | amperes-law, electric-flux
motional-emf | Motional EMF and generators | faraday-lenz
induced-fields-eddy | Induced electric fields and eddy currents | faraday-lenz
inductance | Mutual inductance and self-inductance | faraday-lenz
rl-circuits | RL circuits and magnetic energy | inductance, rc-circuits
lc-rlc-circuits | LC oscillations and RLC circuits | rl-circuits, physics1.damped-driven-oscillations`,
      },
      {
        folder: '06-ac-em-waves',
        title: 'AC circuits and electromagnetic waves',
        description: "Reactance and phasors, resonance and AC power, transformers, Maxwell's equations and EM waves.",
        flags: ['important-ee'],
        topics: `
ac-circuits | AC sources, reactance and phasors | lc-rlc-circuits, precalc.complex-polar-form
rlc-resonance-power | Series RLC circuits, resonance and AC power | ac-circuits
transformers | Transformers and power transmission | ac-circuits, inductance
maxwell-em-waves | Maxwell's equations and electromagnetic waves | induced-fields-eddy, physics1.traveling-waves
em-energy-momentum | Energy, intensity and radiation pressure of EM waves | maxwell-em-waves`,
      },
      {
        folder: '07-optics',
        title: 'Optics',
        description: 'Reflection and refraction, polarization, mirrors and lenses, optical instruments, interference and diffraction.',
        topics: `
reflection-refraction | Reflection, refraction and total internal reflection | maxwell-em-waves
polarization | Polarization | maxwell-em-waves
mirrors-lenses | Mirrors and thin lenses | reflection-refraction
optical-instruments | Optical instruments | mirrors-lenses
interference | Interference: double slits and thin films | reflection-refraction, physics1.wave-energy-superposition
diffraction | Diffraction: single slits, gratings and resolution | interference`,
      },
    ],
  },
];

export interface ParsedTopic {
  slug: string;
  title: string;
  prerequisites: string[];
}

export function parseTopics(courseId: string, block: string): ParsedTopic[] {
  return block
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [slug = '', title = '', prereqs = ''] = line.split('|').map((s) => s.trim());
      return {
        slug,
        title,
        prerequisites: prereqs
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p) => (p.includes('.') ? p : `${courseId}.${p}`)),
      };
    });
}
