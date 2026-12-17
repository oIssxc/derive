#!/usr/bin/env python3
"""
verify_math.py: machine-check every practice problem in content/ with SymPy.

    npm run verify:math                 # check everything
    npm run verify:math -- --only ibp   # problems whose id contains "ibp"
    npm run verify:math -- -v           # print every problem as it is checked

What is checked
---------------
1. Every problem's `verify` block (see TYPES below). Integrals are checked by
   differentiating the stated antiderivative; definite and improper integrals
   numerically; ODE solutions by substitution; and so on.
2. Every walkthrough step that carries an `expr` (the state of the problem
   after that step) must be equivalent to the problem's target: for an
   antiderivative problem, d/dx(expr) must equal the integrand, even while the
   expression still contains unevaluated integrals such as
   `x*exp(x) - Integral(exp(x), x)` or integrals in a substituted variable
   (declare it with `sub: {u: "x**2 + 1"}`). For value problems, expr must
   evaluate to the stated value. Steps may also carry a standalone `check`
   block of any verify type.
3. Best-effort LaTeX cross-check: the displayed final answer (LaTeX) is parsed
   and compared with the verified answer, so a typo in what you *see* is caught
   even when the SymPy string is right. Answers the LaTeX parser cannot read are
   counted as "not cross-checked"; they are not failures.

Problems marked `verify: {type: manual, reason: ...}` are listed in the report
with their justification. Any failure makes the script exit with status 1.
"""
from __future__ import annotations

import argparse
import glob
import math
import multiprocessing as mp
import os
import random
import re
import signal
import sys
import traceback
from dataclasses import dataclass, field
from typing import Any, Callable

try:
    import yaml
    import sympy as sp
    import mpmath
    from sympy.parsing.sympy_parser import (
        convert_xor,
        parse_expr,
        standard_transformations,
    )
except ImportError as exc:  # pragma: no cover
    print(f"verify:math needs Python packages from requirements-dev.txt ({exc}).")
    print("Install them with:  python3 -m pip install -r requirements-dev.txt")
    sys.exit(2)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CONTENT = os.path.join(ROOT, "content", "courses")
TIMEOUT_S = int(os.environ.get("VERIFY_TIMEOUT", "90"))
mpmath.mp.dps = 30

# --------------------------------------------------------------------------- parsing

TRANSFORMS = standard_transformations + (convert_xor,)

_FUNCS: dict[str, Any] = {
    "ln": sp.log,
    "log": sp.log,
    "exp": sp.exp,
    "sqrt": sp.sqrt,
    "cbrt": sp.cbrt,
    "Abs": sp.Abs,
    "abs": sp.Abs,
    "sin": sp.sin, "cos": sp.cos, "tan": sp.tan, "sec": sp.sec, "csc": sp.csc, "cot": sp.cot,
    "asin": sp.asin, "acos": sp.acos, "atan": sp.atan, "asec": sp.asec, "acsc": sp.acsc, "acot": sp.acot,
    "arcsin": sp.asin, "arccos": sp.acos, "arctan": sp.atan, "arcsec": sp.asec,
    "sinh": sp.sinh, "cosh": sp.cosh, "tanh": sp.tanh, "sech": sp.sech, "csch": sp.csch, "coth": sp.coth,
    "asinh": sp.asinh, "acosh": sp.acosh, "atanh": sp.atanh,
    "Heaviside": sp.Heaviside, "DiracDelta": sp.DiracDelta,
    "Integral": sp.Integral, "Derivative": sp.Derivative, "Limit": sp.Limit, "Sum": sp.Sum,
    "Piecewise": sp.Piecewise, "True": sp.true, "False": sp.false, "Min": sp.Min, "Max": sp.Max,
    "floor": sp.floor, "ceiling": sp.ceiling, "sign": sp.sign,
    "erf": sp.erf, "erfc": sp.erfc, "gamma": sp.gamma, "Si": sp.Si,
    "besselj": sp.besselj, "bessely": sp.bessely, "besseli": sp.besseli, "legendre": sp.legendre,
    "Eq": sp.Eq, "Matrix": sp.Matrix, "Rational": sp.Rational, "factorial": sp.factorial,
    "binomial": sp.binomial, "floor": sp.floor, "ceiling": sp.ceiling, "Max": sp.Max, "Min": sp.Min,
    "pi": sp.pi, "E": sp.E, "I": sp.I, "oo": sp.oo,
    "re": sp.re, "im": sp.im, "arg": sp.arg, "conjugate": sp.conjugate,
    "Interval": sp.Interval, "atan2": sp.atan2, "Union": sp.Union, "FiniteSet": sp.FiniteSet, "EmptySet": sp.S.EmptySet,
}

# Probability distributions (Phi, tinv, chi2inv, binomcdf, ...): see stats_funcs.py
from stats_funcs import FUNCS as _STATS_FUNCS  # noqa: E402

_FUNCS.update(_STATS_FUNCS)

_symbol_cache: dict[str, sp.Symbol] = {}


def sym(name: str) -> sp.Symbol:
    if name not in _symbol_cache:
        _symbol_cache[name] = sp.Symbol(name, real=True)
    return _symbol_cache[name]


class _Locals(dict):
    """parse_expr local dict: known functions/constants, every other name is a real Symbol."""

    def __missing__(self, key: str):  # pragma: no cover - parse_expr checks `in` first
        return sym(key)


def P(s: Any) -> sp.Expr:
    """Parse a SymPy expression string (or number) from YAML."""
    if isinstance(s, (int, float)):
        return sp.nsimplify(s) if isinstance(s, float) else sp.Integer(s)
    if not isinstance(s, str):
        raise ValueError(f"expected an expression string, got {type(s).__name__}: {s!r}")
    text = s.strip()
    if text in ("oo", "inf", "infinity"):
        return sp.oo
    if text in ("-oo", "-inf"):
        return -sp.oo
    names = set(re.findall(r"[A-Za-z_][A-Za-z_0-9]*", text))
    local = dict(_FUNCS)
    for n in names:
        if n not in local:
            local[n] = sym(n)
    if "e" in names and "e" not in _FUNCS:
        local["e"] = sp.E  # `e` always means Euler's number
    return parse_expr(text, local_dict=local, transformations=TRANSFORMS, evaluate=True)


# --------------------------------------------------------------------------- results


class VerifyError(Exception):
    pass


@dataclass
class ProblemResult:
    id: str
    file: str
    ok: bool = True
    manual: str | None = None
    messages: list[str] = field(default_factory=list)
    steps_checked: int = 0
    latex: str = "skipped"  # "ok" | "skipped" | "unparsed"
    vtype: str = ""

    def fail(self, msg: str) -> None:
        self.ok = False
        self.messages.append(msg)


# --------------------------------------------------------------------------- physics (units): see physics_units.py


def V_quantity(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Physics with units: see scripts/physics_units.py."""
    import physics_units as pu

    require(b, "expr", "answer")
    given_spec = b.get("given") or {}
    if not isinstance(given_spec, dict):
        raise VerifyError("`given` must be a mapping like {m: '2 kg'}")
    try:
        given = {sym(str(k)): pu.parse_quantity(v, P) for k, v in given_spec.items()}
        want = pu.parse_quantity(b["answer"], P)
        tol, abs_tol = b.get("tol"), b.get("absTol")

        def evaluate(e: sp.Expr) -> sp.Expr:
            return pu.substitute(e, given, sym)

        pu.compare(evaluate(P(b["expr"])), want, tol, abs_tol)
    except pu.UnitError as e:
        raise VerifyError(str(e)) from None

    def step(e: sp.Expr, ssub: dict) -> None:
        try:
            pu.compare(evaluate(e.subs(ssub) if ssub else e), want, tol, abs_tol, "step: ")
        except pu.UnitError as err:
            raise VerifyError(str(err)) from None

    return step


def inherited_given(b: dict) -> dict:
    """The `given` of a quantity block (merged over multi parts), for step checks to inherit."""
    if not isinstance(b, dict):
        return {}
    if b.get("type") == "multi":
        out: dict = {}
        for p in b.get("parts") or []:
            out.update(inherited_given(p))
        return out
    return dict(b.get("given") or {}) if b.get("type") == "quantity" else {}


def with_given(check: dict, given: dict) -> dict:
    if not isinstance(check, dict) or not given:
        return check
    if check.get("type") == "quantity":
        return {**check, "given": {**given, **(check.get("given") or {})}}
    if check.get("type") == "multi":
        return {**check, "parts": [with_given(p, given) for p in check.get("parts") or []]}
    return check


def quantity_cross_check(problem: dict, res: "ProblemResult") -> None:
    """Displayed physics answer ('$44.6$ m', '$2.5\\times10^{4}\\ \\text{N}$') vs the verified one."""
    import physics_units as pu

    b = problem.get("verify") or {}
    shown = pu.displayed_quantity(str(problem.get("answer", "")), P)
    if shown is None:
        res.latex = "unparsed"
        return
    try:
        pu.compare(shown, pu.parse_quantity(b["answer"], P), b.get("tol"), b.get("absTol"))
        res.latex = "ok"
    except pu.UnitError as e:
        res.fail(f"displayed answer does not match the verified answer: {e}")


# --------------------------------------------------------------------------- numerics

REL_TOL = 1e-8


def is_real_finite(v: Any) -> bool:
    try:
        c = complex(v)
    except (TypeError, ValueError):
        return False
    return math.isfinite(c.real) and math.isfinite(c.imag) and abs(c.imag) <= 1e-9 * max(1.0, abs(c.real))


def num(expr: sp.Expr, subs: dict | None = None) -> complex | None:
    try:
        e = expr.subs(subs) if subs else expr
        v = sp.N(e, 30)
        if v.has(sp.Integral, sp.Limit, sp.Sum, sp.Derivative):
            v = sp.N(v.doit(), 30)
        c = complex(v)
        return c
    except (TypeError, ValueError, ZeroDivisionError, OverflowError, AttributeError):
        return None
    except Exception:
        return None


def close(a: complex, b: complex, tol: float | str | None = None) -> bool:
    if tol is not None:
        return abs(a - b) <= float(tol)  # YAML 1.1 reads `1e-9` as a string
    return abs(a - b) <= REL_TOL * max(1.0, abs(a), abs(b))


def sample_points(vars_: list[sp.Symbol], domain: dict[sp.Symbol, tuple[float, float]], n: int = 9, seed: int = 7):
    rng = random.Random(seed)
    pts = []
    for _ in range(n):
        pts.append({v: sp.Float(rng.uniform(*domain[v]), 30) for v in vars_})
    return pts


def parse_domain(spec: Any, vars_: list[sp.Symbol]) -> dict[sp.Symbol, tuple[float, float]]:
    """domain: [lo, hi] (applies to every variable) or {x: [lo, hi], t: [..]}."""
    default = (0.15, 0.95)
    out = {v: default for v in vars_}
    if spec is None:
        return out
    if isinstance(spec, (list, tuple)):
        lo, hi = float(P(spec[0])), float(P(spec[1]))
        return {v: (lo, hi) for v in vars_}
    if isinstance(spec, dict):
        for k, rng in spec.items():
            out[sym(str(k))] = (float(P(rng[0])), float(P(rng[1])))
        return out
    raise VerifyError(f"bad domain {spec!r}")


def equivalent(a: sp.Expr, b: sp.Expr, vars_: list[sp.Symbol], domain: dict, mod_constant: bool = False, what: str = "") -> None:
    """Raise VerifyError unless a ≡ b (optionally up to an additive constant)."""
    diff = sp.expand(a - b) if not a.has(sp.Integral) else a - b
    try:
        s = sp.simplify(diff)
        if s == 0:
            return
        if mod_constant and not (s.free_symbols & set(vars_)):
            return
    except Exception:
        pass
    pts = sample_points(vars_, domain) if vars_ else [{}]
    values = []
    for p in pts:
        va, vb = num(a, p), num(b, p)
        if va is None or vb is None or not is_real_finite(va) or not is_real_finite(vb):
            continue
        values.append((va.real, vb.real, p))
    if len(values) < (3 if vars_ else 1):
        raise VerifyError(
            f"{what}could not evaluate at enough real points in the domain {domain_str(domain)}; "
            "set `domain: [lo, hi]` to an interval where the expression is real"
        )
    if mod_constant:
        offsets = [va - vb for va, vb, _ in values]
        ref = offsets[0]
        for (va, vb, p), off in zip(values, offsets):
            if not close(off, ref):
                raise VerifyError(f"{what}differ by a non-constant amount: at {fmt_pt(p)} {va:.12g} vs {vb:.12g}")
        return
    for va, vb, p in values:
        if not close(va, vb):
            raise VerifyError(f"{what}not equal: at {fmt_pt(p)} got {va:.12g} vs {vb:.12g}")


def fmt_pt(p: dict) -> str:
    return ", ".join(f"{k}={float(v):.4g}" for k, v in p.items())


def domain_str(d: dict) -> str:
    return ", ".join(f"{k}∈[{lo:g},{hi:g}]" for k, (lo, hi) in d.items())


def value_of(expr: sp.Expr) -> complex | None:
    """Numeric value of a closed expression that may contain Integral/Limit/Sum."""
    if expr in (sp.oo, -sp.oo, sp.zoo):
        return None
    v = num(expr)
    if v is not None:
        return v
    try:
        return complex(sp.N(expr.doit(), 30))
    except Exception:
        return None


def is_infinite(e: sp.Expr) -> bool:
    return e in (sp.oo, -sp.oo, sp.zoo) or (getattr(e, "is_infinite", False) is True)


def check_value(expr: sp.Expr, target: sp.Expr, tol: float | str | None, what: str) -> None:
    if tol is not None:
        tol = float(tol)  # YAML 1.1 reads `1e-9` (no dot) as a string
    if is_infinite(target):
        got = expr
        if not is_infinite(got):
            try:
                got = expr.doit()
            except Exception:
                pass
        if got != target:
            raise VerifyError(f"{what}expected {target}, got {got}")
        return
    params = sorted((sp.sympify(expr).free_symbols | sp.sympify(target).free_symbols), key=str)
    if params:
        # A value in terms of parameters (a limit equal to T, or 6x - 1): compare at several
        # positive parameter values, where physical constants and lengths live.
        for vals in ((0.7, 1.3, 2.1, 0.45), (1.9, 0.6, 1.1, 2.7), (3.3, 2.2, 0.8, 1.6)):
            sub = {p: sp.Float(vals[i % len(vals)]) for i, p in enumerate(params)}
            check_value(sp.sympify(expr).subs(sub), sp.sympify(target).subs(sub), tol, what)
        return
    a, b = value_of(expr), value_of(target)
    if a is None:
        raise VerifyError(f"{what}could not evaluate {expr}")
    if b is None:
        raise VerifyError(f"{what}could not evaluate target {target}")
    if not close(a, b, tol):
        raise VerifyError(f"{what}value {a.real:.12g} does not match {b.real:.12g}" + (f" (tol {tol})" if tol else ""))


# --------------------------------------------------------------------------- integrals in step expressions

_F_COUNTER = [0]


def _antiderivative_function(h: sp.Expr, t: sp.Symbol):
    """An undefined function F with F'(arg) = h(arg). Lets d/dx see through unevaluated integrals."""
    _F_COUNTER[0] += 1
    name = f"F{_F_COUNTER[0]}"

    def fdiff(self, argindex=1):
        return h.subs(t, self.args[0])

    return type(name, (sp.Function,), {"fdiff": fdiff})


def d_dx(expr: sp.Expr, x: sp.Symbol, sub: dict[sp.Symbol, sp.Expr]) -> sp.Expr:
    """d/dx of expr, where indefinite Integrals become antiderivative functions and other variables follow `sub`."""
    reps = {}
    for integ in expr.atoms(sp.Integral):
        lims = integ.limits
        if len(lims) != 1 or len(lims[0]) != 1:
            continue  # definite or multiple integral: handled by sympy itself
        t = lims[0][0]
        F = _antiderivative_function(integ.function, t)
        reps[integ] = F(t)
    e = expr.xreplace(reps)
    if sub:
        e = e.subs(sub)
    return sp.diff(e, x)


def parse_sub(spec: Any) -> dict[sp.Symbol, sp.Expr]:
    if not spec:
        return {}
    if not isinstance(spec, dict):
        raise VerifyError("`sub` must be a mapping like {u: \"x**2 + 1\"}")
    return {sym(str(k)): P(v) for k, v in spec.items()}


# --------------------------------------------------------------------------- verify types


def require(block: dict, *keys: str) -> None:
    missing = [k for k in keys if k not in block]
    if missing:
        raise VerifyError(f"verify type '{block.get('type')}' needs field(s): {', '.join(missing)}")


def V_antiderivative(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "var", "integrand", "answer")
    x = sym(b["var"])
    f = P(b["integrand"])
    F = P(b["answer"])
    sub = parse_sub(b.get("sub"))
    dom = parse_domain(b.get("domain"), [x])
    equivalent(d_dx(F, x, sub), f, [x], dom, what="d/dx(answer) vs integrand: ")

    def step(expr: sp.Expr, ssub: dict) -> None:
        equivalent(d_dx(expr, x, {**sub, **ssub}), f, [x], dom, what="d/dx(step) vs integrand: ")

    return step


def _breakpoints(f: sp.Expr, x: sp.Symbol, a: Any, c: Any) -> list[float]:
    """Interior points where a Piecewise / Heaviside / Abs / sign / floor integrand may jump or kink."""
    cands: set[float] = set()
    args: list[sp.Expr] = []
    for pw in f.atoms(sp.Piecewise):
        for _, cond in pw.args:
            for rel in cond.atoms(sp.core.relational.Relational):
                args.append(rel.lhs - rel.rhs)
    for fn in (sp.Heaviside, sp.Abs, sp.sign, sp.floor, sp.ceiling, sp.DiracDelta):
        for at in f.atoms(fn):
            args.append(at.args[0])
    for g in args:
        try:
            for r in sp.solve(g, x):
                v = complex(sp.N(r))
                if abs(v.imag) < 1e-12:
                    cands.add(float(v.real))
        except Exception:
            continue
    lo, hi = float(a), float(c)
    return sorted(q for q in cands if lo < q < hi)


def _definite_numeric(f: sp.Expr, x: sp.Symbol, lo: sp.Expr, hi: sp.Expr) -> complex:
    fl = sp.lambdify(x, f, modules="mpmath")
    a = mpmath.mpf(-mpmath.inf) if lo == -sp.oo else mpmath.mpf(sp.N(lo, 30))
    c = mpmath.mpf(mpmath.inf) if hi == sp.oo else mpmath.mpf(sp.N(hi, 30))
    # Break infinite ranges into geometrically growing pieces: slowly decaying tails such as
    # 1/(x ln^2 x) are badly underestimated by a single tanh-sinh pass over [a, inf].
    pts = [a, c]
    if not mpmath.isinf(a) and not mpmath.isinf(c):
        pts = [a] + [mpmath.mpf(q) for q in _breakpoints(f, x, a, c)] + [c]
    if mpmath.isinf(c) and not mpmath.isinf(a):
        pts = [a] + [a + mpmath.mpf(10) ** k for k in range(0, 13)] + [c]
    elif mpmath.isinf(a) and not mpmath.isinf(c):
        pts = [a] + [c - mpmath.mpf(10) ** k for k in range(12, -1, -1)] + [c]
    val = mpmath.quad(lambda s: fl(s), pts, maxdegree=10)
    return complex(val)


def _definite_symbolic(f: sp.Expr, x: sp.Symbol, lo: sp.Expr, hi: sp.Expr) -> complex | None:
    """Exact value via SymPy when it can find one (used to confirm a numeric near-miss)."""
    try:
        res = sp.integrate(f, (x, lo, hi))
    except Exception:
        return None
    if res.has(sp.Integral) or is_infinite(res) or res is sp.nan:
        return None
    return value_of(res)


def V_definite(b: dict, improper: bool = False) -> Callable[[sp.Expr, dict], None]:
    require(b, "var", "integrand", "lower", "upper")
    x = sym(b["var"])
    f = P(b["integrand"])
    lo, hi = P(b["lower"]), P(b["upper"])
    tol = b.get("tol")
    diverges = bool(b.get("diverges", False))
    if diverges:
        if not improper:
            raise VerifyError("`diverges: true` is only allowed on type: improper")
        res = sp.integrate(f, (x, lo, hi))
        if not (is_infinite(res) or res is sp.nan):
            raise VerifyError(f"stated divergent, but SymPy evaluates the integral to {res}")
        target = res

        def step_div(expr: sp.Expr, ssub: dict) -> None:
            e = expr.subs(ssub) if ssub else expr
            if not e.has(sp.Integral, sp.Limit):
                return  # narrative expressions (e.g. a limit that blows up) are checked as values
            got = e.doit()
            if not (is_infinite(got) or got is sp.nan):
                raise VerifyError(f"step should still diverge, got {got}")

        _ = target
        return step_div
    require(b, "value")
    value = P(b["value"])
    numeric = _definite_numeric(f, x, lo, hi)
    vv = value_of(value)
    if vv is None:
        raise VerifyError(f"could not evaluate stated value {value}")
    if not close(numeric, vv, tol):
        exact = _definite_symbolic(f, x, lo, hi)
        if exact is not None and close(exact, vv, tol):
            numeric = exact
    if not close(numeric, vv, tol):
        raise VerifyError(f"integral ≈ {numeric.real:.12g} but stated value is {vv.real:.12g}")

    def step(expr: sp.Expr, ssub: dict) -> None:
        e = expr.subs(ssub) if ssub else expr
        if e.free_symbols - {x}:
            # Expression still has a free variable (e.g. a limit variable t): skip numeric check
            raise VerifyError(f"step expr has free symbols {e.free_symbols}; use a closed expression or a `check`")
        check_value(e, value, tol, "step: ")

    return step


def V_equal(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "lhs", "rhs")
    lhs, rhs = P(b["lhs"]), P(b["rhs"])
    vars_ = [sym(v) for v in b.get("vars", [])] or sorted((lhs.free_symbols | rhs.free_symbols), key=str)
    dom = parse_domain(b.get("domain"), vars_)
    equivalent(lhs, rhs, vars_, dom, mod_constant=bool(b.get("modConstant")), what="lhs vs rhs: ")

    def step(expr: sp.Expr, ssub: dict) -> None:
        e = expr.subs(ssub) if ssub else expr
        equivalent(e, rhs, vars_, dom, mod_constant=bool(b.get("modConstant")), what="step vs rhs: ")

    return step


def V_value(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "expr", "value")
    expr, value = P(b["expr"]), P(b["value"])
    tol = b.get("tol")
    check_value(expr, value, tol, "")

    def step(e: sp.Expr, ssub: dict) -> None:
        check_value(e.subs(ssub) if ssub else e, value, tol, "step: ")

    return step


def V_derivative(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "var", "f", "answer")
    x = sym(b["var"])
    f, ans = P(b["f"]), P(b["answer"])
    order = int(b.get("order", 1))
    if "at" in b:
        # answer is the number f^(order)(at)
        val = sp.diff(f, x, order).subs(x, P(b["at"]))
        check_value(val, ans, b.get("tol"), "derivative at point: ")
        return lambda e, s: check_value(e.subs(s) if s else e, ans, b.get("tol"), "step: ")
    vars_ = sorted(f.free_symbols | ans.free_symbols, key=str) or [x]
    dom = parse_domain(b.get("domain"), vars_)
    equivalent(sp.diff(f, x, order), ans, vars_, dom, what="derivative: ")

    def step(e: sp.Expr, ssub: dict) -> None:
        equivalent(e.subs(ssub) if ssub else e, ans, vars_, dom, what="step: ")

    return step


def _branch_near(expr: sp.Expr, x: sp.Symbol, to: sp.Expr, d: str) -> sp.Expr:
    """Replace each Piecewise by the branch that is active just to the left/right of `to`.
    SymPy's limit() mishandles Piecewise at a breakpoint, so pick the branch first."""
    if not expr.has(sp.Piecewise) or is_infinite(to):
        return expr
    eps = sp.Rational(1, 10**9)
    probe = to - eps if d == "-" else to + eps

    def pick(pw: sp.Piecewise) -> sp.Expr:
        for e, cond in pw.args:
            if bool(cond.subs(x, probe)):
                return e
        raise VerifyError(f"no Piecewise branch is active near {to}{d}")

    return expr.replace(lambda n: isinstance(n, sp.Piecewise), pick)


def one_sided_limit(expr: sp.Expr, x: sp.Symbol, to: sp.Expr, d: str) -> sp.Expr:
    return sp.limit(_branch_near(expr, x, to, d), x, to, dir=d)


def V_limit(b: dict) -> Callable[[sp.Expr, dict], None]:
    if b.get("dne"):
        # Two-sided limit that does not exist: one-sided limits differ, or oscillation.
        require(b, "var", "expr", "to")
        x = sym(b["var"])
        expr, to = P(b["expr"]), P(b["to"])
        left = one_sided_limit(expr, x, to, "-")
        right = one_sided_limit(expr, x, to, "+")
        osc = any(isinstance(v, sp.AccumBounds) or v is sp.nan for v in (left, right))
        if not osc and left == right:
            raise VerifyError(f"stated DNE, but both one-sided limits equal {left}")
        for side, want in (("left", b.get("left")), ("right", b.get("right"))):
            if want is not None:
                got = left if side == "left" else right
                wv = P(want)
                if is_infinite(wv) or is_infinite(got):
                    if got != wv:
                        raise VerifyError(f"{side} limit is {got}, stated {wv}")
                else:
                    check_value(got, wv, b.get("tol"), f"{side} limit: ")

        def step_dne(e: sp.Expr, ssub: dict) -> None:
            raise VerifyError("step expr on a DNE limit: use a `check` block instead")

        return step_dne
    require(b, "var", "expr", "to", "value")
    x = sym(b["var"])
    expr, to, value = P(b["expr"]), P(b["to"]), P(b["value"])
    if expr.has(sp.Sum):
        # Riemann sums: evaluate the finite sum in closed form first (needs an integer index).
        n_int = sp.Symbol(b["var"], integer=True, positive=True)
        expr = sp.simplify(expr.subs(x, n_int).doit()).subs(n_int, x)
    d = b.get("dir", "+-")
    if d in ("+", "-"):
        got = one_sided_limit(expr, x, to, d)
    elif expr.has(sp.Piecewise) and not is_infinite(to):
        lft, rgt = one_sided_limit(expr, x, to, "-"), one_sided_limit(expr, x, to, "+")
        if lft != rgt and not (value_of(lft) is not None and value_of(rgt) is not None and close(value_of(lft), value_of(rgt), None)):
            raise VerifyError(f"one-sided limits differ ({lft} vs {rgt}); the two-sided limit does not exist")
        got = lft
    else:
        got = sp.limit(expr, x, to)
    if is_infinite(value) or is_infinite(got):
        if got != value:
            raise VerifyError(f"limit is {got}, stated {value}")
    else:
        check_value(got, value, b.get("tol"), "limit: ")

    def step(e: sp.Expr, ssub: dict) -> None:
        check_value(e.subs(ssub) if ssub else e, value, b.get("tol"), "step: ")

    return step


def V_series_sum(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "term", "index", "start")
    n = sym(b["index"])
    term = P(b["term"])
    start = P(b["start"])
    if b.get("diverges"):
        conv = sp.Sum(term, (n, start, sp.oo)).is_convergent()
        if conv not in (False, sp.false):
            raise VerifyError(f"stated divergent but SymPy says convergent={conv}")
        return lambda e, s: None
    require(b, "value")
    value = P(b["value"])
    n_int = sp.Symbol(b["index"], integer=True)
    s = sp.summation(term.subs(n, n_int), (n_int, start, sp.oo))
    if s.has(sp.Sum) or s.has(sp.nan) or s is sp.nan:
        sv = complex(mpmath.nsum(sp.lambdify(n, term, "mpmath"), [int(start), mpmath.inf]))
    else:
        sv = value_of(s)
    check_value(sp.Float(sv.real, 30) if isinstance(sv, complex) else s, value, b.get("tol"), "series sum: ")
    return lambda e, ss: check_value(e, value, b.get("tol"), "step: ")


def V_series_converges(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "term", "index", "start", "converges")
    n = sym(b["index"])
    n_pos = sp.Symbol(b["index"], integer=True, positive=True)
    term = P(b["term"]).subs(n, n_pos)
    start = P(b["start"])
    conv = sp.Sum(term, (n_pos, start, sp.oo)).is_convergent()
    if conv is None:
        raise VerifyError("SymPy could not decide convergence; mark this problem manual with a reason")
    if bool(conv) != bool(b["converges"]):
        raise VerifyError(f"stated converges={b['converges']} but SymPy says {conv}")
    if "absolutely" in b:
        aconv = sp.Sum(sp.Abs(term), (n_pos, start, sp.oo)).is_convergent()
        if aconv is None:
            raise VerifyError("SymPy could not decide absolute convergence")
        if bool(aconv) != bool(b["absolutely"]):
            raise VerifyError(f"stated absolutely={b['absolutely']} but SymPy says {aconv}")
    return lambda e, s: None


def _parse_ics(spec: Any) -> list[tuple[int, sp.Expr, sp.Expr]]:
    """{"y(0)": 1, "y'(0)": -2}  ->  [(order, x0, value)]"""
    out = []
    for k, v in (spec or {}).items():
        m = re.fullmatch(r"\s*[A-Za-z]+('*)\(\s*([^)]+)\s*\)\s*", str(k))
        if not m:
            raise VerifyError(f"bad initial condition key {k!r}; write like y(0) or y'(0)")
        out.append((len(m.group(1)), P(m.group(2)), P(v)))
    return out


def V_ode(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "var", "func", "ode", "solution")
    x = sym(b["var"])
    yf = sp.Function(b["func"])
    yname = b["func"]
    # ode: "y'' + 4*y = 0" written with y, yp (y'), ypp (y'') or Derivative(y(x), x)
    # y'' -> ypp and y' -> yp for any function name (T'' -> Tpp, Q' -> Qp)
    pre = r"(?<![A-Za-z_])" + re.escape(yname)
    raw = re.sub(pre + "'''", yname + "ppp", str(b["ode"]))
    raw = re.sub(pre + "''", yname + "pp", raw)
    raw = re.sub(pre + "'", yname + "p", raw)
    if "=" in raw and "==" not in raw and not raw.strip().startswith("Eq("):
        lhs_s, rhs_s = raw.split("=", 1)
        ode = P(lhs_s) - P(rhs_s)
    else:
        ode = P(raw)
    sol = P(b["solution"])
    ysym = sym(yname)
    derivs = {sym(yname + "p"): sp.diff(sol, x), sym(yname + "pp"): sp.diff(sol, x, 2), sym(yname + "ppp"): sp.diff(sol, x, 3)}
    resid = ode.subs(derivs).subs(ysym, sol)
    resid = resid.subs(yf(x), sol).doit()
    free = sorted(resid.free_symbols, key=str)
    dom = parse_domain(b.get("domain"), free) if free else {}
    equivalent(resid, sp.Integer(0), free, dom, what="ODE residual: ")
    for order, x0, val in _parse_ics(b.get("ics")):
        got = sp.diff(sol, x, order).subs(x, x0)
        check_value(sp.simplify(got), val, None, f"initial condition y{'′' * order}({x0}): ")
    sfree = sorted(sol.free_symbols, key=str)
    sdom = parse_domain(b.get("domain"), sfree)
    return lambda e, s: equivalent(e.subs(s) if s else e, sol, sfree, sdom, what="step vs solution: ")


def V_euler(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Euler's method for y' = rhs(x, y): n steps of size h from (x0, y0) must land on `value`."""
    require(b, "var", "rhs", "x0", "y0", "h", "n", "value")
    x = sym(b["var"])
    y = sym(b.get("func", "y"))
    rhs = P(b["rhs"])
    xk, yk = P(b["x0"]), P(b["y0"])
    h = sp.nsimplify(P(b["h"]), rational=True)
    n = int(b["n"])
    if n < 1 or n > 1000:
        raise VerifyError("euler: n must be between 1 and 1000")
    for _ in range(n):
        yk = sp.expand(yk + h * rhs.subs({x: xk, y: yk}))
        xk = xk + h
    tol = b.get("tol")
    check_value(yk, P(b["value"]), tol, f"Euler y after {n} steps: ")
    return lambda e, s: check_value(e.subs(s) if s else e, yk, tol, "step vs Euler value: ")


def _laplace(f: sp.Expr, t: sp.Symbol, s: sp.Symbol) -> sp.Expr:
    return sp.laplace_transform(f, t, s, noconds=True)


def V_laplace(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "t", "s", "f", "F")
    t, s = sym(b["t"]), sym(b["s"])
    f, F = P(b["f"]), P(b["F"])
    dom = parse_domain(b.get("domain", [3, 9]), [s])
    try:
        got = _laplace(f, t, s)
        equivalent(got, F, [s], dom, what="Laplace transform: ")
    except VerifyError:
        raise
    except Exception:
        # fall back to numeric integration at sample s values
        for sv in (3.5, 5.0, 7.25):
            val = _definite_numeric((f * sp.exp(-s * t)).subs(s, sv), t, sp.Integer(0), sp.oo)
            if not close(val, complex(sp.N(F.subs(s, sv)))):
                raise VerifyError(f"L{{f}}({sv}) ≈ {val.real:.10g} but F({sv}) = {complex(sp.N(F.subs(s, sv))).real:.10g}")
    return lambda e, ss: equivalent(e.subs(ss) if ss else e, F, [s], dom, what="step vs F(s): ")


def V_inverse_laplace(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "t", "s", "F", "f")
    t, s = sym(b["t"]), sym(b["s"])
    f, F = P(b["f"]), P(b["F"])
    V_laplace({"t": b["t"], "s": b["s"], "f": b["f"], "F": b["F"], "domain": b.get("domain", [3, 9])})
    tdom = parse_domain(b.get("tdomain", [0.1, 4]), [t])
    sdom = parse_domain(b.get("domain", [3, 9]), [s])

    def step(e: sp.Expr, ss: dict) -> None:
        e = e.subs(ss) if ss else e
        if s in e.free_symbols:
            equivalent(e, F, [s], sdom, what="step vs F(s): ")
        else:
            equivalent(e, f, [t], tdom, what="step vs f(t): ")

    return step


def V_eigen(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "matrix", "eigenvalues")
    A = sp.Matrix([[P(c) for c in row] for row in b["matrix"]])
    stated = sorted([sp.nsimplify(P(v)) for v in b["eigenvalues"]], key=lambda z: (sp.re(z), sp.im(z)))
    actual = []
    for val, mult in A.eigenvals().items():
        actual += [sp.nsimplify(val)] * mult
    actual = sorted(actual, key=lambda z: (sp.re(z), sp.im(z)))
    if len(stated) != len(actual) or any(sp.simplify(a - c) != 0 for a, c in zip(stated, actual)):
        raise VerifyError(f"eigenvalues are {actual}, stated {stated}")
    for vec in b.get("eigenvectors", []) or []:
        lam, v = P(vec["value"]), sp.Matrix([P(c) for c in vec["vector"]])
        if (A * v - lam * v).applyfunc(sp.simplify) != sp.zeros(A.rows, 1):
            raise VerifyError(f"{list(v)} is not an eigenvector for {lam}")
    return lambda e, s: None


def V_partial_fractions(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "var", "expr", "answer")
    x = sym(b["var"])
    e, ans = P(b["expr"]), P(b["answer"])
    dom = parse_domain(b.get("domain", [-3.7, 4.3]), [x])
    equivalent(e, ans, [x], dom, what="decomposition: ")
    # Each term must be a proper fraction (or a polynomial part).
    for term in sp.Add.make_args(sp.expand(ans, deep=False)):
        num_, den = sp.fraction(sp.together(term))
        if den.has(x) and sp.degree(num_, x) >= sp.degree(den, x):
            raise VerifyError(f"term {term} is not a proper fraction")
    return lambda st, ss: equivalent(st.subs(ss) if ss else st, e, [x], dom, what="step vs expression: ")


def V_taylor(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "var", "f", "x0", "order", "polynomial")
    x = sym(b["var"])
    f, x0, order, poly = P(b["f"]), P(b["x0"]), int(b["order"]), P(b["polynomial"])
    series = sp.series(f, x, x0, order + 1).removeO()
    if sp.simplify(sp.expand(series - poly)) != 0:
        raise VerifyError(f"degree-{order} Taylor polynomial is {sp.expand(series)}, stated {poly}")
    dom = parse_domain(b.get("domain"), [x])
    return lambda e, s: equivalent(e.subs(s) if s else e, poly, [x], dom, what="step vs polynomial: ")


def V_interval(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Power series sum term(n, x): checks radius and the behaviour at each endpoint."""
    require(b, "term", "index", "var", "center", "radius")
    n = sp.Symbol(b["index"], integer=True, positive=True)
    x = sym(b["var"])
    term = P(b["term"]).subs(sym(b["index"]), n)
    c, R = P(b["center"]), P(b["radius"])
    ratio = sp.limit(sp.Abs(sp.simplify(term.subs(n, n + 1) / term)), n, sp.oo)
    # ratio = L(x); radius from L(x) = 1
    if ratio == 0:
        actual = sp.oo
    else:
        xs = sp.solve(sp.Eq(ratio.subs(x, c + sym("rr")), 1), sym("rr"))
        pos = [r for r in xs if r.is_positive]
        actual = pos[0] if pos else None
    ok = (actual == sp.oo and R == sp.oo) or (
        actual is not None and actual != sp.oo and R != sp.oo and sp.simplify(actual - R) == 0
    )
    if not ok:
        raise VerifyError(f"radius of convergence is {actual}, stated {R}")
    start = P(b.get("start", 0))
    for key, xe in (("left", c - R), ("right", c + R)):
        if key in b and R != sp.oo:
            conv = sp.Sum(term.subs(x, xe), (n, start, sp.oo)).is_convergent()
            if conv is None:
                raise VerifyError(f"SymPy could not decide convergence at x = {xe}")
            if bool(conv) != bool(b[key]):
                raise VerifyError(f"at x = {xe} the series {'converges' if conv else 'diverges'}, stated {key}={b[key]}")
    return lambda e, s: None


def _rule(method: str, f: sp.Expr, x: sp.Symbol, a: sp.Expr, bnd: sp.Expr, n: int) -> sp.Expr:
    h = (bnd - a) / n
    xs = [a + i * h for i in range(n + 1)]
    fx = [f.subs(x, xi) for xi in xs]
    if method == "left":
        return h * sum(fx[:-1])
    if method == "right":
        return h * sum(fx[1:])
    if method == "midpoint":
        return h * sum(f.subs(x, a + (i + sp.Rational(1, 2)) * h) for i in range(n))
    if method == "trapezoid":
        return h / 2 * (fx[0] + 2 * sum(fx[1:-1]) + fx[-1])
    if method == "simpson":
        if n % 2:
            raise VerifyError("Simpson's rule needs an even n")
        return h / 3 * (fx[0] + fx[-1] + 4 * sum(fx[1:-1:2]) + 2 * sum(fx[2:-1:2]))
    raise VerifyError(f"unknown method {method!r}")


def V_numeric(b: dict) -> Callable[[sp.Expr, dict], None]:
    require(b, "method", "var", "f", "a", "b", "n", "value")
    x = sym(b["var"])
    f, a, bb, n = P(b["f"]), P(b["a"]), P(b["b"]), int(b["n"])
    approx = _rule(b["method"], f, x, a, bb, n)
    tol = float(b.get("tol", 5e-5))
    check_value(approx, P(b["value"]), tol, f"{b['method']} M/T/S value: ")
    return lambda e, s: check_value(e.subs(s) if s else e, P(b["value"]), tol, "step: ")


_ERR = {
    "midpoint": (2, lambda K, a, b, n: K * (b - a) ** 3 / (24 * n**2)),
    "trapezoid": (2, lambda K, a, b, n: K * (b - a) ** 3 / (12 * n**2)),
    "simpson": (4, lambda K, a, b, n: K * (b - a) ** 5 / (180 * n**4)),
}


def V_error_bound(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Fields: method, var, f, a, b, K (your bound on |f^(k)|), and either n + bound, or tol + n_required."""
    require(b, "method", "var", "f", "a", "b", "K")
    x = sym(b["var"])
    f, a, bb, K = P(b["f"]), P(b["a"]), P(b["b"]), P(b["K"])
    k, formula = _ERR[b["method"]]
    dk = sp.lambdify(x, sp.diff(f, x, k), "mpmath")
    af, bf = float(a), float(bb)
    sampled = max(abs(complex(dk(mpmath.mpf(af + (bf - af) * i / 4000)))) for i in range(4001))
    if float(K) + 1e-12 < sampled:
        raise VerifyError(f"K = {K} is not a valid bound: max |f^({k})| on [{a}, {bb}] ≈ {sampled:.8g}")
    if "n_required" in b:
        require(b, "tol")
        tol = float(P(b["tol"]))
        step = 2 if b["method"] == "simpson" else 1
        nreq = step
        while float(formula(K, a, bb, nreq)) > tol:
            nreq += step
        if nreq != int(b["n_required"]):
            raise VerifyError(f"smallest n with error bound ≤ {tol} is {nreq}, stated {b['n_required']}")
    if "bound" in b:
        require(b, "n")
        val = formula(K, a, bb, int(b["n"]))
        check_value(val, P(b["bound"]), float(b.get("boundTol", 1e-9)), "error bound: ")
    return lambda e, s: None


def _comparison_points(lo: sp.Expr, hi: sp.Expr) -> list[sp.Expr]:
    """Sample points strictly inside (lo, hi): log-spaced for infinite ends, clustered toward finite ends."""
    pts: list[sp.Expr] = []
    if hi == sp.oo:
        a = lo
        pts = [a + sp.Float(10, 30) ** (sp.Rational(k, 4)) for k in range(-12, 25)]
    elif lo == -sp.oo:
        c = hi
        pts = [c - sp.Float(10, 30) ** (sp.Rational(k, 4)) for k in range(-12, 25)]
    else:
        a, c = sp.N(lo, 30), sp.N(hi, 30)
        w = c - a
        pts = [a + w * sp.Float(10, 30) ** (-sp.Rational(k, 4)) for k in range(1, 24)]
        pts += [c - w * sp.Float(10, 30) ** (-sp.Rational(k, 4)) for k in range(1, 24)]
        pts += [a + w * sp.Rational(i, 20) for i in range(1, 20)]
    return pts


def _improper_converges(g: sp.Expr, x: sp.Symbol, lo: sp.Expr, hi: sp.Expr) -> bool:
    res = sp.integrate(g, (x, lo, hi))
    if res.has(sp.Integral):
        raise VerifyError(f"SymPy could not evaluate the comparison integral of {g}; pick a simpler g")
    return not (is_infinite(res) or res is sp.nan)


def V_comparison(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Comparison tests for improper integrals.

    Fields: var, f, g, lower, upper, test (direct | limit), conclusion (converges | diverges).
    direct: checks 0 <= f <= g (conclusion converges, int g must converge) or f >= g >= 0
            (conclusion diverges, int g must diverge) at many points inside the interval.
    limit:  L = lim f/g at `at` (default: the infinite end) must be finite and positive; the
            conclusion must match int g. Optional `L` is checked too.
    """
    require(b, "var", "f", "g", "lower", "upper", "test", "conclusion")
    x = sym(b["var"])
    f, g = P(b["f"]), P(b["g"])
    lo, hi = P(b["lower"]), P(b["upper"])
    concl = str(b["conclusion"]).strip().lower()
    if concl not in ("converges", "diverges"):
        raise VerifyError("conclusion must be 'converges' or 'diverges'")
    g_conv = _improper_converges(g, x, lo, hi)
    if (concl == "converges") != g_conv:
        raise VerifyError(
            f"the comparison integral of g = {g} {'converges' if g_conv else 'diverges'}, "
            f"which cannot justify '{concl}'"
        )
    test = b["test"]
    if test == "direct":
        fl = sp.lambdify(x, f, "mpmath")
        gl = sp.lambdify(x, g, "mpmath")
        for pt in _comparison_points(lo, hi):
            fv, gv = complex(fl(mpmath.mpf(pt))), complex(gl(mpmath.mpf(pt)))
            if abs(fv.imag) > 1e-12 or abs(gv.imag) > 1e-12:
                raise VerifyError(f"f or g is not real at x = {float(pt):.6g}")
            fr, gr = fv.real, gv.real
            slack = 1e-12 * max(1.0, abs(fr), abs(gr))
            if concl == "converges" and not (-slack <= fr <= gr + slack):
                raise VerifyError(f"0 <= f <= g fails at x = {float(pt):.6g}: f = {fr:.6g}, g = {gr:.6g}")
            if concl == "diverges" and not (fr + slack >= gr >= -slack):
                raise VerifyError(f"f >= g >= 0 fails at x = {float(pt):.6g}: f = {fr:.6g}, g = {gr:.6g}")
    elif test == "limit":
        if "at" in b:
            at = P(b["at"])
        elif hi == sp.oo:
            at = sp.oo
        elif lo == -sp.oo:
            at = -sp.oo
        else:
            raise VerifyError("limit comparison on a finite interval needs `at` (the singular endpoint)")
        if at in (sp.oo, -sp.oo):
            L = sp.limit(f / g, x, at)
        else:
            L = sp.limit(f / g, x, at, "+" if sp.simplify(at - lo) == 0 else "-")
        if is_infinite(L) or L is sp.nan or not (L.is_positive):
            raise VerifyError(f"lim f/g = {L}; limit comparison needs a finite positive limit")
        if "L" in b and sp.simplify(L - P(b["L"])) != 0:
            raise VerifyError(f"lim f/g = {L}, stated L = {b['L']}")
    else:
        raise VerifyError("test must be 'direct' or 'limit'")
    return lambda e, s: None


def V_manual(b: dict) -> Callable[[sp.Expr, dict], None]:
    def step(e: sp.Expr, s: dict) -> None:
        raise VerifyError("a manual problem cannot chain-check step `expr`; use a step `check` block instead")

    return step


def V_epsilon_delta(b: dict) -> Callable[[sp.Expr, dict], None]:
    """ε-δ certificate: for 0 < |x - a| < δ(ε) we need |f(x) - L| < ε.

    fields: var, f, a, L, delta (an expression in `eps`, or a number when `eps` is given).
    `eps` (optional): one specific ε; otherwise δ(ε) is tested for ε = 1, 0.1, 0.01, 0.001.
    L must really be the limit, so a wrong L can't sneak through with a tiny δ.
    """
    require(b, "var", "f", "a", "L", "delta")
    x = sym(b["var"])
    e_sym = sym("eps")
    f, a, L, delta = P(b["f"]), P(b["a"]), P(b["L"]), P(b["delta"])
    lim = sp.limit(f, x, a)
    lv, Lv = value_of(lim), value_of(L)
    if lv is None or Lv is None or not close(lv, Lv, 1e-12):
        raise VerifyError(f"the limit is {lim}, not {L}")
    eps_list = [P(b["eps"])] if "eps" in b else [sp.Integer(1), sp.Rational(1, 10), sp.Rational(1, 100), sp.Rational(1, 1000)]
    g = sp.lambdify(x, f - L, "mpmath")
    av = float(value_of(a).real)
    for eps in eps_list:
        d = value_of(delta.subs(e_sym, eps))
        if d is None or d.real <= 0:
            raise VerifyError(f"δ({eps}) = {d} is not a positive number")
        dv = float(d.real)
        worst = 0.0
        for k in range(1, 2001):
            t = dv * k / 2001
            for xv in (av - t, av + t):
                try:
                    worst = max(worst, abs(complex(g(xv))))
                except (ZeroDivisionError, ValueError):
                    raise VerifyError(f"f is undefined at x = {xv} inside the δ-interval")
        if worst >= float(eps) * (1 + 1e-12):
            raise VerifyError(f"ε = {eps}: with δ = {dv:.6g}, |f(x) - L| reaches {worst:.6g} ≥ ε")

    def step(e: sp.Expr, ssub: dict) -> None:
        got = e.subs(ssub) if ssub else e
        e0 = eps_list[0]
        check_value(got.subs(e_sym, e0), delta.subs(e_sym, e0), None, "step δ: ")

    return step



def V_root(b: dict) -> Callable[[sp.Expr, dict], None]:
    """IVT / root location: f continuous on [a, b] with a sign change, and (optionally)
    the root in [a, b] matches `value` within `tol` (default 5e-5).

    fields: var, f, a, b; optional value, tol, target (solve f(x) = target instead of 0).
    """
    require(b, "var", "f", "a", "b")
    x = sym(b["var"])
    target = P(b.get("target", 0))
    f = P(b["f"]) - target
    lo, hi = P(b["a"]), P(b["b"])
    lv, hv = float(value_of(lo).real), float(value_of(hi).real)
    if not lv < hv:
        raise VerifyError(f"need a < b, got [{lo}, {hi}]")
    g = sp.lambdify(x, f, "mpmath")
    # continuity on the closed interval (sampled): no blow-ups or undefined points
    prev = None
    for k in range(0, 2001):
        xv = lv + (hv - lv) * k / 2000
        try:
            yv = complex(g(xv))
        except (ZeroDivisionError, ValueError):
            raise VerifyError(f"f is undefined at x = {xv:.6g}, so the IVT does not apply on [{lo}, {hi}]")
        if abs(yv.imag) > 1e-9 or not (abs(yv.real) < 1e12):
            raise VerifyError(f"f is not real and finite at x = {xv:.6g}")
        if prev is not None and abs(yv.real - prev) > 1e3 * (1 + abs(prev)):
            raise VerifyError(f"f appears to jump near x = {xv:.6g}; the IVT needs continuity")
        prev = yv.real
    fa, fb = float(complex(g(lv)).real), float(complex(g(hv)).real)
    if not fa * fb < 0:
        raise VerifyError(f"no sign change: f(a) = {fa:.6g}, f(b) = {fb:.6g}")
    root = None
    if "value" in b:
        root = sp.nsolve(f, x, (lv, hv), solver="bisect")
        tol = float(b.get("tol", 5e-5))
        if abs(float(root) - float(value_of(P(b["value"])).real)) > tol:
            raise VerifyError(f"the root in [{lo}, {hi}] is {float(root):.10g}, stated {b['value']}")

    def step(e: sp.Expr, ssub: dict) -> None:
        if root is None:
            raise VerifyError("step expr needs a `value` on the root block")
        check_value(e.subs(ssub) if ssub else e, sp.Float(root), float(b.get("tol", 5e-5)), "step: ")

    return step



def V_tangent(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Tangent (or normal, with `normal: true`) line to y = f(x) at x = at.
    `line` is the right-hand side y = line(x); compared as functions of x."""
    require(b, "var", "f", "at", "line")
    x = sym(b["var"])
    f, a, line = P(b["f"]), P(b["at"]), P(b["line"])
    m = sp.diff(f, x).subs(x, a)
    y0 = f.subs(x, a)
    if b.get("normal"):
        if sp.simplify(m) == 0:
            target = None  # vertical normal line x = a
            raise VerifyError("normal line is vertical (x = a); state it with a `value` check instead")
        target = y0 - (x - a) / m
    else:
        target = y0 + m * (x - a)
    equivalent(sp.expand(line), sp.expand(target), [x], parse_domain(None, [x]), what="tangent line: ")

    def step(e: sp.Expr, ssub: dict) -> None:
        got = e.subs(ssub) if ssub else e
        if got.free_symbols:
            equivalent(got, target, [x], parse_domain(None, [x]), what="step: ")
        else:
            # a number in the chain: accept the slope or the point's y-value
            gv = value_of(got)
            if not (close(gv, value_of(m), None) or close(gv, value_of(y0), None)):
                raise VerifyError(f"step value {got} is neither the slope {m} nor f(a) = {y0}")

    return step


def _curve_points(F: sp.Expr, x: sp.Symbol, y: sp.Symbol, xs: list[float]) -> list[tuple[float, float]]:
    """Real points on F(x, y) = 0 at the given x values (polynomial in y: all real roots; else nsolve)."""
    pts: list[tuple[float, float]] = []
    for x0 in xs:
        g = F.subs(x, sp.Float(x0))
        ys: list[float] = []
        try:
            poly = sp.Poly(g, y)
            ys = [complex(r).real for r in poly.nroots(n=15) if abs(complex(r).imag) < 1e-9]
        except (sp.PolynomialError, sp.polys.polyerrors.GeneratorsNeeded, TypeError):
            for guess in (-3.0, -1.0, -0.3, 0.3, 1.0, 3.0):
                try:
                    r = float(sp.nsolve(g, y, guess))
                    if all(abs(r - q) > 1e-6 for q in ys):
                        ys.append(r)
                except (ValueError, ZeroDivisionError, TypeError):
                    pass
        pts += [(x0, y0) for y0 in ys]
    return pts


def V_implicit(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Implicit differentiation of F(x, y) = 0 (give `F` as `lhs - rhs`, or `lhs` and `rhs`).
    `answer` is dy/dx in x and y; checked against -F_x/F_y at real points of the curve, so answers
    simplified with the curve's own equation are accepted. Optional `at: [x0, y0]` + `slope`."""
    require(b, "answer")
    x, y = sym(b.get("var", "x")), sym(b.get("dep", "y"))
    if "F" in b:
        F = P(b["F"])
    else:
        require(b, "lhs", "rhs")
        F = P(b["lhs"]) - P(b["rhs"])
    ans = P(b["answer"])
    true = -sp.diff(F, x) / sp.diff(F, y)
    if sp.simplify(true - ans) != 0:
        xs = [float(v) for v in b.get("xs", [-1.7, -0.9, -0.35, 0.4, 1.1, 1.9])]
        pts = _curve_points(F, x, y, xs)
        if len(pts) < 2:
            raise VerifyError("could not find points on the curve to compare dy/dx; give `xs` inside the curve's x-range")
        for x0, y0 in pts:
            tv = complex(true.subs({x: x0, y: y0}).evalf())
            if not (abs(tv) < 1e9):
                continue
            av = complex(ans.subs({x: x0, y: y0}).evalf())
            if not close(tv, av, 1e-7):
                raise VerifyError(f"at ({x0:.4g}, {y0:.4g}) on the curve dy/dx = {tv.real:.6g}, answer gives {av.real:.6g}")
    slope_target = None
    if "at" in b:
        x0, y0 = P(b["at"][0]), P(b["at"][1])
        if not close(value_of(F.subs({x: x0, y: y0})), 0, 1e-9):
            raise VerifyError(f"({x0}, {y0}) is not on the curve")
        slope_target = true.subs({x: x0, y: y0})
        if "slope" in b:
            check_value(slope_target, P(b["slope"]), b.get("tol"), "slope at point: ")

    def step(e: sp.Expr, ssub: dict) -> None:
        got = e.subs(ssub) if ssub else e
        if got.free_symbols:
            if sp.simplify(got - ans) != 0 and sp.simplify(got - true) != 0:
                pts = _curve_points(F, x, y, [-1.3, 0.6, 1.4])
                for x0, y0 in pts:
                    if not close(complex(got.subs({x: x0, y: y0}).evalf()), complex(true.subs({x: x0, y: y0}).evalf()), 1e-7):
                        raise VerifyError("step dy/dx does not match on the curve")
        else:
            if slope_target is None:
                raise VerifyError("numeric step needs `at` on the implicit block")
            check_value(got, slope_target, b.get("tol"), "step slope: ")

    return step



def _equation(b: dict) -> sp.Expr:
    """`equation: 'lhs = rhs'` or separate lhs/rhs fields -> lhs - rhs."""
    if "equation" in b:
        left, sep, right = str(b["equation"]).partition("=")
        if not sep:
            raise VerifyError("equation must contain '='")
        return P(left) - P(right)
    require(b, "lhs", "rhs")
    return P(b["lhs"]) - P(b["rhs"])


def V_solve(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Solve an equation over the reals (or `domain: complex`).

    fields: var, equation ('lhs = rhs') or lhs + rhs, solutions (list; [] = no solution);
    optional extraneous (candidates that must NOT satisfy the equation, e.g. from squaring);
    optional interval (a real SymPy set such as 'Interval.Ropen(0, 2*pi)') to solve on, e.g. trig equations.
    A numeric step must be one of the solutions.
    """
    require(b, "var", "solutions")
    x = sym(b["var"])
    g = _equation(b)
    complex_dom = str(b.get("domain", "real")) == "complex"
    if complex_dom:
        z = sp.Symbol(b["var"])
        g = g.subs(x, z)
        x_s, dom = z, sp.S.Complexes
    else:
        x_s, dom = x, sp.S.Reals
        if b.get("interval") is not None:
            dom = P(str(b["interval"]))
            if not isinstance(dom, sp.Set) or not dom.is_subset(sp.S.Reals):
                raise VerifyError("interval must be a real SymPy set, e.g. 'Interval.Ropen(0, 2*pi)'")
    want = sp.FiniteSet(*[P(v) for v in b["solutions"]])
    if b.get("interval") is not None:
        # solveset on a bounded interval can silently drop solutions (e.g. sin x = -1/2 on
        # [0, 2*pi)); solve over the reals and intersect, and union with the direct result.
        parts = [sp.solveset(sp.together(g), x_s, sp.S.Reals).intersect(dom), sp.solveset(sp.together(g), x_s, dom)]
        finite = [q for q in parts if isinstance(q, sp.FiniteSet) or q == sp.S.EmptySet]
        got = sp.Union(*finite) if finite else parts[0]
    else:
        got = sp.solveset(sp.together(g), x_s, dom)
    if not isinstance(got, sp.FiniteSet) and got != sp.S.EmptySet:
        raise VerifyError(f"solution set is {got}, not a finite set; state the domain or use another type")
    if len(got) != len(want) or any(min(abs(complex(sp.N(a - c))) for c in want) > 1e-9 for a in got):
        raise VerifyError(f"solutions are {sorted(got, key=str)}, stated {sorted(want, key=str)}")
    for v in b.get("extraneous", []) or []:
        val = P(v)
        try:
            r = g.subs(x_s, val)
            r = complex(sp.N(r))
            if abs(r) < 1e-9:
                raise VerifyError(f"{v} is listed as extraneous but satisfies the equation")
        except (TypeError, ValueError, ZeroDivisionError):
            pass  # undefined there: genuinely extraneous

    def step(e: sp.Expr, ssub: dict) -> None:
        e = e.subs(ssub) if ssub else e
        if e.free_symbols:
            raise VerifyError("a solve step `expr` must be a number (one of the solutions); use `check:` for algebra")
        if not want or min(abs(complex(sp.N(e - c))) for c in want) > 1e-9:
            raise VerifyError(f"step value {e} is not a solution")

    return step


_RELS = {"<": sp.Lt, "<=": sp.Le, ">": sp.Gt, ">=": sp.Ge}


def V_inequality(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Solve a one-variable inequality over the reals.

    fields: var, lhs, rel (< <= > >=), rhs, answer (a SymPy set, e.g.
    'Union(Interval.open(-oo, 1), Interval(3, oo))' or 'EmptySet').
    """
    require(b, "var", "lhs", "rel", "rhs", "answer")
    x = sym(b["var"])
    rel = str(b["rel"]).strip()
    if rel not in _RELS:
        raise VerifyError("rel must be one of < <= > >=")
    ineq = _RELS[rel](P(b["lhs"]), P(b["rhs"]))
    got = sp.solveset(ineq, x, sp.S.Reals)
    want = P(b["answer"])
    if got != want and (sp.Complement(got, want) != sp.S.EmptySet or sp.Complement(want, got) != sp.S.EmptySet):
        raise VerifyError(f"solution set is {got}, stated {want}")

    def step(e: sp.Expr, ssub: dict) -> None:
        raise VerifyError("inequality problems check steps with `check:` blocks, not `expr:`")

    return step
# --------------------------------------------------------------------------- Differential Equations types


def _ode_rhs_subs(raw: str, names: list[str]) -> str:
    """y''' -> yppp, y'' -> ypp, y' -> yp for each function name."""
    for nm in names:
        pre = r"(?<![A-Za-z_])" + re.escape(nm)
        raw = re.sub(pre + "'''", nm + "ppp", raw)
        raw = re.sub(pre + "''", nm + "pp", raw)
        raw = re.sub(pre + "'", nm + "p", raw)
    return raw


def _eq_to_expr(raw: str) -> sp.Expr:
    if "=" in raw and "==" not in raw:
        lhs_s, rhs_s = raw.split("=", 1)
        return P(lhs_s) - P(rhs_s)
    return P(raw)


def V_ode_implicit(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Implicit solution F(x, y) = C of y' = rhs, or of M dx + N dy = 0.

    Checks that F is constant along every solution: F_x + F_y * y' = 0 identically,
    i.e. F_x * N - F_y * M = 0 at sampled (x, y). Optional `at: [x0, y0]` + `C` checks the constant.
    """
    require(b, "var", "F")
    x = sym(b["var"])
    y = sym(b.get("func", "y"))
    F = P(b["F"])
    if "rhs" in b:
        M, N = P(b["rhs"]), sp.Integer(-1)  # y' = rhs  <=>  rhs dx - dy = 0
    else:
        require(b, "M", "N")
        M, N = P(b["M"]), P(b["N"])
    Fx, Fy = sp.diff(F, x), sp.diff(F, y)
    if sp.simplify(Fx) == 0 and sp.simplify(Fy) == 0:
        raise VerifyError("F is constant; it defines no curves")
    resid = Fx * N - Fy * M
    dom = parse_domain(b.get("domain"), [x, y])
    equivalent(resid, sp.Integer(0), [x, y], dom, what="F_x·N − F_y·M: ")
    if "at" in b:
        x0, y0 = (P(v) for v in b["at"])
        if "C" in b:
            check_value(F.subs({x: x0, y: y0}), P(b["C"]), None, "F at the initial point: ")
    return lambda e, s: equivalent(e.subs(s) if s else e, F, [x, y], dom, mod_constant=True, what="step vs F: ")


def _parse_ic_key(k: str) -> tuple[str, int, sp.Expr]:
    m = re.fullmatch(r"\s*([A-Za-z_][A-Za-z_0-9]*?)('*)\(\s*([^)]+)\s*\)\s*", str(k))
    if not m:
        raise VerifyError(f"bad initial condition key {k!r}; write like x(0) or y'(0)")
    return m.group(1), len(m.group(2)), P(m.group(3))


def V_ode_system(b: dict) -> Callable[[sp.Expr, dict], None]:
    """System x' = f(t, x, y), y' = g(...). `odes` are strings "x' = 3*x - y"; `solution` maps names to expressions."""
    require(b, "var", "funcs", "odes", "solution")
    t = sym(b["var"])
    names = [str(n) for n in b["funcs"]]
    sol = {n: P(b["solution"][n]) for n in names}
    subs = {}
    for n in names:
        subs[sym(n + "ppp")] = sp.diff(sol[n], t, 3)
        subs[sym(n + "pp")] = sp.diff(sol[n], t, 2)
        subs[sym(n + "p")] = sp.diff(sol[n], t)
    for n in names:
        subs[sym(n)] = sol[n]
    free = sorted(set().union(*[e.free_symbols for e in sol.values()]), key=str)
    dom = parse_domain(b.get("domain"), free)
    for i, raw in enumerate(b["odes"]):
        ex = _eq_to_expr(_ode_rhs_subs(str(raw), names))
        resid = ex.xreplace(subs)
        equivalent(resid, sp.Integer(0), free, dom, what=f"equation {i + 1} residual: ")
    for k, v in (b.get("ics") or {}).items():
        nm, order, t0 = _parse_ic_key(k)
        if nm not in sol:
            raise VerifyError(f"initial condition for unknown function {nm}")
        check_value(sp.simplify(sp.diff(sol[nm], t, order).subs(t, t0)), P(v), None, f"initial condition {k}: ")
    first = sol[names[0]]
    return lambda e, s: equivalent(e.subs(s) if s else e, first, free, dom, what="step vs first component: ")


_PDE_TOKEN = re.compile(r"(?<![A-Za-z_0-9])([A-Za-z])_([a-z]+)(?![A-Za-z_0-9(])")


def _pde_expr(raw: str, u: str, sol: sp.Expr) -> sp.Expr:
    """Replace u_xx, u_t, ... by derivatives of the candidate solution, and u by the solution."""
    def deriv_name(m: re.Match) -> str:
        return f"__{m.group(1)}_d_{m.group(2)}"

    text = _PDE_TOKEN.sub(lambda m: deriv_name(m) if m.group(1) == u else m.group(0), raw)
    ex = _eq_to_expr(text)
    rep = {}
    for s in list(ex.free_symbols):
        m = re.fullmatch(r"__([A-Za-z])_d_([a-z]+)", s.name)
        if m:
            d = sol
            for ch in m.group(2):
                d = sp.diff(d, sym(ch))
            rep[s] = d
    rep[sym(u)] = sol
    return ex.xreplace(rep)


def V_pde(b: dict) -> Callable[[sp.Expr, dict], None]:
    """PDE u_t = k*u_xx etc. Conditions are strings like "u(0, t) = 0", "u_x(L, t) = 0", "u(x, 0) = sin(x)"."""
    require(b, "vars", "func", "pde", "solution")
    vars_ = [sym(v) for v in b["vars"]]
    u = str(b["func"])
    sol = P(b["solution"])
    free = sorted(sol.free_symbols | set(vars_), key=str)
    dom = parse_domain(b.get("domain"), free)
    resid = _pde_expr(str(b["pde"]), u, sol)
    equivalent(resid, sp.Integer(0), free, dom, what="PDE residual: ")
    for cond in b.get("conditions") or []:
        m = re.fullmatch(r"\s*" + re.escape(u) + r"(?:_([a-z]+))?\(([^=]+)\)\s*=\s*(.+)", str(cond))
        if not m:
            raise VerifyError(f"bad condition {cond!r}; write like u(0, t) = 0 or u_x(L, t) = 0")
        d = sol
        for ch in m.group(1) or "":
            d = sp.diff(d, sym(ch))
        args = [a.strip() for a in m.group(2).split(",")]
        if len(args) != len(vars_):
            raise VerifyError(f"condition {cond!r} needs {len(vars_)} arguments")
        rep = {}
        for v, a in zip(vars_, args):
            if a != v.name:
                rep[v] = P(a)
        got = d.subs(rep)
        rhs = P(m.group(3))
        rest = sorted((got.free_symbols | rhs.free_symbols), key=str)
        equivalent(got, rhs, rest, parse_domain(b.get("domain"), rest), what=f"condition {cond}: ")
    return lambda e, s: equivalent(e.subs(s) if s else e, sol, free, dom, what="step vs solution: ")


def V_fourier(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Fourier coefficients (Boyce–DiPrima convention).

    kind full:   f on [c, c + 2L] (default c = -L), f ~ a0/2 + Σ an cos(nπx/L) + bn sin(nπx/L)
    kind sine:   f on [0, L], bn = (2/L)∫ f sin(nπx/L)
    kind cosine: f on [0, L], a0 = (2/L)∫ f, an = (2/L)∫ f cos(nπx/L)
    a0 / an / bn are expressions in n (an and bn) checked for n = 1..8. Omitted fields are not checked,
    except that a sine series has no a's and a cosine series no b's.
    """
    require(b, "var", "f", "L")
    x = sym(b["var"])
    n = sym("n")
    f = P(b["f"])
    L = P(b["L"])
    kind = b.get("kind", "full")
    if kind == "full":
        lo = P(b["start"]) if "start" in b else -L
        hi = lo + 2 * L
        scale = 1 / L
    elif kind in ("sine", "cosine"):
        lo, hi, scale = sp.Integer(0), L, 2 / L
    else:
        raise VerifyError("fourier kind must be full, sine or cosine")
    tol = b.get("tol", 1e-7)

    def coef(weight: sp.Expr) -> complex:
        return complex(scale.evalf(30)) * _definite_numeric(f * weight, x, lo, hi)

    checks = []
    if "a0" in b and kind != "sine":
        checks.append(("a0", P(b["a0"]), sp.Integer(1), None))
    for nv in range(1, 9):
        if "an" in b and kind != "sine":
            checks.append((f"a{nv}", P(b["an"]).subs(n, nv), sp.cos(nv * sp.pi * x / L), nv))
        if "bn" in b and kind != "cosine":
            checks.append((f"b{nv}", P(b["bn"]).subs(n, nv), sp.sin(nv * sp.pi * x / L), nv))
    if not checks:
        raise VerifyError("fourier: give at least one of a0, an, bn")
    for name, stated, w, _ in checks:
        got = coef(w)
        sv = complex(sp.N(stated, 30))
        if abs(got - sv) > float(tol) * max(1.0, abs(got)):
            raise VerifyError(f"{name}: computed {got.real:.10g}, stated {sv.real:.10g}")
    return lambda e, s: None


def V_ode_series(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Power-series solution about x0: the stated polynomial must equal the Taylor polynomial of
    degree `order` of the solution. With `ics` it is fully determined; otherwise give
    `free: [a0, a1]` naming y(x0), y'(x0) (as many as the ODE's order)."""
    require(b, "var", "func", "ode", "x0", "order", "polynomial")
    x = sym(b["var"])
    yname = str(b["func"])
    x0 = P(b["x0"])
    N = int(b["order"])
    raw = _ode_rhs_subs(str(b["ode"]), [yname])
    ode = _eq_to_expr(raw)
    k = 3 if sym(yname + "ppp") in ode.free_symbols else 2 if sym(yname + "pp") in ode.free_symbols else 1
    cs = sp.symbols(f"__c0:{N + k + 1}")
    h = x - x0
    ypoly = sum(c * h**j for j, c in enumerate(cs))
    resid = ode.xreplace({sym(yname + "ppp"): sp.diff(ypoly, x, 3), sym(yname + "pp"): sp.diff(ypoly, x, 2),
                          sym(yname + "p"): sp.diff(ypoly, x), sym(yname): ypoly})
    hs = sp.Symbol("__h")
    rser = sp.expand(sp.series(resid.subs(x, hs + x0), hs, 0, N - k + 1).removeO())
    eqs = [rser.coeff(hs, j) for j in range(0, N - k + 1)]
    known = {}
    if b.get("ics"):
        for order, at, val in _parse_ics(b["ics"]):
            if sp.simplify(at - x0) != 0:
                raise VerifyError("ode-series: initial conditions must be at x0")
            known[cs[order]] = val / sp.factorial(order)
    else:
        free = b.get("free") or []
        if len(free) != k:
            raise VerifyError(f"ode-series: give ics or `free` with {k} names for y(x0), y'(x0), ...")
        for j, nm in enumerate(free):
            known[cs[j]] = P(nm) / sp.factorial(j)
    eqs = [sp.expand(e.subs(known)) for e in eqs]
    unknowns = [c for c in cs[: N + 1] if c not in known]
    sol = sp.solve(eqs, unknowns, dict=True) if unknowns else [{}]
    if not sol:
        raise VerifyError("ode-series: could not solve for the coefficients")
    poly = sp.expand(sum((known.get(c, sol[0].get(c, c))) * h**j for j, c in enumerate(cs[: N + 1])))
    if any(c in poly.free_symbols for c in cs):
        raise VerifyError("ode-series: coefficients are not determined up to that order")
    stated = sp.expand(P(b["polynomial"]))
    if sp.simplify(poly - stated) != 0:
        raise VerifyError(f"Taylor polynomial is {poly}, stated {stated}")
    return lambda e, s: None if sp.simplify(sp.expand(e) - poly) == 0 else (_ for _ in ()).throw(
        VerifyError(f"step polynomial differs from {poly}"))


def _matrix(spec: Any) -> sp.Matrix:
    return sp.Matrix([[P(c) for c in row] for row in spec])


def V_matrix(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Linear algebra (rref, inverse, solve, bases, projections, factorizations...): see scripts/linalg_verify.py."""
    import linalg_verify as lv

    return lv.check(b, lv.Ctx(P, VerifyError, _FUNCS, sym, TRANSFORMS))


def V_matrix_exp(b: dict) -> Callable[[sp.Expr, dict], None]:
    """e^{At} (or a fundamental matrix with `fundamental: true`): Φ' = AΦ and Φ(0) = I (det Φ ≠ 0)."""
    require(b, "var", "matrix", "answer")
    t = sym(b["var"])
    A = _matrix(b["matrix"])
    Phi = _matrix(b["answer"])
    if Phi.shape != A.shape:
        raise VerifyError("answer has the wrong shape")
    free = sorted(Phi.free_symbols | {t}, key=str)
    dom = parse_domain(b.get("domain", [-1, 1.5]), free)
    D = Phi.diff(t) - A * Phi
    for i in range(D.rows):
        for j in range(D.cols):
            equivalent(D[i, j], sp.Integer(0), free, dom, what=f"(Φ' − AΦ)[{i + 1},{j + 1}]: ")
    if b.get("fundamental"):
        if sp.simplify(Phi.det().subs(t, 0)) == 0:
            raise VerifyError("columns are dependent (det Φ(0) = 0)")
    else:
        Z = Phi.subs(t, 0) - sp.eye(A.rows)
        if Z.applyfunc(sp.simplify) != sp.zeros(A.rows, A.cols):
            raise VerifyError(f"Φ(0) = {Phi.subs(t, 0)} is not the identity")
    return lambda e, s: None


_KINDS = ("saddle", "stable node", "unstable node", "stable spiral", "unstable spiral", "center",
          "stable degenerate node", "unstable degenerate node", "stable star", "unstable star")


def classify_2x2(A: sp.Matrix) -> str:
    tr, det = sp.nsimplify(A.trace()), sp.nsimplify(A.det())
    disc = sp.simplify(tr**2 - 4 * det)
    if det < 0:
        return "saddle"
    if det == 0:
        return "degenerate (zero eigenvalue)"
    if tr == 0:
        return "center"
    side = "stable" if tr < 0 else "unstable"
    if disc < 0:
        return f"{side} spiral"
    if disc > 0:
        return f"{side} node"
    if A.is_diagonal():
        return f"{side} star"
    return f"{side} degenerate node"


def V_classify(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Type and stability of the origin for x' = Ax (2x2): saddle, stable/unstable node, spiral, center, star, degenerate node."""
    require(b, "matrix", "kind")
    A = _matrix(b["matrix"])
    if A.shape != (2, 2):
        raise VerifyError("classify needs a 2x2 matrix")
    kind = str(b["kind"]).strip().lower()
    if kind not in _KINDS:
        raise VerifyError(f"kind must be one of {', '.join(_KINDS)}")
    got = classify_2x2(A)
    if got != kind:
        raise VerifyError(f"the origin is a {got}, stated {kind}")
    return lambda e, s: None


def V_equilibria(b: dict) -> Callable[[sp.Expr, dict], None]:
    """All equilibria of an autonomous system: `vars`, `rhs` (list), `points` (list of lists). Real solutions must match exactly."""
    require(b, "vars", "rhs", "points")
    vs = [sym(v) for v in b["vars"]]
    rhs = [P(r) for r in b["rhs"]]
    stated = {tuple(sp.nsimplify(P(c)) for c in (p if isinstance(p, list) else [p])) for p in b["points"]}
    for p in stated:
        for r in rhs:
            if sp.simplify(r.subs(dict(zip(vs, p)))) != 0:
                raise VerifyError(f"{list(p)} is not an equilibrium")
    sols = sp.solve(rhs, vs, dict=True)
    actual = set()
    for s in sols:
        pt = tuple(sp.nsimplify(s.get(v, v)) for v in vs)
        if any(c.free_symbols for c in pt):
            raise VerifyError("a whole curve of equilibria; list points only for isolated equilibria")
        if all(c.is_real for c in pt):
            actual.add(pt)
    if {tuple(sp.simplify(c) for c in p) for p in actual} != {tuple(sp.simplify(c) for c in p) for p in stated}:
        raise VerifyError(f"equilibria are {sorted(actual, key=str)}, stated {sorted(stated, key=str)}")
    return lambda e, s: None


def V_stability(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Autonomous y' = f(y): every listed equilibrium with kind stable / unstable / semistable (sign of f on each side)."""
    require(b, "var", "f", "equilibria")
    y = sym(b["var"])
    f = P(b["f"])
    params = {s: sp.Float(1.3) for s in f.free_symbols - {y}}
    for item in b["equilibria"]:
        c = P(item["value"])
        kind = str(item["kind"]).lower()
        if sp.simplify(f.subs(y, c)) != 0:
            raise VerifyError(f"f({c}) ≠ 0, so y = {c} is not an equilibrium")
        cv = complex(sp.N(c.subs(params))).real
        signs = []
        for d in (-1e-4, 1e-4):
            v = complex(sp.N(f.subs(params).subs(y, cv + d), 30)).real
            signs.append(1 if v > 0 else -1 if v < 0 else 0)
        left, right = signs
        got = "stable" if (left > 0 and right < 0) else "unstable" if (left < 0 and right > 0) else "semistable"
        if got != kind:
            raise VerifyError(f"y = {c} is {got} (f changes sign {left:+d} → {right:+d}), stated {kind}")
    if b.get("all", True):
        try:
            roots = {sp.nsimplify(r) for r in sp.solve(f, y) if r.is_real is not False}
            stated = {sp.nsimplify(P(i["value"])) for i in b["equilibria"]}
            if roots and {sp.simplify(r) for r in roots} != {sp.simplify(r) for r in stated}:
                raise VerifyError(f"equilibria are {sorted(roots, key=str)}, stated {sorted(stated, key=str)}")
        except NotImplementedError:
            pass
    return lambda e, s: None


def V_lyapunov(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Lyapunov function V for x' = f near the origin: V(0) = 0, V > 0 elsewhere and V̇ = ∇V·f
    is < 0 (`claim: asymptotically stable`) or ≤ 0 (`claim: stable`), sampled on a box of half-width `r`.
    Optional `vdot` is compared with the computed V̇."""
    require(b, "vars", "rhs", "V", "claim")
    vs = [sym(v) for v in b["vars"]]
    rhs = [P(r) for r in b["rhs"]]
    V = P(b["V"])
    Vdot = sp.expand(sum(sp.diff(V, v) * r for v, r in zip(vs, rhs)))
    if "vdot" in b:
        equivalent(Vdot, P(b["vdot"]), vs, parse_domain([-1, 1], vs), what="V̇: ")
    if sp.simplify(V.subs({v: 0 for v in vs})) != 0:
        raise VerifyError("V(0) ≠ 0")
    r = float(b.get("r", 0.5))
    rng = random.Random(11)
    claim = str(b["claim"])
    for _ in range(300):
        pt = {v: rng.uniform(-r, r) for v in vs}
        if max(abs(c) for c in pt.values()) < 1e-3:
            continue
        Vv = float(V.subs(pt))
        if Vv <= 0:
            raise VerifyError(f"V is not positive at {pt}")
        Dv = float(Vdot.subs(pt))
        if claim == "asymptotically stable" and Dv >= 0:
            raise VerifyError(f"V̇ = {Dv:.4g} ≥ 0 at {pt}")
        if claim == "stable" and Dv > 1e-12:
            raise VerifyError(f"V̇ = {Dv:.4g} > 0 at {pt}")
    if claim not in ("stable", "asymptotically stable"):
        raise VerifyError("claim must be stable or asymptotically stable")
    return lambda e, s: equivalent(e.subs(s) if s else e, Vdot, vs, parse_domain([-1, 1], vs), what="step vs V̇: ")


def V_convolution(b: dict) -> Callable[[sp.Expr, dict], None]:
    """(f * g)(t) = ∫_{lower}^{t} f(τ) g(t − τ) dτ (lower 0 by default, causal); checked numerically at sample t."""
    require(b, "var", "f", "g", "answer")
    t = sym(b["var"])
    tau = sp.Symbol("__tau", real=True)
    f, g, ans = P(b["f"]), P(b["g"]), P(b["answer"])
    lower = P(b.get("lower", 0))
    upper = P(b.get("upper", "t")) if "upper" in b else t
    integrand = f.subs(t, tau) * g.subs(t, t - tau)
    for tv in b.get("at", [0.4, 1.1, 2.3, 3.7]):
        tv = P(tv)
        val = _definite_numeric(integrand.subs(t, tv), tau, lower.subs(t, tv), upper.subs(t, tv))
        expect = complex(sp.N(ans.subs(t, tv), 30))
        if not close(val, expect, b.get("tol")):
            raise VerifyError(f"(f*g)({tv}) ≈ {val.real:.10g} but the answer gives {expect.real:.10g}")
    dom = parse_domain(b.get("domain", [0.2, 4]), [t])
    return lambda e, s: equivalent(e.subs(s) if s else e, ans, [t], dom, what="step vs answer: ")


# --------------------------------------------------------------------------- Signals types (j = sqrt(-1) is written I)


def _cnum(expr: sp.Expr, subs: dict) -> complex:
    return complex(sp.N(expr.subs(subs), 30))


def _complex_integral(f: sp.Expr, x: sp.Symbol, lo: sp.Expr, hi: sp.Expr) -> complex:
    re_part = _definite_numeric(sp.re(sp.expand_complex(f)), x, lo, hi) if True else 0
    im_part = _definite_numeric(sp.im(sp.expand_complex(f)), x, lo, hi)
    return complex(re_part.real, im_part.real)


def _cclose(a: complex, b: complex, tol: Any) -> bool:
    t = float(tol) if tol is not None else 1e-7
    return abs(a - b) <= t * max(1.0, abs(b))


def V_fourier_transform(b: dict) -> Callable[[sp.Expr, dict], None]:
    """X(w) = ∫ x(t) e^{-I w t} dt over [lower, upper] (default the whole line), checked at sample w (`at`).
    `x` may use Heaviside/Piecewise. With `inverse: true` the check is x(t) = (1/2π)∫ X(w) e^{I w t} dw at sample t."""
    require(b, "t", "w", "x", "X")
    t, w = sym(b["t"]), sym(b["w"])
    x, X = P(b["x"]), P(b["X"])
    lo = P(b["lower"]) if "lower" in b else -sp.oo
    hi = P(b["upper"]) if "upper" in b else sp.oo
    tol = b.get("tol", 1e-6)
    pts = b.get("at", [0.37, 1.3, 2.9, -0.8])
    for wv in pts:
        wv = P(wv)
        if b.get("inverse"):
            got = _complex_integral(X * sp.exp(sp.I * w * wv) / (2 * sp.pi), w, lo, hi)
            exp = _cnum(x, {t: wv})
        else:
            got = _complex_integral(x * sp.exp(-sp.I * wv * t), t, lo, hi)
            exp = _cnum(X, {w: wv})
        if not _cclose(got, exp, tol):
            raise VerifyError(f"at {'t' if b.get('inverse') else 'w'} = {wv}: integral ≈ {got:.8g}, stated {exp:.8g}")
    return lambda e, s: None


def V_fourier_coeffs(b: dict) -> Callable[[sp.Expr, dict], None]:
    """Complex exponential Fourier series: c_n = (1/T) ∫_{start}^{start+T} x(t) e^{-I n w0 t} dt, w0 = 2π/T.
    `cn` is an expression in n (checked for n = ±1..±6), optional `c0`."""
    require(b, "t", "x", "T")
    t = sym(b["t"])
    n = sym("n")
    x, T = P(b["x"]), P(b["T"])
    lo = P(b["start"]) if "start" in b else -T / 2
    w0 = 2 * sp.pi / T
    tol = b.get("tol", 1e-7)
    checks = []
    if "c0" in b:
        checks.append((0, P(b["c0"])))
    if "cn" in b:
        for k in list(range(1, 7)) + list(range(-6, 0)):
            checks.append((k, P(b["cn"]).subs(n, k)))
    if not checks:
        raise VerifyError("fourier-coeffs: give c0 and/or cn")
    for k, stated in checks:
        got = _complex_integral(x * sp.exp(-sp.I * k * w0 * t) / T, t, lo, lo + T)
        exp = complex(sp.N(stated, 30))
        if not _cclose(got, exp, tol):
            raise VerifyError(f"c_{k}: computed {got:.8g}, stated {exp:.8g}")
    return lambda e, s: None


def _seq_sum(term: sp.Expr, n: sp.Symbol, start: int, stop: int | None) -> complex:
    f = sp.lambdify(n, term, modules="mpmath")
    if stop is not None:
        return complex(mpmath.fsum(f(k) for k in range(start, stop + 1)))
    return complex(mpmath.nsum(lambda k: f(int(k)) if True else 0, [start, mpmath.inf]))


def V_z_transform(b: dict) -> Callable[[sp.Expr, dict], None]:
    """X(z) = Σ_{n=start}^{stop} x[n] z^{-n} (stop defaults to ∞), checked at sample z (`at`, inside the ROC)."""
    require(b, "n", "z", "x", "X")
    n, z = sym(b["n"]), sym(b["z"])
    x, X = P(b["x"]), P(b["X"])
    start = int(b.get("start", 0))
    stop = int(b["stop"]) if "stop" in b else None
    tol = b.get("tol", 1e-7)
    for zv in b.get("at", [2.5, 3.7, -4.2]):
        zv = P(zv)
        term = x * zv ** (-n)
        f = sp.lambdify(n, term, modules="mpmath")
        if stop is not None:
            got = complex(mpmath.fsum(f(k) for k in range(start, stop + 1)))
        else:
            # two-sided: add the anticausal part exactly, then the causal tail with nsum
            head = mpmath.fsum(f(k) for k in range(start, 0)) if start < 0 else 0
            got = complex(head + mpmath.nsum(lambda k: f(int(k)), [max(start, 0), mpmath.inf]))
        exp = _cnum(X, {z: zv})
        if not _cclose(got, exp, tol):
            raise VerifyError(f"at z = {zv}: Σ x[n] z^-n ≈ {got:.8g}, stated X = {exp:.8g}")
    return lambda e, s: None


def V_dtft(b: dict) -> Callable[[sp.Expr, dict], None]:
    """X(e^{jw}) = Σ x[n] e^{-I w n} over n = start..stop (stop may be omitted for decaying x), checked at sample w."""
    require(b, "n", "w", "x", "X")
    n, w = sym(b["n"]), sym(b["w"])
    x, X = P(b["x"]), P(b["X"])
    start = int(b.get("start", 0))
    stop = int(b["stop"]) if "stop" in b else None
    tol = b.get("tol", 1e-7)
    for wv in b.get("at", [0.3, 1.1, 2.4, -0.9]):
        wv = P(wv)
        f = sp.lambdify(n, x * sp.exp(-sp.I * wv * n), modules="mpmath")
        if stop is not None:
            got = complex(mpmath.fsum(f(k) for k in range(start, stop + 1)))
        else:
            got = complex(mpmath.nsum(lambda k: f(int(k)), [start, mpmath.inf]))
        exp = _cnum(X, {w: wv})
        if not _cclose(got, exp, tol):
            raise VerifyError(f"at w = {wv}: DTFT ≈ {got:.8g}, stated {exp:.8g}")
    return lambda e, s: None


def V_dft(b: dict) -> Callable[[sp.Expr, dict], None]:
    """N-point DFT X[k] = Σ x[n] e^{-I 2π k n / N}; `x` and `X` are lists (complex entries written with I)."""
    require(b, "x", "X")
    xs = [P(v) for v in b["x"]]
    Xs = [P(v) for v in b["X"]]
    N = len(xs)
    if len(Xs) != N:
        raise VerifyError("x and X must have the same length")
    tol = b.get("tol", 1e-9)
    for k in range(N):
        got = sum(complex(sp.N(xs[m])) * complex(sp.N(sp.exp(-2 * sp.pi * sp.I * k * m / N))) for m in range(N))
        exp = complex(sp.N(Xs[k]))
        if not _cclose(got, exp, tol):
            raise VerifyError(f"X[{k}]: computed {got:.8g}, stated {exp:.8g}")
    return lambda e, s: None


def V_dt_convolution(b: dict) -> Callable[[sp.Expr, dict], None]:
    """y[n] = Σ_k x[k] h[n - k]. Either finite lists `x`, `h`, `y` with start indices (`x0`, `h0`, default 0),
    or expressions in n (causal, from 0) with `answer` checked at n = 0..`upto`."""
    require(b, "x", "h")
    if isinstance(b["x"], list):
        require(b, "y")
        xs, hs, ys = [P(v) for v in b["x"]], [P(v) for v in b["h"]], [P(v) for v in b["y"]]
        conv = [sp.Integer(0)] * (len(xs) + len(hs) - 1)
        for i, a in enumerate(xs):
            for j, c in enumerate(hs):
                conv[i + j] += a * c
        if len(conv) != len(ys) or any(sp.simplify(a - c) != 0 for a, c in zip(conv, ys)):
            raise VerifyError(f"convolution is {[str(c) for c in conv]}, stated {[str(c) for c in ys]}")
        return lambda e, s: None
    require(b, "n", "answer")
    n = sym(b["n"])
    x, h, ans = P(b["x"]), P(b["h"]), P(b["answer"])
    for nv in range(0, int(b.get("upto", 8)) + 1):
        got = sum(x.subs(n, k) * h.subs(n, nv - k) for k in range(0, nv + 1))
        if not _cclose(complex(sp.N(got)), complex(sp.N(ans.subs(n, nv))), b.get("tol")):
            raise VerifyError(f"y[{nv}] = {sp.N(got)}, answer gives {sp.N(ans.subs(n, nv))}")
    return lambda e, s: None


_SYS_INPUTS = [
    lambda t: sp.sin(t) + sp.Rational(1, 3) * sp.cos(2 * t + 1),
    lambda t: sp.exp(-t**2 / 4) * (1 + t),
    lambda t: sp.cos(3 * t) * sp.exp(-sp.Abs(t) / 5) + sp.Rational(1, 2),
]


def _apply_system(expr_s: str, xfun: Callable[[sp.Expr], sp.Expr], t: sp.Symbol, discrete: bool) -> sp.Expr:
    xf = sp.Function("x")
    local = dict(_FUNCS)
    local["x"] = xf
    names = set(re.findall(r"[A-Za-z_][A-Za-z_0-9]*", expr_s))
    for nm in names:
        if nm not in local:
            local[nm] = sym(nm)
    e = parse_expr(expr_s, local_dict=local, transformations=TRANSFORMS, evaluate=True)
    return e.replace(xf, lambda arg: xfun(arg))


def V_system_props(b: dict) -> Callable[[sp.Expr, dict], None]:
    """y = T{x} written with x(...) of the time variable, e.g. "x(t - 2) + t*x(t)" or "x(n)**2" (discrete: true).
    Any of linear / time-invariant / causal / memoryless (true or false) is tested with random inputs at sample times.
    Integrals of x are not supported; state those properties with another check."""
    require(b, "var", "system")
    t = sym(b["var"])
    sysd = str(b["system"])
    disc = bool(b.get("discrete"))
    times = [sp.Integer(k) for k in (-3, -1, 0, 2, 5)] if disc else [sp.Float(v) for v in (-1.7, -0.3, 0.6, 1.9, 3.1)]

    def out(xf, tv):
        return complex(sp.N(_apply_system(sysd, xf, t, disc).subs(t, tv), 20))

    ins = _SYS_INPUTS
    results = {}
    # linearity: T{a x1 + b x2} = a T{x1} + b T{x2}
    lin = True
    for tv in times:
        a_, b_ = 2, -3
        lhs = out(lambda s: a_ * ins[0](s) + b_ * ins[1](s), tv)
        rhs = a_ * out(ins[0], tv) + b_ * out(ins[1], tv)
        if abs(lhs - rhs) > 1e-8 * max(1, abs(rhs)):
            lin = False
    results["linear"] = lin
    # time invariance: shift input by d, output must shift by d
    ti = True
    d = 2 if disc else sp.Float(0.7)
    for xin in ins:
        for tv in times:
            shifted = out(lambda s, xin=xin: xin(s - d), tv)
            ref = out(xin, tv - d)
            if abs(shifted - ref) > 1e-8 * max(1, abs(ref)):
                ti = False
    results["time-invariant"] = ti
    # causality: inputs that agree for s <= t0 must give equal outputs at t0
    caus = True
    mem = True
    for tv in times:
        bump = lambda s, tv=tv: sp.Piecewise((0, s <= tv), ((s - tv) ** 2 + 1, True))
        for xin in ins:
            if abs(out(lambda s, xin=xin: xin(s) + bump(s), tv) - out(xin, tv)) > 1e-9:
                caus = False
            bump2 = lambda s, tv=tv: sp.Piecewise((0, sp.Eq(s, tv)), (1 + (s - tv) ** 2, True))
            if abs(out(lambda s, xin=xin: xin(s) + bump2(s), tv) - out(xin, tv)) > 1e-9:
                mem = False
    results["causal"] = caus
    results["memoryless"] = mem
    checked = 0
    for key in ("linear", "time-invariant", "causal", "memoryless"):
        if key in b:
            checked += 1
            if bool(b[key]) != results[key]:
                raise VerifyError(f"{key}: the system is {'' if results[key] else 'not '}{key}, stated {b[key]}")
    if not checked:
        raise VerifyError("system-props: state at least one of linear, time-invariant, causal, memoryless")
    return lambda e, s: None


TYPES: dict[str, Callable[[dict], Callable[[sp.Expr, dict], None]]] = {
    "quantity": V_quantity,
    "antiderivative": V_antiderivative,
    "definite": lambda b: V_definite(b, improper=False),
    "improper": lambda b: V_definite(b, improper=True),
    "comparison": V_comparison,
    "epsilon-delta": V_epsilon_delta,
    "root": V_root,
    "tangent": V_tangent,
    "implicit": V_implicit,
    "equal": V_equal,
    "value": V_value,
    "derivative": V_derivative,
    "limit": V_limit,
    "series-sum": V_series_sum,
    "series-converges": V_series_converges,
    "ode": V_ode,
    "euler": V_euler,
    "laplace": V_laplace,
    "inverse-laplace": V_inverse_laplace,
    "eigen": V_eigen,
    "partial-fractions": V_partial_fractions,
    "taylor": V_taylor,
    "interval": V_interval,
    "numeric": V_numeric,
    "error-bound": V_error_bound,
    "solve": V_solve,
    "inequality": V_inequality,
    "manual": V_manual,
    "ode-implicit": V_ode_implicit,
    "ode-system": V_ode_system,
    "pde": V_pde,
    "fourier": V_fourier,
    "ode-series": V_ode_series,
    "matrix-exp": V_matrix_exp,
    "matrix": V_matrix,
    "classify": V_classify,
    "equilibria": V_equilibria,
    "stability": V_stability,
    "lyapunov": V_lyapunov,
    "convolution": V_convolution,
    "fourier-transform": V_fourier_transform,
    "fourier-coeffs": V_fourier_coeffs,
    "z-transform": V_z_transform,
    "dtft": V_dtft,
    "dft": V_dft,
    "dt-convolution": V_dt_convolution,
    "system-props": V_system_props,
}


def run_block(b: dict) -> list[Callable[[sp.Expr, dict], None]]:
    """Run a verify block. Returns one step-checker per part (one for non-multi blocks)."""
    if not isinstance(b, dict) or "type" not in b:
        raise VerifyError("verify block must be a mapping with a `type`")
    t = b["type"]
    if t == "multi":
        parts = b.get("parts") or []
        out = []
        for i, p in enumerate(parts):
            try:
                out += run_block(p)
            except VerifyError as e:
                raise VerifyError(f"part {i + 1}: {e}") from None
        return out
    if t == "yaml-error":
        raise VerifyError(f"YAML parse error: {b.get('reason')}")
    if t not in TYPES:
        raise VerifyError(f"unknown verify type {t!r}")
    return [TYPES[t](b)]


def manual_reasons(b: dict) -> list[str]:
    if b.get("type") == "manual":
        return [str(b.get("reason", "")).strip()]
    if b.get("type") == "multi":
        out = []
        for p in b.get("parts") or []:
            out += manual_reasons(p)
        return out
    return []


# --------------------------------------------------------------------------- LaTeX cross-check

_LATEX_REPL = [
    (r"\\left", ""), (r"\\right", ""), (r"\\,", " "), (r"\\;", " "), (r"\\!", ""), (r"\\quad", " "),
    (r"\\dfrac", r"\\frac"), (r"\\tfrac", r"\\frac"), (r"\\cdot", "*"),
    (r"\\operatorname\{sech\}", r"\\sech"), (r"\\operatorname\{csch\}", r"\\csch"),
    (r"\\operatorname\{arcsec\}", r"\\arcsec"), (r"\\mathrm\{d\}", "d"), (r"\\displaystyle", ""), (r"\\big", ""), (r"\\Big", ""),
    # TeX shorthand: \sqrt3 -> \sqrt{3}, \frac12 -> \frac{1}{2}, \frac1{16} -> \frac{1}{16}
    (r"(\d)\{,\}(\d)", r"\1\2"),  # thousands separator 490{,}000
    (r"\\sqrt\s+([A-Za-z0-9])", r"\\sqrt{\1}"),  # \sqrt x -> \sqrt{x}
    (r"\\sqrt(\d)", r"\\sqrt{\1}"),
    (r"\\frac(\d)(\d)", r"\\frac{\1}{\2}"),
    (r"\\frac(\d)\{", r"\\frac{\1}{"),
    (r"\\frac\{([^{}]*)\}(\d)", r"\\frac{\1}{\2}"),
]


def latex_candidates(answer_rich: str) -> list[str] | None:
    """The TeX of a one-formula answer, or None when the answer is prose / multi-part."""
    segs = re.findall(r"(?<!\\)\$\$?(.+?)(?<!\\)\$\$?", answer_rich, flags=re.S)
    if len(segs) != 1:
        return None
    tex = segs[0].strip()
    for pat, rep in _LATEX_REPL:
        tex = re.sub(pat, rep, tex)
    tex = re.split(r"\\approx", tex)[0].strip()
    tex = re.sub(r"\+\s*C\s*$", "", tex).strip()
    if "=" in tex:
        tex = tex.split("=")[-1].strip()
    if re.search(r"\\(approx|text|begin|pm|mp|infty|ne|le|ge|lt|gt)\b|[<>]", tex):
        return None
    return [tex]


def parse_latex_any(tex: str) -> list[sp.Expr]:
    from sympy.parsing.latex import parse_latex  # lazy: needs antlr4 / lark

    outs = []
    for backend in ("antlr", "lark"):
        try:
            e = parse_latex(tex, backend=backend)
            if isinstance(e, sp.Basic):
                e = e.subs({sp.Symbol("e"): sp.E, sp.Symbol("pi"): sp.pi, sp.Symbol("π"): sp.pi})
                e = e.xreplace({s: sym(s.name) for s in e.free_symbols if isinstance(s, sp.Symbol)})
                outs.append(e)
        except Exception:
            continue
    return outs


def latex_cross_check(problem: dict, res: ProblemResult) -> None:
    b = problem.get("verify") or {}
    t = b.get("type")
    if t == "quantity":
        quantity_cross_check(problem, res)
        return
    if t not in ("antiderivative", "definite", "improper", "value", "derivative", "limit", "partial-fractions", "series-sum"):
        return
    if b.get("diverges") or b.get("dne"):
        return
    cands = latex_candidates(str(problem.get("answer", "")))
    if not cands:
        return
    allowed = {sym(str(b.get("var", "x")))}
    exprs = [
        e for e in parse_latex_any(cands[0])
        if not e.atoms(sp.core.function.AppliedUndef) and e.free_symbols <= allowed
    ]
    if not exprs:
        res.latex = "unparsed"
        return
    errors = []
    for e in exprs:
        try:
            if t == "antiderivative":
                x = sym(b["var"])
                equivalent(sp.diff(e, x), P(b["integrand"]), [x], parse_domain(b.get("domain"), [x]), what="")
            elif t == "derivative" and "at" in b:
                # The displayed answer is either the value f^(n)(a) or the point a itself
                # ("the critical number is c = 2", "c = e - 1 satisfies the MVT").
                try:
                    check_value(e, P(b["answer"]), b.get("tol"), "")
                except VerifyError:
                    check_value(e, P(str(b["at"])), b.get("tol"), "")
            elif t in ("derivative", "partial-fractions"):
                x = sym(b["var"])
                equivalent(e, P(b["answer"]), [x], parse_domain(b.get("domain"), [x]), what="")
            else:
                check_value(e, P(b["value"]), b.get("tol"), "")
            res.latex = "ok"
            return
        except Exception as exc:  # noqa: BLE001
            errors.append(str(exc))
    res.fail(f"displayed answer LaTeX `{cands[0]}` does not match the verified answer ({errors[0][:160]})")


# --------------------------------------------------------------------------- per-problem driver


class _Timeout(Exception):
    pass


def _alarm(signum, frame):  # pragma: no cover
    raise _Timeout()


def check_problem(args: tuple[str, dict]) -> ProblemResult:
    file, problem = args
    res = ProblemResult(id=str(problem.get("id")), file=file)
    signal.signal(signal.SIGALRM, _alarm)
    signal.alarm(TIMEOUT_S)
    try:
        block = problem.get("verify")
        res.vtype = str((block or {}).get("type"))
        reasons = manual_reasons(block or {})
        if reasons:
            res.manual = " | ".join(reasons)
        try:
            checkers = run_block(block)
        except VerifyError as e:
            res.fail(f"verify: {e}")
            checkers = []
        if checkers:
            for i, step in enumerate(problem.get("steps") or []):
                where = f"step {i + 1}"
                if "expr" in step:
                    part = int(step.get("part", 0))
                    if part >= len(checkers):
                        res.fail(f"{where}: part {part} does not exist")
                        continue
                    try:
                        checkers[part](P(step["expr"]), parse_sub(step.get("sub")))
                        res.steps_checked += 1
                    except VerifyError as e:
                        res.fail(f"{where}: {e}")
                    except Exception as e:  # noqa: BLE001
                        res.fail(f"{where}: could not check expr ({type(e).__name__}: {e})")
        for i, step in enumerate(problem.get("steps") or []):
            if "check" in step:
                try:
                    run_block(with_given(step["check"], inherited_given(block or {})))
                    res.steps_checked += 1
                except VerifyError as e:
                    res.fail(f"step {i + 1} check: {e}")
                except Exception as e:  # noqa: BLE001
                    res.fail(f"step {i + 1} check: {type(e).__name__}: {e}")
        if res.ok:
            latex_cross_check(problem, res)
    except _Timeout:
        res.fail(f"timed out after {TIMEOUT_S}s (simplify the expressions or set a narrower domain)")
    except Exception as e:  # noqa: BLE001
        res.fail(f"internal error: {type(e).__name__}: {e}\n{traceback.format_exc(limit=3)}")
    finally:
        signal.alarm(0)
    return res


# --------------------------------------------------------------------------- main


def collect(only: str | None) -> list[tuple[str, dict]]:
    files = sorted(glob.glob(os.path.join(CONTENT, "*", "units", "*", "practice", "*.yaml")))
    files += sorted(glob.glob(os.path.join(CONTENT, "*", "units", "*", "review.yaml")))
    jobs = []
    for f in files:
        rel = os.path.relpath(f, ROOT)
        try:
            with open(f, encoding="utf8") as fh:
                data = yaml.safe_load(fh) or {}
        except yaml.YAMLError as exc:
            bad = {"id": f"<YAML error in {rel}>", "verify": {"type": "yaml-error", "reason": str(exc)}}
            jobs.append((rel, bad))
            continue
        for p in data.get("problems") or []:
            if only and only not in str(p.get("id")):
                continue
            jobs.append((rel, p))
    return jobs


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", help="only problems whose id contains this text")
    ap.add_argument("-v", "--verbose", action="store_true")
    ap.add_argument("-j", "--jobs", type=int, default=max(1, (os.cpu_count() or 2)))
    args = ap.parse_args()

    jobs = collect(args.only)
    if not jobs:
        print("verify:math: no practice problems found" + (f" matching {args.only!r}" if args.only else ""))
        return 0
    if args.jobs > 1 and len(jobs) > 4:
        with mp.get_context("fork").Pool(args.jobs) as pool:
            results = pool.map(check_problem, jobs, chunksize=1)
    else:
        results = [check_problem(j) for j in jobs]

    failures = [r for r in results if not r.ok]
    manual = [r for r in results if r.manual]
    steps = sum(r.steps_checked for r in results)
    latex_ok = sum(1 for r in results if r.latex == "ok")
    latex_unparsed = [r for r in results if r.latex == "unparsed"]

    if args.verbose:
        for r in results:
            mark = "ok  " if r.ok else "FAIL"
            print(f"{mark} {r.id:<48} {r.vtype:<16} steps✓{r.steps_checked:<3} latex:{r.latex}")

    print("\n== Manual-check list (cannot be machine-verified) ==")
    if manual:
        for r in manual:
            print(f"  - {r.id}  ({r.file})\n      reason: {r.manual}")
    else:
        print("  (none)")

    if latex_unparsed and args.verbose:
        print("\n== Answers whose LaTeX could not be parsed for the cross-check ==")
        for r in latex_unparsed:
            print(f"  - {r.id}")

    if failures:
        print("\n== FAILURES ==")
        for r in failures:
            print(f"  ✗ {r.id}  ({r.file})")
            for m in r.messages:
                print(f"      {m}")

    auto = len(results) - len(manual)
    print(
        f"\nverify:math: {len(results)} problems · {auto} machine-verified · {len(manual)} manual · "
        f"{steps} walkthrough steps checked · {latex_ok} displayed answers cross-checked from LaTeX "
        f"({len(latex_unparsed)} not parseable) · {len(failures)} failure(s)"
    )
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
