"""Probability distribution functions for the verifier (Prob & Stats course).

Each is a SymPy Function that evaluates to a 30-digit Float as soon as all of
its arguments are numbers, so it can be used in `quantity`, `value` and step
`check:` expressions:

  zcdf(z), zinv(p)                  standard normal CDF and quantile (Phi is left free: physics uses it for flux)
  normcdf(x, mu, sigma), norminv(p, mu, sigma)
  tcdf(t, df), tinv(p, df)          Student t (lower tail)
  chi2cdf(x, k), chi2inv(p, k)      chi-square (lower tail)
  fcdf(x, d1, d2), finv(p, d1, d2)  F distribution (lower tail)
  binomcdf(k, n, p), binompmf(k, n, p), poisscdf(k, lam), poisspmf(k, lam)

Quantiles take the lower-tail probability: the 95% two-sided t critical value
with 9 degrees of freedom is tinv(0.975, 9) = 2.262.
"""
from __future__ import annotations

import mpmath as mp
import sympy as sp

mp.mp.dps = 30


def _num(args) -> list | None:
    out = []
    for a in args:
        a = sp.sympify(a)
        if not a.is_number:
            return None
        v = a.evalf(30)
        if not v.is_real:
            return None
        out.append(mp.mpf(str(v)))
    return out


def _bisect(f, p, lo, hi, iters: int = 200):
    """Solve f(x) = p for increasing f on [lo, hi], widening hi if needed."""
    while f(hi) < p:
        hi *= 2
    while f(lo) > p:
        lo = lo * 2 if lo < 0 else lo / 2 - 1
    for _ in range(iters):
        mid = (lo + hi) / 2
        if f(mid) < p:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def _phi(z):
    return mp.ncdf(z)


def _tcdf(t, v):
    x = v / (v + t * t)
    tail = mp.betainc(v / 2, mp.mpf(1) / 2, 0, x, regularized=True) / 2
    return 1 - tail if t >= 0 else tail


def _chi2cdf(x, k):
    return mp.gammainc(k / 2, 0, x / 2, regularized=True) if x > 0 else mp.mpf(0)


def _fcdf(x, d1, d2):
    return mp.betainc(d1 / 2, d2 / 2, 0, d1 * x / (d1 * x + d2), regularized=True) if x > 0 else mp.mpf(0)


def _binomcdf(k, n, p):
    k = int(mp.floor(k))
    return mp.fsum(mp.binomial(n, i) * p**i * (1 - p) ** (n - i) for i in range(0, k + 1))


def _poisscdf(k, lam):
    k = int(mp.floor(k))
    return mp.fsum(mp.exp(-lam) * lam**i / mp.factorial(i) for i in range(0, k + 1))


def _check_p(p):
    if not (0 < p < 1):
        raise ValueError(f"quantile probability must be in (0, 1), got {p}")


IMPL = {
    "zcdf": (1, lambda z: _phi(z)),
    "zinv": (1, lambda p: (_check_p(p), mp.sqrt(2) * mp.erfinv(2 * p - 1))[1]),
    "normcdf": (3, lambda x, mu, s: _phi((x - mu) / s)),
    "norminv": (3, lambda p, mu, s: (_check_p(p), mu + s * mp.sqrt(2) * mp.erfinv(2 * p - 1))[1]),
    "tcdf": (2, _tcdf),
    "tinv": (2, lambda p, v: (_check_p(p), _bisect(lambda t: _tcdf(t, v), p, mp.mpf(-50), mp.mpf(50)))[1]),
    "chi2cdf": (2, _chi2cdf),
    "chi2inv": (2, lambda p, k: (_check_p(p), _bisect(lambda x: _chi2cdf(x, k), p, mp.mpf(0), k + 50))[1]),
    "fcdf": (3, _fcdf),
    "finv": (3, lambda p, a, b: (_check_p(p), _bisect(lambda x: _fcdf(x, a, b), p, mp.mpf(0), mp.mpf(100)))[1]),
    "binomcdf": (3, _binomcdf),
    "binompmf": (3, lambda k, n, p: mp.binomial(n, k) * p**k * (1 - p) ** (n - k)),
    "poisscdf": (2, _poisscdf),
    "poisspmf": (2, lambda k, lam: mp.exp(-lam) * lam**k / mp.factorial(k)),
}


def _make(name: str, nargs: int, impl):
    def eval(cls, *args):  # noqa: A001 - SymPy hook name
        vals = _num(args)
        if vals is None:
            return None
        return sp.Float(mp.nstr(impl(*vals), 28), 30)

    return type(name, (sp.Function,), {"nargs": nargs, "eval": classmethod(eval)})


FUNCS: dict[str, type] = {name: _make(name, n, f) for name, (n, f) in IMPL.items()}
