#!/usr/bin/env python3
"""
Self-test for scripts/verify_math.py: every verify type must ACCEPT a correct
block and REJECT a subtly wrong one. Run with `npm run test:verifier`.

The verifier is the safety net for all math content, so it gets its own tests:
a checker that silently accepts everything would be worse than none.
"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import verify_math as vm  # noqa: E402

GOOD: list[tuple[str, dict]] = []
BAD: list[tuple[str, dict]] = []


def case(name: str, good: dict, bad: dict) -> None:
    GOOD.append((name, good))
    BAD.append((name, bad))


case("limit does not exist (jump)",
     {"type": "limit", "var": "x", "expr": "Abs(x)/x", "to": 0, "dne": True, "left": -1, "right": 1},
     {"type": "limit", "var": "x", "expr": "Abs(x)", "to": 0, "dne": True})
case("limit does not exist (oscillation)",
     {"type": "limit", "var": "x", "expr": "sin(1/x)", "to": 0, "dne": True},
     {"type": "limit", "var": "x", "expr": "x*sin(1/x)", "to": 0, "dne": True})
case("limit does not exist (wrong one-sided value)",
     {"type": "limit", "var": "x", "expr": "1/x", "to": 0, "dne": True, "left": "-oo", "right": "oo"},
     {"type": "limit", "var": "x", "expr": "1/x", "to": 0, "dne": True, "left": "oo", "right": "oo"})
case("piecewise one-sided limit",
     {"type": "limit", "var": "x", "expr": "Piecewise((x**2, x < 1), (3 - x, True))", "to": 1, "dir": "-", "value": 1},
     {"type": "limit", "var": "x", "expr": "Piecewise((x**2, x < 1), (3 - x, True))", "to": 1, "dir": "-", "value": 2})
case("piecewise two-sided limit",
     {"type": "limit", "var": "x", "expr": "Piecewise((x**2, x < 2), (2*x, True))", "to": 2, "value": 4},
     {"type": "limit", "var": "x", "expr": "Piecewise((x**2, x < 1), (3 - x, True))", "to": 1, "value": 2})
case("piecewise DNE",
     {"type": "limit", "var": "x", "expr": "Piecewise((x**2, x < 1), (3 - x, True))", "to": 1, "dne": True, "left": 1, "right": 2},
     {"type": "limit", "var": "x", "expr": "Piecewise((x**2, x < 2), (2*x, True))", "to": 2, "dne": True})
case("epsilon-delta linear",
     {"type": "epsilon-delta", "var": "x", "f": "3*x - 1", "a": 2, "L": 5, "delta": "eps/3"},
     {"type": "epsilon-delta", "var": "x", "f": "3*x - 1", "a": 2, "L": 5, "delta": "eps/2"})
case("epsilon-delta quadratic",
     {"type": "epsilon-delta", "var": "x", "f": "x**2", "a": 3, "L": 9, "delta": "Min(1, eps/7)"},
     {"type": "epsilon-delta", "var": "x", "f": "x**2", "a": 3, "L": 9, "delta": "Min(1, eps/5)"})
case("epsilon-delta wrong limit",
     {"type": "epsilon-delta", "var": "x", "f": "2*x + 1", "a": 3, "L": 7, "eps": "1/10", "delta": "1/20"},
     {"type": "epsilon-delta", "var": "x", "f": "2*x + 1", "a": 3, "L": 7.001, "eps": "1/10", "delta": "1/100000"})
case("root: IVT sign change",
     {"type": "root", "var": "x", "f": "x**3 + x - 1", "a": 0, "b": 1},
     {"type": "root", "var": "x", "f": "x**2 + 1", "a": -1, "b": 1})
case("root: IVT needs continuity",
     {"type": "root", "var": "x", "f": "x - 1/2", "a": 0, "b": 1},
     {"type": "root", "var": "x", "f": "1/(x - 1/2)", "a": 0, "b": 1})
case("root: located value",
     {"type": "root", "var": "x", "f": "cos(x) - x", "a": 0, "b": 1, "value": "0.739085", "tol": 1e-6},
     {"type": "root", "var": "x", "f": "cos(x) - x", "a": 0, "b": 1, "value": "0.74", "tol": 1e-6})
case("derivative at a point",
     {"type": "derivative", "var": "x", "f": "x**3", "at": 2, "answer": 12},
     {"type": "derivative", "var": "x", "f": "x**3", "at": 2, "answer": 8})
case("tangent line",
     {"type": "tangent", "var": "x", "f": "x**2", "at": 3, "line": "6*x - 9"},
     {"type": "tangent", "var": "x", "f": "x**2", "at": 3, "line": "6*x - 3"})
case("normal line",
     {"type": "tangent", "var": "x", "f": "x**2", "at": 1, "normal": True, "line": "-x/2 + 3/2"},
     {"type": "tangent", "var": "x", "f": "x**2", "at": 1, "normal": True, "line": "2*x - 1"})
case("limit with a parameter in the value",
     {"type": "limit", "var": "s", "expr": "(1 - exp(-s*T))/s", "to": 0, "value": "T"},
     {"type": "limit", "var": "s", "expr": "(1 - exp(-s*T))/s", "to": 0, "value": "2*T"})
case("limit equal to a function of another variable",
     {"type": "limit", "var": "h", "expr": "((x + h)**2 - x**2)/h", "to": 0, "value": "2*x"},
     {"type": "limit", "var": "h", "expr": "((x + h)**2 - x**2)/h", "to": 0, "value": "x"})
case("limit of a Riemann sum",
     {"type": "limit", "var": "n", "expr": "Sum((i/n)**2/n, (i, 1, n))", "to": "oo", "value": "1/3"},
     {"type": "limit", "var": "n", "expr": "Sum((i/n)**2/n, (i, 1, n))", "to": "oo", "value": "1/2"})
case("implicit circle (answer uses the curve)",
     {"type": "implicit", "lhs": "x**2 + y**2", "rhs": "25", "answer": "-x/y", "xs": [-4, -1, 2, 3.5], "at": [3, 4], "slope": "-3/4"},
     {"type": "implicit", "lhs": "x**2 + y**2", "rhs": "25", "answer": "x/y", "xs": [-4, -1, 2, 3.5]})
case("implicit folium",
     {"type": "implicit", "lhs": "x**3 + y**3", "rhs": "6*x*y", "answer": "(2*y - x**2)/(y**2 - 2*x)", "at": [3, 3], "slope": -1},
     {"type": "implicit", "lhs": "x**3 + y**3", "rhs": "6*x*y", "answer": "(2*y - x**2)/(y**2 + 2*x)"})
case("implicit answer simplified with the curve equation",
     {"type": "implicit", "lhs": "x*y", "rhs": "1", "answer": "-1/x**2"},
     {"type": "implicit", "lhs": "x*y", "rhs": "1", "answer": "1/x**2"})
case("antiderivative",
     {"type": "antiderivative", "var": "x", "integrand": "x*exp(x)", "answer": "(x - 1)*exp(x)"},
     {"type": "antiderivative", "var": "x", "integrand": "x*exp(x)", "answer": "(x + 1)*exp(x)"})
case("antiderivative with abs/log",
     {"type": "antiderivative", "var": "x", "integrand": "1/x", "answer": "log(Abs(x))", "domain": [-3, 3]},
     {"type": "antiderivative", "var": "x", "integrand": "1/x", "answer": "log(Abs(2*x))/2", "domain": [-3, 3]})
case("definite",
     {"type": "definite", "var": "x", "integrand": "sin(x)", "lower": 0, "upper": "pi", "value": 2},
     {"type": "definite", "var": "x", "integrand": "sin(x)", "lower": 0, "upper": "pi", "value": "2.001"})
case("improper converges",
     {"type": "improper", "var": "x", "integrand": "1/(x*log(x)**2)", "lower": "E", "upper": "oo", "value": 1},
     {"type": "improper", "var": "x", "integrand": "1/(x*log(x)**2)", "lower": "E", "upper": "oo", "value": "0.98"})
case("improper diverges",
     {"type": "improper", "var": "x", "integrand": "1/x", "lower": 1, "upper": "oo", "diverges": True},
     {"type": "improper", "var": "x", "integrand": "1/x**2", "lower": 1, "upper": "oo", "diverges": True})
case("equal modConstant",
     {"type": "equal", "lhs": "tan(x)**2/2", "rhs": "sec(x)**2/2", "modConstant": True, "domain": [-1, 1]},
     {"type": "equal", "lhs": "tan(x)**2/2", "rhs": "sec(x)**2", "modConstant": True, "domain": [-1, 1]})
case("value",
     {"type": "value", "expr": "atan(2) - pi/4", "value": "0.3217505544"},
     {"type": "value", "expr": "atan(2) - pi/4", "value": "0.33"})
# --- probability distributions (scripts/stats_funcs.py)
case("stats: t critical value (95%, df 9)",
     {"type": "value", "expr": "tinv(0.975, 9)", "value": "2.262", "tol": 0.0005},
     {"type": "value", "expr": "tinv(0.975, 9)", "value": "1.960", "tol": 0.0005})
case("stats: normal CDF and quantile round-trip",
     {"type": "value", "expr": "zcdf(zinv(0.9))", "value": "0.9"},
     {"type": "value", "expr": "zcdf(1.645)", "value": "0.90"})
case("stats: chi-square and F quantiles",
     {"type": "value", "expr": "chi2inv(0.95, 10) + finv(0.95, 3, 10)", "value": "22.0153", "tol": 0.0001},
     {"type": "value", "expr": "chi2inv(0.95, 10)", "value": "16.92"})
case("stats: binomial and Poisson CDFs",
     {"type": "value", "expr": "binomcdf(2, 10, 1/10) - poisscdf(1, 1) + poisspmf(0, 1)", "value": "0.5619", "tol": 0.0001},
     {"type": "value", "expr": "binomcdf(2, 10, 1/10)", "value": "0.07"})
case("stats: quantity with a normal model (dimensionless probability)",
     {"type": "quantity", "given": {"mu": "5.00 V", "s": "0.05 V", "x": "5.10 V"}, "expr": "1 - normcdf(x, mu, s)", "answer": "0.0228"},
     {"type": "quantity", "given": {"mu": "5.00 V", "s": "0.05 V", "x": "5.10 V"}, "expr": "1 - normcdf(x, mu, s)", "answer": "0.0455"})
case("derivative",
     {"type": "derivative", "var": "x", "f": "x**2*sin(x)", "answer": "2*x*sin(x) + x**2*cos(x)"},
     {"type": "derivative", "var": "x", "f": "x**2*sin(x)", "answer": "2*x*cos(x)"})
case("limit",
     {"type": "limit", "var": "x", "expr": "sin(x)/x", "to": 0, "value": 1},
     {"type": "limit", "var": "x", "expr": "sin(x)/x", "to": 0, "value": 0})
case("series-sum",
     {"type": "series-sum", "term": "1/2**n", "index": "n", "start": 0, "value": 2},
     {"type": "series-sum", "term": "1/2**n", "index": "n", "start": 1, "value": 2})
case("series-sum diverges",
     {"type": "series-sum", "term": "log(n/(n + 1))", "index": "n", "start": 1, "diverges": True},
     {"type": "series-sum", "term": "1/n**2", "index": "n", "start": 1, "diverges": True})
case("solve with an extraneous root",
     {"type": "solve", "var": "x", "equation": "sqrt(x + 7) = x + 1", "solutions": ["2"], "extraneous": ["-3"]},
     {"type": "solve", "var": "x", "equation": "sqrt(x + 7) = x + 1", "solutions": ["2", "-3"]})
case("solve over the complex numbers",
     {"type": "solve", "var": "x", "equation": "x**2 + 2*x + 5 = 0", "solutions": ["-1 + 2*I", "-1 - 2*I"], "domain": "complex"},
     {"type": "solve", "var": "x", "equation": "x**2 + 2*x + 5 = 0", "solutions": [], "domain": "complex"})
case("solve with no solution",
     {"type": "solve", "var": "x", "equation": "x/(x - 1) = 1/(x - 1)", "solutions": []},
     {"type": "solve", "var": "x", "equation": "x/(x - 1) = 1/(x - 1)", "solutions": ["1"]})
case("solve a trig equation on an interval",
     {"type": "solve", "var": "x", "equation": "sin(2*x) = sqrt(3)/2", "solutions": ["pi/6", "pi/3", "7*pi/6", "4*pi/3"], "interval": "Interval.Ropen(0, 2*pi)"},
     {"type": "solve", "var": "x", "equation": "sin(2*x) = sqrt(3)/2", "solutions": ["pi/6", "pi/3"], "interval": "Interval.Ropen(0, 2*pi)"})
case("solve on an interval keeps every solution",
     {"type": "solve", "var": "x", "equation": "2*sin(x)**2 - sin(x) - 1 = 0", "solutions": ["pi/2", "7*pi/6", "11*pi/6"], "interval": "Interval.Ropen(0, 2*pi)"},
     {"type": "solve", "var": "x", "equation": "2*sin(x)**2 - sin(x) - 1 = 0", "solutions": ["pi/2"], "interval": "Interval.Ropen(0, 2*pi)"})
case("inequality",
     {"type": "inequality", "var": "x", "lhs": "(x + 2)/(x - 1)", "rel": "<=", "rhs": "0", "answer": "Interval.Ropen(-2, 1)"},
     {"type": "inequality", "var": "x", "lhs": "(x + 2)/(x - 1)", "rel": "<=", "rhs": "0", "answer": "Interval(-2, 1)"})
case("series-converges",
     {"type": "series-converges", "term": "1/n**2", "index": "n", "start": 1, "converges": True},
     {"type": "series-converges", "term": "1/n", "index": "n", "start": 1, "converges": True})
case("ode with initial conditions",
     {"type": "ode", "var": "x", "func": "y", "ode": "y'' + 4*y = 0", "solution": "3*cos(2*x) + sin(2*x)", "ics": {"y(0)": 3, "y'(0)": 2}},
     {"type": "ode", "var": "x", "func": "y", "ode": "y'' + 4*y = 0", "solution": "3*cos(2*x) + sin(2*x)", "ics": {"y(0)": 3, "y'(0)": 1}})
case("ode residual",
     {"type": "ode", "var": "t", "func": "y", "ode": "y' + 2*y = 4", "solution": "2 + 5*exp(-2*t)"},
     {"type": "ode", "var": "t", "func": "y", "ode": "y' + 2*y = 4", "solution": "2 + 5*exp(2*t)"})
case("ode with a named function",
     {"type": "ode", "var": "t", "func": "T", "ode": "T' = -k*(T - 20)", "solution": "20 + 70*exp(-k*t)", "ics": {"T(0)": 90}, "domain": [0.1, 2]},
     {"type": "ode", "var": "t", "func": "T", "ode": "T' = -k*(T - 20)", "solution": "20 + 70*exp(k*t)", "ics": {"T(0)": 90}, "domain": [0.1, 2]})
case("euler",
     {"type": "euler", "var": "t", "rhs": "y", "x0": 0, "y0": 1, "h": "1/2", "n": 2, "value": "9/4"},
     {"type": "euler", "var": "t", "rhs": "y", "x0": 0, "y0": 1, "h": "1/2", "n": 2, "value": "E"})
case("laplace",
     {"type": "laplace", "t": "t", "s": "s", "f": "exp(-t)*sin(2*t)", "F": "2/((s + 1)**2 + 4)"},
     {"type": "laplace", "t": "t", "s": "s", "f": "exp(-t)*sin(2*t)", "F": "2/((s - 1)**2 + 4)"})
case("inverse-laplace",
     {"type": "inverse-laplace", "t": "t", "s": "s", "F": "(s + 3)/((s + 1)*(s + 2))", "f": "2*exp(-t) - exp(-2*t)"},
     {"type": "inverse-laplace", "t": "t", "s": "s", "F": "(s + 3)/((s + 1)*(s + 2))", "f": "2*exp(-t) + exp(-2*t)"})
case("eigen",
     {"type": "eigen", "matrix": [[2, 1], [1, 2]], "eigenvalues": [1, 3], "eigenvectors": [{"value": 3, "vector": [1, 1]}]},
     {"type": "eigen", "matrix": [[2, 1], [1, 2]], "eigenvalues": [1, 3], "eigenvectors": [{"value": 3, "vector": [1, -1]}]})
case("partial-fractions",
     {"type": "partial-fractions", "var": "x", "expr": "(x + 7)/(x**2 - x - 6)", "answer": "2/(x - 3) - 1/(x + 2)"},
     {"type": "partial-fractions", "var": "x", "expr": "(x + 7)/(x**2 - x - 6)", "answer": "2/(x - 3) + 1/(x + 2)"})
case("partial-fractions must be proper",
     {"type": "partial-fractions", "var": "x", "expr": "(x**3 + x)/(x - 1)", "answer": "x**2 + x + 2 + 2/(x - 1)"},
     {"type": "partial-fractions", "var": "x", "expr": "(x**3 + x)/(x - 1)", "answer": "(x**3 + x)/(x - 1)"})
case("taylor",
     {"type": "taylor", "var": "x", "f": "exp(x)", "x0": 0, "order": 3, "polynomial": "1 + x + x**2/2 + x**3/6"},
     {"type": "taylor", "var": "x", "f": "exp(x)", "x0": 0, "order": 3, "polynomial": "1 + x + x**2/2 + x**3/3"})
case("interval of convergence",
     {"type": "interval", "term": "x**n/n", "index": "n", "var": "x", "center": 0, "radius": 1, "left": True, "right": False},
     {"type": "interval", "term": "x**n/n", "index": "n", "var": "x", "center": 0, "radius": 1, "left": False, "right": False})
case("numeric simpson",
     {"type": "numeric", "method": "simpson", "var": "x", "f": "exp(-x**2)", "a": 0, "b": 1, "n": 4, "value": "0.746855", "tol": "5e-7"},
     {"type": "numeric", "method": "simpson", "var": "x", "f": "exp(-x**2)", "a": 0, "b": 1, "n": 4, "value": "0.746824", "tol": "5e-7"})
case("error-bound n_required",
     {"type": "error-bound", "method": "simpson", "var": "x", "f": "1/x", "a": 1, "b": 2, "K": 24, "tol": 0.0001, "n_required": 8},
     {"type": "error-bound", "method": "simpson", "var": "x", "f": "1/x", "a": 1, "b": 2, "K": 24, "tol": 0.0001, "n_required": 7})
case("error-bound rejects an invalid K",
     {"type": "error-bound", "method": "trapezoid", "var": "x", "f": "1/x", "a": 1, "b": 2, "K": 2, "n": 4, "bound": "1/96"},
     {"type": "error-bound", "method": "trapezoid", "var": "x", "f": "1/x", "a": 1, "b": 2, "K": 1, "n": 4, "bound": "1/192"})
case("comparison direct",
     {"type": "comparison", "test": "direct", "var": "x", "f": "1/(x**3 + 5)", "g": "1/x**3", "lower": 1, "upper": "oo", "conclusion": "converges"},
     {"type": "comparison", "test": "direct", "var": "x", "f": "1/x", "g": "1/x**2", "lower": 1, "upper": "oo", "conclusion": "converges"})
case("comparison limit",
     {"type": "comparison", "test": "limit", "var": "x", "f": "1/sin(x)", "g": "1/x", "lower": 0, "upper": 1, "at": 0, "L": 1, "conclusion": "diverges"},
     {"type": "comparison", "test": "limit", "var": "x", "f": "log(x)/x**2", "g": "1/x**2", "lower": 1, "upper": "oo", "conclusion": "converges"})
case("multi",
     {"type": "multi", "parts": [{"type": "value", "expr": "1 + 1", "value": 2}, {"type": "value", "expr": "2*3", "value": 6}]},
     {"type": "multi", "parts": [{"type": "value", "expr": "1 + 1", "value": 2}, {"type": "value", "expr": "2*3", "value": 5}]})


# ---- Differential Equations types
case("ode-implicit exact equation",
     {"type": "ode-implicit", "var": "x", "M": "2*x*y + 3", "N": "x**2 - 1", "F": "x**2*y + 3*x - y", "domain": [0.3, 2]},
     {"type": "ode-implicit", "var": "x", "M": "2*x*y + 3", "N": "x**2 - 1", "F": "x**2*y + 3*x + y", "domain": [0.3, 2]})
case("ode-implicit with y' = rhs and constant",
     {"type": "ode-implicit", "var": "x", "rhs": "-x/y", "F": "x**2 + y**2", "at": [3, 4], "C": 25},
     {"type": "ode-implicit", "var": "x", "rhs": "-x/y", "F": "x**2 + y**2", "at": [3, 4], "C": 24})
case("ode-system eigen solution",
     {"type": "ode-system", "var": "t", "funcs": ["x", "y"], "odes": ["x' = x + y", "y' = 4*x + y"],
      "solution": {"x": "exp(3*t) + exp(-t)", "y": "2*exp(3*t) - 2*exp(-t)"}, "ics": {"x(0)": 2, "y(0)": 0}},
     {"type": "ode-system", "var": "t", "funcs": ["x", "y"], "odes": ["x' = x + y", "y' = 4*x + y"],
      "solution": {"x": "exp(3*t) + exp(-t)", "y": "2*exp(3*t) + 2*exp(-t)"}})
case("pde heat equation with conditions",
     {"type": "pde", "vars": ["x", "t"], "func": "u", "pde": "u_t = 2*u_xx", "solution": "5*exp(-2*pi**2*t)*sin(pi*x)",
      "conditions": ["u(0, t) = 0", "u(1, t) = 0", "u(x, 0) = 5*sin(pi*x)"]},
     {"type": "pde", "vars": ["x", "t"], "func": "u", "pde": "u_t = 2*u_xx", "solution": "5*exp(-pi**2*t)*sin(pi*x)"})
case("pde Neumann condition",
     {"type": "pde", "vars": ["x", "t"], "func": "u", "pde": "u_t = u_xx", "solution": "exp(-t)*cos(x)", "conditions": ["u_x(0, t) = 0", "u_x(pi, t) = 0"]},
     {"type": "pde", "vars": ["x", "t"], "func": "u", "pde": "u_t = u_xx", "solution": "exp(-t)*sin(x)", "conditions": ["u_x(0, t) = 0"]})
case("bessel J0 solves Bessel's equation of order 0",
     {"type": "ode", "var": "x", "func": "y", "ode": "x**2*y'' + x*y' + x**2*y = 0", "solution": "besselj(0, x)", "domain": [0.5, 5]},
     {"type": "ode", "var": "x", "func": "y", "ode": "x**2*y'' + x*y' + (x**2 - 1)*y = 0", "solution": "besselj(0, x)", "domain": [0.5, 5]})
case("modified bessel I0(2 sqrt x) solves the triangular-fin equation",
     {"type": "ode", "var": "x", "func": "y", "ode": "x*y'' + y' - y = 0", "solution": "besseli(0, 2*sqrt(x))", "domain": [0.2, 3]},
     {"type": "ode", "var": "x", "func": "y", "ode": "x*y'' + y' + y = 0", "solution": "besseli(0, 2*sqrt(x))", "domain": [0.2, 3]})
case("legendre P3 solves Legendre's equation with n = 3",
     {"type": "ode", "var": "x", "func": "y", "ode": "(1 - x**2)*y'' - 2*x*y' + 12*y = 0", "solution": "legendre(3, x)", "domain": [-0.9, 0.9]},
     {"type": "ode", "var": "x", "func": "y", "ode": "(1 - x**2)*y'' - 2*x*y' + 6*y = 0", "solution": "legendre(3, x)", "domain": [-0.9, 0.9]})
case("fourier square wave",
     {"type": "fourier", "var": "x", "f": "Piecewise((-1, x < 0), (1, True))", "L": "pi", "a0": 0, "an": 0, "bn": "2*(1 - (-1)**n)/(n*pi)"},
     {"type": "fourier", "var": "x", "f": "Piecewise((-1, x < 0), (1, True))", "L": "pi", "bn": "4/(n*pi)"})
case("fourier sine series",
     {"type": "fourier", "kind": "sine", "var": "x", "f": "x", "L": 2, "bn": "4*(-1)**(n + 1)/(n*pi)"},
     {"type": "fourier", "kind": "sine", "var": "x", "f": "x", "L": 2, "bn": "2*(-1)**(n + 1)/(n*pi)"})
case("ode-series Airy",
     {"type": "ode-series", "var": "x", "func": "y", "ode": "y'' - x*y = 0", "x0": 0, "order": 6, "free": ["a0", "a1"],
      "polynomial": "a0*(1 + x**3/6 + x**6/180) + a1*(x + x**4/12)"},
     {"type": "ode-series", "var": "x", "func": "y", "ode": "y'' - x*y = 0", "x0": 0, "order": 6, "free": ["a0", "a1"],
      "polynomial": "a0*(1 + x**3/6 + x**6/120) + a1*(x + x**4/12)"})
case("matrix-exp",
     {"type": "matrix-exp", "var": "t", "matrix": [[0, 1], [-1, 0]], "answer": [["cos(t)", "sin(t)"], ["-sin(t)", "cos(t)"]]},
     {"type": "matrix-exp", "var": "t", "matrix": [[0, 1], [-1, 0]], "answer": [["cos(t)", "-sin(t)"], ["sin(t)", "cos(t)"]]})
case("classify spiral",
     {"type": "classify", "matrix": [[-1, 2], [-2, -1]], "kind": "stable spiral"},
     {"type": "classify", "matrix": [[-1, 2], [-2, -1]], "kind": "center"})
case("classify saddle vs node",
     {"type": "classify", "matrix": [[1, 1], [4, 1]], "kind": "saddle"},
     {"type": "classify", "matrix": [[1, 1], [4, 1]], "kind": "unstable node"})
case("equilibria competing species",
     {"type": "equilibria", "vars": ["x", "y"], "rhs": ["x*(1 - x - y)", "y*(Rational(3,4) - y - x/2)"], "points": [[0, 0], [1, 0], [0, "3/4"], ["1/2", "1/2"]]},
     {"type": "equilibria", "vars": ["x", "y"], "rhs": ["x*(1 - x - y)", "y*(Rational(3,4) - y - x/2)"], "points": [[0, 0], [1, 0], [0, "3/4"]]})
case("stability logistic",
     {"type": "stability", "var": "y", "f": "y*(1 - y)", "equilibria": [{"value": 0, "kind": "unstable"}, {"value": 1, "kind": "stable"}]},
     {"type": "stability", "var": "y", "f": "y*(1 - y)", "equilibria": [{"value": 0, "kind": "stable"}, {"value": 1, "kind": "stable"}]})
case("stability semistable",
     {"type": "stability", "var": "y", "f": "(y - 2)**2", "equilibria": [{"value": 2, "kind": "semistable"}]},
     {"type": "stability", "var": "y", "f": "(y - 2)**2", "equilibria": [{"value": 2, "kind": "unstable"}]})
case("lyapunov",
     {"type": "lyapunov", "vars": ["x", "y"], "rhs": ["-x + y", "-x - y**3"], "V": "x**2 + y**2", "claim": "asymptotically stable", "vdot": "-2*x**2 - 2*y**4"},
     {"type": "lyapunov", "vars": ["x", "y"], "rhs": ["x + y", "-x - y**3"], "V": "x**2 + y**2", "claim": "asymptotically stable"})
case("convolution",
     {"type": "convolution", "var": "t", "f": "1", "g": "sin(t)", "answer": "1 - cos(t)"},
     {"type": "convolution", "var": "t", "f": "1", "g": "sin(t)", "answer": "1 + cos(t)"})


# ---- Signals types
case("fourier-transform of a decaying exponential",
     {"type": "fourier-transform", "t": "t", "w": "w", "x": "exp(-2*t)*Heaviside(t)", "X": "1/(2 + I*w)", "lower": 0},
     {"type": "fourier-transform", "t": "t", "w": "w", "x": "exp(-2*t)*Heaviside(t)", "X": "1/(2 - I*w)", "lower": 0})
case("fourier-transform of a rectangular pulse",
     {"type": "fourier-transform", "t": "t", "w": "w", "x": "1", "X": "2*sin(w)/w", "lower": -1, "upper": 1},
     {"type": "fourier-transform", "t": "t", "w": "w", "x": "1", "X": "sin(w)/w", "lower": -1, "upper": 1})
case("fourier-coeffs square wave",
     {"type": "fourier-coeffs", "t": "t", "x": "Piecewise((1, t < 0), (-1, True))", "T": 2, "c0": 0, "cn": "I*(1 - (-1)**n)/(pi*n)"},
     {"type": "fourier-coeffs", "t": "t", "x": "Piecewise((1, t < 0), (-1, True))", "T": 2, "cn": "-I*(1 - (-1)**n)/(pi*n)"})
case("z-transform geometric",
     {"type": "z-transform", "n": "n", "z": "z", "x": "(1/2)**n", "X": "z/(z - 1/2)"},
     {"type": "z-transform", "n": "n", "z": "z", "x": "(1/2)**n", "X": "z/(z + 1/2)"})
case("dtft finite pulse",
     {"type": "dtft", "n": "n", "w": "w", "x": "1", "stop": 2, "X": "1 + exp(-I*w) + exp(-2*I*w)"},
     {"type": "dtft", "n": "n", "w": "w", "x": "1", "stop": 2, "X": "1 + exp(I*w) + exp(2*I*w)"})
case("dft 4-point",
     {"type": "dft", "x": [1, 2, 0, -1], "X": [2, "1 - 3*I", 0, "1 + 3*I"]},
     {"type": "dft", "x": [1, 2, 0, -1], "X": [2, "1 + 3*I", 0, "1 - 3*I"]})
case("dt-convolution lists",
     {"type": "dt-convolution", "x": [1, 2, 3], "h": [1, -1], "y": [1, 1, 1, -3]},
     {"type": "dt-convolution", "x": [1, 2, 3], "h": [1, -1], "y": [1, 1, 1, 3]})
case("dt-convolution closed form",
     {"type": "dt-convolution", "n": "n", "x": "1", "h": "(1/2)**n", "answer": "2 - (1/2)**n"},
     {"type": "dt-convolution", "n": "n", "x": "1", "h": "(1/2)**n", "answer": "2 - (1/2)**(n + 1)"})
case("system-props delay plus gain",
     {"type": "system-props", "var": "t", "system": "3*x(t - 2)", "linear": True, "time-invariant": True, "causal": True, "memoryless": False},
     {"type": "system-props", "var": "t", "system": "3*x(t - 2)", "memoryless": True})
case("system-props time-varying gain",
     {"type": "system-props", "var": "t", "system": "t*x(t)", "linear": True, "time-invariant": False, "causal": True, "memoryless": True},
     {"type": "system-props", "var": "t", "system": "t*x(t)", "time-invariant": True})
case("system-props squarer and advance",
     {"type": "system-props", "var": "n", "discrete": True, "system": "x(n + 1)**2", "linear": False, "causal": False},
     {"type": "system-props", "var": "n", "discrete": True, "system": "x(n + 1)**2", "causal": True})

case("z-transform two-sided (ROC an annulus)",
     {"type": "z-transform", "n": "n", "z": "z", "x": "(1/3)**Abs(n)", "start": -300, "X": "z/(z - 1/3) - z/(z - 3)", "at": [1.5, -2, 0.8]},
     {"type": "z-transform", "n": "n", "z": "z", "x": "(1/3)**Abs(n)", "start": -300, "X": "z/(z - 1/3) + z/(z - 3)", "at": [1.5, -2, 0.8]})


# ---- Complex numbers and phasors
case("complex product",
     {"type": "value", "expr": "(3 + 4*I)*(1 - 2*I)", "value": "11 - 2*I"},
     {"type": "value", "expr": "(3 + 4*I)*(1 - 2*I)", "value": "11 + 2*I"})
case("phasor to sinusoid (re of a rotating phasor)",
     {"type": "equal", "vars": ["t"], "lhs": "re(5*exp(I*pi/6)*exp(I*100*t))", "rhs": "5*cos(100*t + pi/6)", "domain": [0, 1]},
     {"type": "equal", "vars": ["t"], "lhs": "re(5*exp(I*pi/6)*exp(I*100*t))", "rhs": "5*cos(100*t - pi/6)", "domain": [0, 1]})
case("phase angle with arg",
     {"type": "value", "expr": "arg(-1 + I)", "value": "3*pi/4"},
     {"type": "value", "expr": "arg(-1 - I)", "value": "3*pi/4"})
case("magnitude and conjugate",
     {"type": "value", "expr": "(3 + 4*I)*conjugate(3 + 4*I)", "value": "25"},
     {"type": "value", "expr": "Abs(3 + 4*I)", "value": "7"})

# ---- Linear algebra: the `matrix` type (scripts/linalg_verify.py)
M = lambda op, **kw: {"type": "matrix", "op": op, **kw}
case("matrix equal (product with names)",
     M("equal", mats={"A": [[1, 2], [3, 4]], "B": [[0, 1], [1, 0]]}, expr="A*B", answer=[[2, 1], [4, 3]]),
     M("equal", mats={"A": [[1, 2], [3, 4]], "B": [[0, 1], [1, 0]]}, expr="B*A", answer=[[2, 1], [4, 3]]))
case("matrix equal (scalar det)",
     M("equal", mats={"A": [[2, 1], [7, 4]]}, expr="A.det()", answer=1),
     M("equal", mats={"A": [[2, 1], [7, 4]]}, expr="A.det()", answer=-1))
case("matrix rref",
     M("rref", A=[[1, 2, 3], [2, 4, 7]], answer=[[1, 2, 0], [0, 0, 1]]),
     M("rref", A=[[1, 2, 3], [2, 4, 7]], answer=[[1, 2, 3], [0, 0, 1]]))
case("matrix echelon (any row-equivalent echelon form)",
     M("echelon", A=[[2, 4, 1], [4, 9, 3]], answer=[[2, 4, 1], [0, 1, 1]]),
     M("echelon", A=[[2, 4, 1], [4, 9, 3]], answer=[[2, 4, 1], [0, 1, 2]]))
case("matrix inverse",
     M("inverse", A=[[2, 1], [5, 3]], answer=[[3, -1], [-5, 2]]),
     M("inverse", A=[[2, 1], [5, 3]], answer=[[3, 1], [-5, 2]]))
case("matrix inverse (singular)",
     M("inverse", A=[[1, 2], [2, 4]], answer="none"),
     M("inverse", A=[[1, 2], [2, 5]], answer="none"))
case("matrix solve (unique)",
     M("solve", A=[[1, 1], [1, -1]], b=[3, 1], answer=[2, 1]),
     M("solve", A=[[1, 1], [1, -1]], b=[3, 1], answer=[1, 2]))
case("matrix solve (one free parameter, complete set)",
     M("solve", A=[[1, 2, -1], [2, 4, 0]], b=[1, 6], params=["t"], answer=["3 - 2*t", "t", 2]),
     M("solve", A=[[1, 2, -1], [2, 4, 0]], b=[1, 6], answer=[3, 0, 2]))
case("matrix solve (inconsistent)",
     M("solve", A=[[1, 1], [2, 2]], b=[1, 3], answer="none"),
     M("solve", A=[[1, 1], [2, 2]], b=[1, 2], answer="none"))
case("matrix basis (null space)",
     M("basis", space="null", A=[[1, 2, 3]], answer=[[-2, 1, 0], [-3, 0, 1]]),
     M("basis", space="null", A=[[1, 2, 3]], answer=[[-2, 1, 0]]))
case("matrix basis (column space)",
     M("basis", space="col", A=[[1, 2], [2, 4], [0, 1]], answer=[[1, 2, 0], [2, 4, 1]]),
     M("basis", space="col", A=[[1, 2], [2, 4], [0, 1]], answer=[[1, 0, 0], [0, 1, 0]]))
case("matrix basis (eigenspace)",
     M("basis", space="eigen", A=[[2, 0], [0, 3]], value=3, answer=[[0, 5]]),
     M("basis", space="eigen", A=[[2, 0], [0, 3]], value=3, answer=[[1, 0]]))
case("matrix basis (orthogonal complement)",
     M("basis", space="complement", vectors=[[1, 1, 1]], answer=[[1, -1, 0], [1, 0, -1]]),
     M("basis", space="complement", vectors=[[1, 1, 1]], answer=[[1, -1, 0], [1, 1, -2], [0, 1, -1]]))
case("matrix independent",
     M("independent", vectors=[[1, 0, 1], [0, 1, 1], [1, 1, 0]], answer=True),
     M("independent", vectors=[[1, 0, 1], [0, 1, 1], [1, 1, 2]], answer=True))
case("matrix in-span with coefficients",
     M("in-span", vectors=[[1, 0], [1, 1]], target=[3, 2], answer=True, coeffs=[1, 2]),
     M("in-span", vectors=[[1, 0], [1, 1]], target=[3, 2], answer=True, coeffs=[2, 1]))
case("matrix coords",
     M("coords", basis=[[1, 1], [1, -1]], vector=[5, 1], answer=[3, 2]),
     M("coords", basis=[[1, 1], [1, -1]], vector=[5, 1], answer=[2, 3]))
case("matrix change of basis",
     M("change-of-basis", **{"from": [[1, 0], [0, 1]], "to": [[1, 1], [1, -1]], "answer": [["1/2", "1/2"], ["1/2", "-1/2"]]}),
     M("change-of-basis", **{"from": [[1, 0], [0, 1]], "to": [[1, 1], [1, -1]], "answer": [[1, 1], [1, -1]]}))
case("matrix diagonalize",
     M("diagonalize", A=[[4, 1], [2, 3]], P=[[1, 1], [1, -2]], D=[[5, 0], [0, 2]]),
     M("diagonalize", A=[[4, 1], [2, 3]], P=[[1, 1], [1, -2]], D=[[2, 0], [0, 5]]))
case("matrix not diagonalizable",
     M("diagonalize", A=[[2, 1], [0, 2]], answer="none"),
     M("diagonalize", A=[[2, 1], [0, 3]], answer="none"))
case("matrix orthogonal diagonalization",
     M("diagonalize", orthogonal=True, A=[[2, 1], [1, 2]], P=[["1/sqrt(2)", "1/sqrt(2)"], ["1/sqrt(2)", "-1/sqrt(2)"]], D=[[3, 0], [0, 1]]),
     M("diagonalize", orthogonal=True, A=[[2, 1], [1, 2]], P=[[1, 1], [1, -1]], D=[[3, 0], [0, 1]]))
case("matrix projection onto a plane",
     M("projection", vectors=[[1, 0, 0], [0, 1, 0]], target=[3, 4, 5], answer=[3, 4, 0]),
     M("projection", vectors=[[1, 0, 0], [0, 1, 0]], target=[3, 4, 5], answer=[3, 4, 5]))
case("matrix projection matrix",
     M("projection-matrix", vectors=[[1, 1]], answer=[["1/2", "1/2"], ["1/2", "1/2"]]),
     M("projection-matrix", vectors=[[1, 1]], answer=[[1, 0], [0, 1]]))
case("matrix least squares line",
     M("least-squares", A=[[1, 0], [1, 1], [1, 2]], b=[6, 0, 0], answer=[5, -3]),
     M("least-squares", A=[[1, 0], [1, 1], [1, 2]], b=[6, 0, 0], answer=[6, -3]))
case("matrix least squares, rank deficient, minimum norm",
     M("least-squares", **{"A": [[1, 2], [1, 2], [1, 2]], "b": [4, 6, 8], "answer": ["6/5", "12/5"], "min-norm": True}),
     M("least-squares", **{"A": [[1, 2], [1, 2], [1, 2]], "b": [4, 6, 8], "answer": [6, 0], "min-norm": True}))
case("matrix Gram-Schmidt",
     M("orthogonal-basis", vectors=[[1, 1, 0], [1, 0, 1]], answer=[[1, 1, 0], ["1/2", "-1/2", 1]]),
     M("orthogonal-basis", vectors=[[1, 1, 0], [1, 0, 1]], answer=[[1, 0, 1], ["1/2", "-1/2", 1]]))
case("matrix QR",
     M("qr", A=[[3, 0], [4, 5]], Q=[["3/5", "-4/5"], ["4/5", "3/5"]], R=[[5, 4], [0, 3]]),
     M("qr", A=[[3, 0], [4, 5]], Q=[["3/5", "-4/5"], ["4/5", "3/5"]], R=[[5, 4], [1, 3]]))
case("matrix LU",
     M("lu", A=[[2, 1], [6, 8]], L=[[1, 0], [3, 1]], U=[[2, 1], [0, 5]]),
     M("lu", A=[[2, 1], [6, 8]], L=[[1, 0], [3, 1]], U=[[2, 1], [0, 4]]))
case("matrix SVD singular values",
     M("svd", A=[[3, 0], [0, -2]], answer=[3, 2]),
     M("svd", A=[[3, 0], [0, -2]], answer=[3, -2]))
case("matrix characteristic polynomial",
     M("characteristic", A=[[1, 2], [3, 4]], var="lam", answer="lam**2 - 5*lam - 2"),
     M("characteristic", A=[[1, 2], [3, 4]], var="lam", answer="lam**2 - 5*lam + 2"))
case("matrix of a map on R^2",
     M("map-matrix", vars=["x", "y"], map=["2*x - y", "x + 3*y"], answer=[[2, -1], [1, 3]]),
     M("map-matrix", vars=["x", "y"], map=["2*x - y", "x + 3*y"], answer=[[2, 1], [-1, 3]]))
case("matrix of d/dx on polynomials",
     M("map-matrix", var="x", basis=["1", "x", "x**2"], transform="Derivative(f(x), x)", answer=[[0, 1, 0], [0, 0, 2], [0, 0, 0]]),
     M("map-matrix", var="x", basis=["1", "x", "x**2"], transform="Derivative(f(x), x)", answer=[[0, 1, 0], [0, 0, 1], [0, 0, 0]]))
case("matrix Markov steady state",
     M("steady-state", A=[["9/10", "1/2"], ["1/10", "1/2"]], answer=["5/6", "1/6"]),
     M("steady-state", A=[["9/10", "1/2"], ["1/10", "1/2"]], answer=[5, 1]))
case("matrix quadratic form",
     M("quadratic-form", vars=["x", "y"], form="3*x**2 + 4*x*y - y**2", answer=[[3, 2], [2, -1]]),
     M("quadratic-form", vars=["x", "y"], form="3*x**2 + 4*x*y - y**2", answer=[[3, 4], [0, -1]]))
case("matrix definiteness",
     M("definiteness", A=[[2, -1], [-1, 2]], answer="positive definite"),
     M("definiteness", A=[[1, 2], [2, 1]], answer="positive definite"))

def step_cases() -> list[tuple[str, dict, bool]]:
    """Walkthrough step chains: a correct intermediate expression passes; a wrong one fails."""
    base = {"type": "antiderivative", "var": "x", "integrand": "x*exp(x**2)", "answer": "exp(x**2)/2"}
    return [
        ("step with unevaluated Integral in u", {**base, "_step": "Integral(exp(u)/2, u)", "_sub": {"u": "x**2"}}, True),
        ("step with wrong constant", {**base, "_step": "Integral(exp(u), u)", "_sub": {"u": "x**2"}}, False),
        ("parts step", {"type": "antiderivative", "var": "x", "integrand": "x*cos(x)", "answer": "x*sin(x) + cos(x)", "_step": "x*sin(x) - Integral(sin(x), x)"}, True),
        ("parts step sign slip", {"type": "antiderivative", "var": "x", "integrand": "x*cos(x)", "answer": "x*sin(x) + cos(x)", "_step": "x*sin(x) + Integral(sin(x), x)"}, False),
    ]


def run_one(block: dict) -> str | None:
    try:
        b = {k: v for k, v in block.items() if not k.startswith("_")}
        checkers = vm.run_block(b)
        if "_step" in block:
            expr = vm.P(block["_step"])
            sub = vm.parse_sub(block.get("_sub"))
            for c in checkers:
                c(expr, sub)
        return None
    except vm.VerifyError as e:
        return str(e)


def latex_cases() -> list[tuple[str, str, dict, bool]]:
    """Displayed-answer LaTeX vs the verify target: (name, answer, verify block, should_match)."""
    d = lambda v: {"type": "definite", "var": "x", "integrand": "1", "lower": 0, "upper": 1, "value": v}  # noqa: E731
    return [
        ("latex: thousands separator", "$490{,}000\\pi \\approx 1.54\\times10^6$ J", d("490000*pi"), True),
        ("latex: thousands separator mismatch", "$490{,}000$", d("49000"), False),
        ("latex: \\sqrt3 shorthand", "$\\dfrac{\\sqrt3}{2}$", d("sqrt(3)/2"), True),
        ("latex: \\frac12 shorthand", "$\\frac12 - \\ln 2$", d("1/2 - log(2)"), True),
        ("latex: \\sqrt x without braces", "$f'(x) = 3 - \\dfrac{2}{\\sqrt x}$",
         {"type": "derivative", "var": "x", "f": "3*x - 4*sqrt(x)", "answer": "3 - 2/sqrt(x)"}, True),
        ("latex: derivative at a point shows the point", "$c = e - 1$",
         {"type": "derivative", "var": "x", "f": "log(x)", "at": "E - 1", "answer": "1/(E - 1)"}, True),
        ("latex: derivative at a point shows the value", "$f'(2) = 12$",
         {"type": "derivative", "var": "x", "f": "x**3", "at": 2, "answer": "12"}, True),
        ("latex: derivative at a point, wrong point", "$c = 3$",
         {"type": "derivative", "var": "x", "f": "x**2", "at": 2, "answer": "4"}, False),
        ("latex: wrong value is caught", "$\\dfrac{2\\pi}{15}$", d("pi/15"), False),
    ]


# --------------------------------------------------------------------------- physics: quantity (units-aware)
Q = {"type": "quantity", "given": {"v": "25 m/s", "mu": 0.7, "g": "9.8 m/s^2"}}
case("quantity: stopping distance",
     {**Q, "expr": "v**2/(2*mu*g)", "answer": "45.6 m"},
     {**Q, "expr": "v**2/(2*mu*g)", "answer": "48.0 m"})
case("quantity: wrong units caught even when the number matches",
     {**Q, "expr": "v**2/(2*mu*g)", "answer": "45.6 m"},
     {**Q, "expr": "v/(mu*g)*v/2", "answer": "45.6 m/s"})
case("quantity: dimensionally inconsistent formula",
     {**Q, "expr": "v/(mu*g)", "answer": "3.64 s"},
     {**Q, "expr": "v/(mu*g) + v", "answer": "3.64 s"})
case("quantity: milliradians (Rayleigh resolution)",
     {"type": "quantity", "given": {"lam": "550 nm", "D": "5.0 mm"}, "expr": "1.22*lam/D", "answer": "0.134 mrad"},
     {"type": "quantity", "given": {"lam": "550 nm", "D": "5.0 mm"}, "expr": "1.22*lam/D", "answer": "0.134 rad"})
case("quantity: prefixes and derived units (capacitor energy)",
     {"type": "quantity", "given": {"C": "47 uF", "V": "12 V"}, "expr": "C*V**2/2", "answer": "3.38 mJ"},
     {"type": "quantity", "given": {"C": "47 uF", "V": "12 V"}, "expr": "C*V**2/2", "answer": "3.38 J"})
case("quantity: angles in degrees, constants by name",
     {"type": "quantity", "given": {"v0": "20 m/s", "th": "30 deg", "g": "9.8 m/s^2"},
      "expr": "v0**2*sin(2*th)/g", "answer": "35.3 m"},
     {"type": "quantity", "given": {"v0": "20 m/s", "th": "30 deg", "g": "9.8 m/s^2"},
      "expr": "v0**2*sin(2*th*180/pi)/g", "answer": "35.3 m"})
case("quantity: Coulomb constant and unit products",
     {"type": "quantity", "given": {"q1": "2 uC", "q2": "-3 uC", "r": "5 cm"}, "expr": "ke*q1*q2/r**2", "answer": "-21.6 N"},
     {"type": "quantity", "given": {"q1": "2 uC", "q2": "-3 uC", "r": "5 cm"}, "expr": "ke*q1*q2/r", "answer": "-21.6 N"})
case("quantity: undefined symbol is an error",
     {"type": "quantity", "given": {"k": "200 N/m", "x": "0.1 m"}, "expr": "k*x**2/2", "answer": "1 N*m"},
     {"type": "quantity", "given": {"k": "200 N/m"}, "expr": "k*x**2/2", "answer": "1 J"})


def quantity_step_cases() -> list[tuple[str, dict, bool]]:
    base = {"type": "quantity", "given": {"m": "2 kg", "h": "5 m", "g": "9.8 m/s^2"}, "expr": "sqrt(2*g*h)", "answer": "9.90 m/s"}
    return [
        ("quantity: step expr matches", {"verify": base, "steps": [{"math": "v", "expr": "sqrt(2*g*h)"}]}, True),
        ("quantity: step expr wrong", {"verify": base, "steps": [{"math": "v", "expr": "sqrt(g*h)"}]}, False),
        ("quantity: step check inherits given",
         {"verify": base, "steps": [{"math": "U", "check": {"type": "quantity", "expr": "m*g*h", "answer": "98 J"}}]}, True),
        ("quantity: step check inherits given, wrong",
         {"verify": base, "steps": [{"math": "U", "check": {"type": "quantity", "expr": "m*g*h", "answer": "49 J"}}]}, False),
    ]


def quantity_latex_cases() -> list[tuple[str, str, dict, bool]]:
    b = {"type": "quantity", "given": {"q1": "2 uC", "q2": "3 uC", "r": "5 cm"}, "expr": "ke*q1*q2/r**2", "answer": "21.6 N"}
    e = {"type": "quantity", "given": {"C": "47 uF", "V": "12 V"}, "expr": "C*V**2/2", "answer": "3.38 mJ"}
    return [
        ("quantity display: number then unit text", "$21.6$ N", b, True),
        ("quantity display: \\text unit inside math", "$F = 21.6\\ \\text{N}$", b, True),
        ("quantity display: scientific notation, other unit", "$3.38\\times 10^{-3}\\,\\text{J}$", e, True),
        ("quantity display: micro prefix", "$3380\\ \\mu\\text{J}$", e, True),
        ("quantity display: wrong number caught", "$2.16$ N", b, False),
        ("quantity display: wrong unit caught", "$3.38$ J", e, False),
    ]


def run_latex(answer: str, block: dict) -> str | None:
    res = vm.ProblemResult(id="t", file="t")
    vm.latex_cross_check({"answer": answer, "verify": block}, res)
    if res.latex != "ok" and res.ok:
        return f"not cross-checked ({res.latex})"
    return None if res.ok else res.messages[0]


def main() -> int:
    failures = 0
    for name, answer, block, ok in latex_cases():
        err = run_latex(answer, block)
        if (err is None) != ok:
            failures += 1
            print(f"  ✗ {name}: expected {'match' if ok else 'mismatch'}, got {'match' if err is None else err}")
        else:
            print(f"  ✓ {name}")
    for name, block in GOOD:
        err = run_one(block)
        if err:
            failures += 1
            print(f"  ✗ {name}: correct block was REJECTED: {err}")
        else:
            print(f"  ✓ {name}: accepts correct work")
    for name, block in BAD:
        err = run_one(block)
        if err is None:
            failures += 1
            print(f"  ✗ {name}: wrong block was ACCEPTED")
        else:
            print(f"  ✓ {name}: rejects wrong work ({err[:70]})")
    for name, problem, ok in quantity_step_cases():
        res = vm.check_problem(("t", {"id": "t", **problem}))
        if res.ok != ok:
            failures += 1
            print(f"  ✗ {name}: expected {'pass' if ok else 'fail'}, got {res.messages}")
        else:
            print(f"  ✓ {name}")
    for name, answer, block, ok in quantity_latex_cases():
        err = run_latex(answer, block)
        if (err is None) != ok:
            failures += 1
            print(f"  ✗ {name}: expected {'match' if ok else 'mismatch'}, got {'match' if err is None else err}")
        else:
            print(f"  ✓ {name}")
    for name, block, ok in step_cases():
        err = run_one(block)
        if (err is None) != ok:
            failures += 1
            print(f"  ✗ {name}: expected {'pass' if ok else 'fail'}, got {'pass' if err is None else 'fail: ' + err}")
        else:
            print(f"  ✓ {name}")
    total = len(GOOD) + len(BAD) + len(step_cases()) + len(latex_cases()) + len(quantity_step_cases()) + len(quantity_latex_cases())
    print(f"\ntest:verifier: {total - failures}/{total} passed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
