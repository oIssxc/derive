"""
physics_units.py: units-aware checking for physics problems (verify type `quantity`).

A `quantity` block states the givens with their units, the formula used, and
the answer with its unit:

    verify:
      type: quantity
      given: {m: '1200 kg', v: '25 m/s', mu: 0.7, g: '9.8 m/s^2'}
      expr: 'v**2/(2*mu*g)'
      answer: '44.6 m'
      tol: 0.006            # optional relative tolerance (default 0.6 %, i.e. 3 significant figures)

The checker

1. converts every given to SI and tracks its dimension (length, mass, time,
   current, temperature, amount);
2. evaluates `expr` with those values. A sum of unlike dimensions, or a
   dimensional quantity inside sin/exp/log, is reported as dimensionally
   inconsistent;
3. requires the result to have the same dimension as `answer` (a formula that
   gives m/s when the answer is in m fails, whatever the number) and to match
   it numerically within `tol`.

Angles: `deg`, `rad`, `rev` are dimensionless; trig functions receive radians.

Physical constants are available by name when not redefined in `given`:
eps0, mu0, ke, Gc (gravitational), qe (elementary charge), me, mp, c0 (speed
of light), kB, NA, Rgas, hP (Planck).

Unit strings: SI symbols with optional prefixes (G M k c m u n p f), combined
with `*`, `/`, `^` and parentheses: 'kg*m/s^2', 'uC', 'kOhm', 'W/m^2'.
Also: min, h (hour), L, eV, atm, deg, rad, rev, rpm, ft, mi, lb, mph, g0-free.
"""
from __future__ import annotations

import math
import re
from typing import Any

import sympy as sp

# Internal dimension symbols (positive so powers combine cleanly).
DIM_NAMES = ("Ldim", "Mdim", "Tdim", "Idim", "Kdim", "Ndim")
DIMS = tuple(sp.Symbol(n, positive=True) for n in DIM_NAMES)
Ld, Md, Td, Id, Kd, Nd = DIMS
DIM_LABEL = dict(zip(DIMS, ("m", "kg", "s", "A", "K", "mol")))


def _u(factor: Any, dims: sp.Expr = sp.Integer(1)) -> sp.Expr:
    return sp.nsimplify(factor) * dims if not isinstance(factor, sp.Basic) else factor * dims


_BASE: dict[str, sp.Expr] = {
    "m": Ld,
    "g": sp.Rational(1, 1000) * Md,
    "s": Td,
    "A": Id,
    "K": Kd,
    "mol": Nd,
}
_N = Md * Ld / Td**2
_J = _N * Ld
_W = _J / Td
_C = Id * Td
_V = _W / Id
_OHM = _V / Id
_DERIVED: dict[str, sp.Expr] = {
    "N": _N,
    "J": _J,
    "W": _W,
    "Pa": _N / Ld**2,
    "C": _C,
    "V": _V,
    "Ohm": _OHM,
    "ohm": _OHM,
    "F": _C / _V,
    "H": _V * Td / Id,
    "T": _N / (Id * Ld),
    "Wb": _N / (Id * Ld) * Ld**2,
    "S": 1 / _OHM,
    "Hz": 1 / Td,
    "eV": sp.Float("1.602176634e-19", 30) * _J,
    "L": sp.Rational(1, 1000) * Ld**3,
}
_PREFIX = {
    "G": sp.Integer(10) ** 9,
    "M": sp.Integer(10) ** 6,
    "k": sp.Integer(10) ** 3,
    "c": sp.Rational(1, 100),
    "m": sp.Rational(1, 1000),
    "u": sp.Rational(1, 10**6),
    "n": sp.Rational(1, 10**9),
    "p": sp.Rational(1, 10**12),
    "f": sp.Rational(1, 10**15),
}
_SPECIAL: dict[str, sp.Expr] = {
    "min": 60 * Td,
    "h": 3600 * Td,
    "hr": 3600 * Td,
    "day": 86400 * Td,
    "yr": sp.Float("3.15576e7", 30) * Td,
    "deg": sp.pi / 180,
    "rad": sp.Integer(1),
    "rev": 2 * sp.pi,
    "rpm": 2 * sp.pi / (60 * Td),
    "atm": 101325 * _N / Ld**2,
    "ft": sp.Rational(3048, 10000) * Ld,
    "inch": sp.Rational(254, 10000) * Ld,
    "mi": sp.Rational(1609344, 1000) * Ld,
    "mph": sp.Rational(1609344, 1000) * Ld / (3600 * Td),
    "lb": sp.Float("4.4482216152605", 30) * _N,
    "kWh": 3600000 * _J,
    "percent": sp.Rational(1, 100),
}

UNITS: dict[str, sp.Expr] = {}
for _name, _val in {**_BASE, **_DERIVED}.items():
    UNITS[_name] = _val
    for _p, _f in _PREFIX.items():
        UNITS.setdefault(_p + _name, _f * _val)
UNITS["kg"] = Md
UNITS.update(_SPECIAL)
UNITS["mrad"] = sp.Rational(1, 1000)  # milliradian (beam divergence, resolution)
UNITS["urad"] = sp.Rational(1, 10**6)
UNITS["µ"] = sp.Rational(1, 10**6)  # only used after µ-prefix rewriting

CONSTANTS: dict[str, sp.Expr] = {
    "eps0": sp.Float("8.8541878128e-12", 30) * _C**2 / (_N * Ld**2),
    "mu0": sp.Float("1.25663706212e-6", 30) * _N / Id**2,
    "ke": sp.Float("8.9875517923e9", 30) * _N * Ld**2 / _C**2,
    "Gc": sp.Float("6.674e-11", 30) * _N * Ld**2 / Md**2,
    "qe": sp.Float("1.602176634e-19", 30) * _C,
    "me": sp.Float("9.1093837015e-31", 30) * Md,
    "mp": sp.Float("1.67262192369e-27", 30) * Md,
    "c0": sp.Integer(299792458) * Ld / Td,
    "kB": sp.Float("1.380649e-23", 30) * _J / Kd,
    "NA": sp.Float("6.02214076e23", 30) / Nd,
    "Rgas": sp.Float("8.314462618", 30) * _J / (Nd * Kd),
    "hP": sp.Float("6.62607015e-34", 30) * _J * Td,
}


class UnitError(Exception):
    pass


_NUM_RE = re.compile(r"^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s*(.*?)\s*$")


def parse_unit(text: str) -> sp.Expr:
    """'kg*m/s^2' -> SI factor times dimension symbols."""
    t = text.strip().replace("µ", "u").replace("μ", "u").replace("Ω", "Ohm").replace("·", "*").replace("^", "**")
    t = t.replace("°", "deg").replace("%", "percent")
    if not t:
        return sp.Integer(1)
    names = re.findall(r"[A-Za-z_][A-Za-z_0-9]*", t)
    local: dict[str, sp.Expr] = {}
    for n in names:
        if n not in UNITS:
            raise UnitError(f"unknown unit {n!r} in {text!r}")
        local[n] = UNITS[n]
    if re.search(r"[A-Za-z_0-9)]\s+[A-Za-z_(]", t):
        raise UnitError(f"write products of units with '*', e.g. 'N*m' (got {text!r})")
    try:
        return sp.sympify(t, locals=local, rational=True)
    except Exception as exc:  # noqa: BLE001
        raise UnitError(f"could not read unit {text!r}: {exc}") from None


def parse_quantity(spec: Any, parse_expr) -> sp.Expr:
    """'25 m/s' / 9.8 / 'sqrt(2) m' -> SI value times dimension symbols."""
    if isinstance(spec, (int, float)):
        return sp.nsimplify(spec) if isinstance(spec, float) else sp.Integer(spec)
    if not isinstance(spec, str):
        raise UnitError(f"expected a quantity like '25 m/s', got {spec!r}")
    m = _NUM_RE.match(spec)
    if m:
        number = sp.Rational(m.group(1)) if "e" not in m.group(1).lower() else sp.Float(m.group(1), 30)
        return number * parse_unit(m.group(2))
    # A symbolic number with an optional trailing unit: 'sqrt(2) m', 'pi/6 rad', '3/4'.
    parts = spec.rsplit(" ", 1)
    if len(parts) == 2:
        try:
            unit = parse_unit(parts[1])
            return parse_expr(parts[0]) * unit
        except UnitError:
            pass
    return parse_expr(spec)


def split_dims(q: sp.Expr) -> tuple[complex, tuple[sp.Rational, ...]]:
    """Return (SI value, dimension exponents) of an expression in the dimension symbols.

    Exponents are found numerically (scale one dimension at a time), which also detects
    dimensionally inconsistent expressions such as m + s or sin(2 m)."""
    q = sp.sympify(q)
    extra = q.free_symbols - set(DIMS)
    if extra:
        raise UnitError("undefined symbol(s) " + ", ".join(sorted(str(s) for s in extra)) + " (add them to `given`)")
    base = {d: 1 for d in DIMS}

    def ev(sub: dict) -> complex:
        try:
            return complex(sp.N(q.subs(sub), 30))
        except Exception as exc:  # noqa: BLE001
            raise UnitError(f"could not evaluate ({exc})") from None

    v0 = ev(base)
    if not (math.isfinite(v0.real) and math.isfinite(v0.imag)):
        raise UnitError(f"value is not finite ({v0})")
    if abs(v0.imag) > 1e-9 * max(1.0, abs(v0.real)):
        raise UnitError(f"value is not real ({v0})")
    if v0 == 0:
        return 0j, tuple(sp.Integer(0) for _ in DIMS)
    exps = []
    for d in DIMS:
        e_vals = []
        for scale in (2, 3):
            vs = ev({**base, d: scale})
            ratio = vs / v0
            if abs(ratio.imag) > 1e-9 or ratio.real <= 0:
                raise UnitError("dimensionally inconsistent expression (a sum of unlike units, or units inside a function)")
            e_vals.append(math.log(ratio.real) / math.log(scale))
        if abs(e_vals[0] - e_vals[1]) > 1e-7:
            raise UnitError("dimensionally inconsistent expression (a sum of unlike units, or units inside a function)")
        exps.append(sp.Rational(e_vals[0]).limit_denominator(12))
    return v0, tuple(exps)


def dim_str(exps: tuple) -> str:
    parts = []
    for d, e in zip(DIMS, exps):
        if e == 0:
            continue
        parts.append(DIM_LABEL[d] + ("" if e == 1 else f"^{e}"))
    return "*".join(parts) or "dimensionless"


def substitute(expr: sp.Expr, given: dict[sp.Symbol, sp.Expr], sym) -> sp.Expr:
    sub = dict(given)
    for name, val in CONSTANTS.items():
        s = sym(name)
        if s not in sub:
            sub[s] = val
    return expr.xreplace(sub) if expr.free_symbols else expr


def compare(got: sp.Expr, want: sp.Expr, tol: float | None, abs_tol: float | None, what: str = "") -> None:
    gv, gd = split_dims(got)
    wv, wd = split_dims(want)
    if gv != 0 and wv != 0 and gd != wd:
        raise UnitError(f"{what}units do not match: formula gives {dim_str(gd)}, answer is in {dim_str(wd)}")
    rel = 0.006 if tol is None else float(tol)
    diff = abs(gv - wv)
    ok = diff <= rel * max(abs(gv), abs(wv))
    if abs_tol is not None:
        ok = ok or diff <= float(abs_tol)
    if wv == 0 and gv != 0 and abs_tol is None:
        ok = abs(gv) <= 1e-12
    if not ok:
        raise UnitError(
            f"{what}value {gv.real:.6g} {dim_str(gd)} does not match the answer {wv.real:.6g} {dim_str(wd)}"
            + f" (relative tol {rel:g})"
        )


# --------------------------------------------------------------------------- displayed answers

_TEX_UNIT = [
    (r"\\Omega", "Ohm"), (r"\\mu\s*", "u"), (r"\\micro\s*", "u"), (r"\^\s*\{?\\circ\}?", " deg"), (r"\\%", " percent"),
    (r"\\cdot", "*"), (r"\\,", " "), (r"\\;", " "), (r"\\ ", " "), (r"~", " "), (r"\\!", ""), (r"\\quad", " "),
]


def displayed_quantity(answer: str, parse_expr) -> sp.Expr | None:
    """Read a displayed answer like '$44.6\\ \\text{m/s}$' or '$8$ J' or
    '$2.5\\times 10^{4}$ N'. Returns None when it is not a single quantity."""
    segs = re.findall(r"(?<!\\)\$\$?(.+?)(?<!\\)\$\$?", answer, flags=re.S)
    if len(segs) != 1:
        return None
    tail = answer.split("$")[-1].strip().rstrip(".").strip()
    if tail and not re.fullmatch(r"[A-Za-zΩµμ°/^0-9·*()\- ]{1,24}", tail):
        return None
    tex = segs[0]
    if "=" in tex:
        tex = tex.split("=")[-1]
    tex = re.split(r"\\approx", tex)[-1]
    tex = tex.replace("{,}", "")
    tex = re.sub(r"\\times\s*10\s*\^\s*\{?\s*([-−]?\d+)\s*\}?", r"e\1", tex)
    tex = re.sub(r"\\(?:text|mathrm|textrm|operatorname)\s*\{([^{}]*)\}", r" \1 ", tex)
    for pat, rep in _TEX_UNIT:
        tex = re.sub(pat, rep, tex)
    tex = tex.replace("{", "(").replace("}", ")").replace("−", "-")
    tex = re.sub(r"\s+", " ", tex).strip()
    m = re.match(r"^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*(.*)$", tex)
    if not m:
        return None
    unit = (m.group(2) + " " + tail).strip()
    unit = re.sub(r"\s*\^\s*", "^", unit)
    unit = re.sub(r"\s*/\s*", "/", unit)
    unit = re.sub(r"(?<=[A-Za-z0-9)])\s+(?=[A-Za-z(])", "*", unit)
    try:
        return parse_quantity(f"{m.group(1)} {unit}".strip(), parse_expr)
    except UnitError:
        return None
