"""Linear algebra checks for verify_math.py: the `matrix` verify type.

Every check is exact (SymPy rational arithmetic), never a numeric sample, unless the block
sets `tol` (then entries are compared numerically within tol). Matrices are written as lists
of rows; a flat list is a column vector. Entries are SymPy strings or numbers.

    verify:
      type: matrix
      op: <one of OPS below>
      ...fields for that op...

Ops and their fields (A is a matrix; vectors are flat lists; `answer: none` where noted):

  equal                expr (SymPy, may use names from `mats`), answer (matrix, vector or scalar)
                       mats: {A: [[..]], B: [[..]]}  e.g. expr: 'A*B - 2*A.T', expr: 'A.det()'
  rref                 A, answer                    answer is exactly rref(A)
  echelon              A, answer                    answer is in echelon form and row-equivalent to A
  inverse              A, answer | none             A * answer = I (none: A is singular)
  solve                A, b, answer | none, params  every parameter value solves Ax = b, and the
                                                    number of params equals the nullity (complete set)
  basis                space, answer (list of vectors) + A / vectors / value
                       space: null | col | row | left-null | eigen (A, value) | span (vectors) |
                       complement (vectors: W⊥)     answer is independent, inside the space, and
                                                    has dim(space) vectors
  independent          vectors, answer true/false
  in-span              vectors, target, answer true/false, optional coeffs (checked if given)
  coords               basis, vector, answer        sum answer_i basis_i = vector, basis independent
  change-of-basis      from, to, answer             columns of answer are the `to`-coordinates of the
                                                    `from` vectors:  To * answer = From
  diagonalize          A, P, D | answer: none       D diagonal, P invertible, AP = PD
                       orthogonal: true             also P^T P = I
  projection           vectors, target, answer      answer in span(vectors), target - answer ⊥ each
  projection-matrix    vectors, answer              P^2 = P = P^T, P w = w for each w, rank = dim W
  least-squares        A, b, answer, min-norm       A^T (A x - b) = 0; with dependent columns set
                                                    min-norm: true (answer must lie in Row A = pseudoinverse)
  orthogonal-basis     vectors, answer, normalize (bool, default false), ordered (default true)
                                                    pairwise orthogonal (unit if normalize), spans
                                                    match prefix by prefix (Gram-Schmidt order)
  qr                   A, Q, R                      Q^T Q = I, R upper triangular, QR = A
  lu                   A, L, U, optional P          L unit lower, U upper, LU = A (or PA)
  svd                  A, answer (singular values, any order) and optional U, S, V
                                                    (U^T U = I, V^T V = I, U S V^T = A)
  characteristic       A, var, answer               det(λI - A) or det(A - λI)
  map-matrix           vars + map (list of output expressions)      answer * vars = map
                       or var, basis, codomain (default basis), transform (uses f(var))
                                                    column j = codomain-coordinates of T(basis_j)
  steady-state         A (column-stochastic), answer    A v = v, entries sum to 1, all >= 0
  quadratic-form       vars, form, answer           answer symmetric, x^T answer x = form
  definiteness         A, answer: positive definite | negative definite | indefinite |
                       positive semidefinite | negative semidefinite
"""

from __future__ import annotations

from typing import Any, Callable

import sympy as sp
from sympy.parsing.sympy_parser import parse_expr

OPS = (
    "equal", "rref", "echelon", "inverse", "solve", "basis", "independent", "in-span", "coords",
    "change-of-basis", "diagonalize", "projection", "projection-matrix", "least-squares",
    "orthogonal-basis", "qr", "lu", "svd", "characteristic", "map-matrix", "steady-state",
    "quadratic-form", "definiteness",
)

DEFINITENESS = ("positive definite", "negative definite", "indefinite", "positive semidefinite", "negative semidefinite")


class Ctx:
    """Helpers handed over by verify_math (avoids a circular import)."""

    def __init__(self, P: Callable[[Any], sp.Expr], err: type[Exception], funcs: dict, sym: Callable[[str], sp.Symbol], transforms):
        self.P, self.Err, self.funcs, self.sym, self.transforms = P, err, funcs, sym, transforms


def check(b: dict, c: Ctx) -> Callable[[sp.Expr, dict], None]:
    op = b.get("op")
    if op not in OPS:
        raise c.Err(f"matrix: op must be one of {', '.join(OPS)} (got {op!r})")
    return _Checker(b, c).run(op)


class _Checker:
    def __init__(self, b: dict, c: Ctx):
        self.b, self.c, self.Err = b, c, c.Err
        self.tol = float(b["tol"]) if b.get("tol") is not None else None

    # ------------------------------------------------------------------ parsing helpers

    def need(self, *keys: str) -> None:
        missing = [k for k in keys if k not in self.b]
        if missing:
            raise self.Err(f"matrix op '{self.b.get('op')}' needs field(s): {', '.join(missing)}")

    def mat(self, spec: Any, what: str = "matrix") -> sp.Matrix:
        if isinstance(spec, sp.MatrixBase):
            return sp.Matrix(spec)
        if not isinstance(spec, (list, tuple)) or not spec:
            raise self.Err(f"{what} must be a non-empty list (rows, or a flat list for a column vector)")
        if all(isinstance(r, (list, tuple)) for r in spec):
            widths = {len(r) for r in spec}
            if len(widths) != 1:
                raise self.Err(f"{what}: rows have different lengths")
            return sp.Matrix([[self.c.P(x) for x in r] for r in spec])
        if any(isinstance(r, (list, tuple)) for r in spec):
            raise self.Err(f"{what}: mix of rows and scalars")
        return sp.Matrix([self.c.P(x) for x in spec])

    def vecs(self, spec: Any, what: str) -> list[sp.Matrix]:
        if not isinstance(spec, (list, tuple)) or not spec or not all(isinstance(v, (list, tuple)) for v in spec):
            raise self.Err(f"{what} must be a list of vectors (each a flat list)")
        out = [self.mat(list(v), what) for v in spec]
        n = {v.rows for v in out}
        if len(n) != 1:
            raise self.Err(f"{what}: vectors have different lengths")
        return out

    def is_none(self, v: Any) -> bool:
        return isinstance(v, str) and v.strip().lower() in ("none", "no solution", "singular", "not diagonalizable")

    def expr(self, text: str, mats: dict[str, sp.Matrix]) -> Any:
        names = set(__import__("re").findall(r"[A-Za-z_][A-Za-z_0-9]*", text))
        local = dict(self.c.funcs)
        local.update({"eye": sp.eye, "zeros": sp.zeros, "ones": sp.ones, "diag": sp.diag, "Function": sp.Function})
        for n in names:
            if n not in local:
                local[n] = self.c.sym(n)
        local.update(mats)
        return parse_expr(text, local_dict=local, transformations=self.c.transforms, evaluate=True)

    # ------------------------------------------------------------------ comparison helpers

    def zero(self, e: sp.Expr) -> bool:
        if self.tol is not None:
            try:
                return abs(complex(sp.N(e))) <= self.tol
            except TypeError:
                pass
        return sp.simplify(e) == 0

    def same(self, X: Any, Y: Any, what: str) -> None:
        if isinstance(X, sp.MatrixBase) or isinstance(Y, sp.MatrixBase):
            if not (isinstance(X, sp.MatrixBase) and isinstance(Y, sp.MatrixBase)):
                raise self.Err(f"{what}: one side is a matrix and the other a scalar")
            if X.shape != Y.shape:
                raise self.Err(f"{what}: shape {X.shape} vs {Y.shape}")
            for i in range(X.rows):
                for j in range(X.cols):
                    if not self.zero(X[i, j] - Y[i, j]):
                        raise self.Err(f"{what}: entry ({i + 1},{j + 1}) is {sp.simplify(X[i, j])}, expected {sp.simplify(Y[i, j])}")
            return
        if not self.zero(sp.sympify(X) - sp.sympify(Y)):
            raise self.Err(f"{what}: {sp.simplify(X)} vs {sp.simplify(Y)}")

    def is_zero_mat(self, M: sp.Matrix) -> bool:
        return all(self.zero(x) for x in M)

    def rank(self, M: sp.Matrix) -> int:
        return M.applyfunc(sp.nsimplify if self.tol is not None else (lambda z: z)).rank(simplify=True)

    def bool_answer(self, key: str = "answer") -> bool:
        v = self.b.get(key)
        if isinstance(v, bool):
            return v
        if isinstance(v, str) and v.strip().lower() in ("true", "yes", "false", "no"):
            return v.strip().lower() in ("true", "yes")
        raise self.Err(f"{key} must be true or false")

    def no_steps(self) -> Callable[[sp.Expr, dict], None]:
        def step(e: sp.Expr, s: dict) -> None:
            raise self.Err("matrix problems check walkthrough steps with `check:` blocks, not `expr:`")

        return step

    # ------------------------------------------------------------------ ops

    def run(self, op: str) -> Callable[[sp.Expr, dict], None]:
        return getattr(self, "op_" + op.replace("-", "_"))()

    def op_equal(self):
        self.need("expr", "answer")
        mats = {str(k): self.mat(v, f"mats.{k}") for k, v in (self.b.get("mats") or {}).items()}
        got = self.expr(str(self.b["expr"]), mats)
        ans = self.b["answer"]
        want = self.mat(ans, "answer") if isinstance(ans, (list, tuple)) else self.c.P(ans)
        if isinstance(got, sp.MatrixBase) and got.shape == (1, 1) and not isinstance(want, sp.MatrixBase):
            got = got[0, 0]
        self.same(got, want, "value")
        if isinstance(want, sp.MatrixBase):
            return self.no_steps()
        return lambda e, s: self.same(e.subs(s) if s else e, want, "step")

    def op_rref(self):
        self.need("A", "answer")
        A, R = self.mat(self.b["A"], "A"), self.mat(self.b["answer"], "answer")
        self.same(R, A.rref(simplify=True)[0], "rref")
        return self.no_steps()

    def op_echelon(self):
        self.need("A", "answer")
        A, R = self.mat(self.b["A"], "A"), self.mat(self.b["answer"], "answer")
        if R.shape != A.shape:
            raise self.Err("echelon form has the wrong shape")
        last = -1
        seen_zero_row = False
        for i in range(R.rows):
            nz = [j for j in range(R.cols) if not self.zero(R[i, j])]
            if not nz:
                seen_zero_row = True
                continue
            if seen_zero_row:
                raise self.Err(f"row {i + 1} is nonzero below a zero row")
            if nz[0] <= last:
                raise self.Err(f"row {i + 1}: its leading entry is not to the right of the one above")
            last = nz[0]
        self.same(R.rref(simplify=True)[0], A.rref(simplify=True)[0], "not row-equivalent to A (rref differs)")
        return self.no_steps()

    def op_inverse(self):
        self.need("A", "answer")
        A = self.mat(self.b["A"], "A")
        if A.rows != A.cols:
            raise self.Err("inverse needs a square matrix")
        if self.is_none(self.b["answer"]):
            if not self.zero(A.det()):
                raise self.Err(f"A is invertible (det = {sp.simplify(A.det())}), but the answer says singular")
            return self.no_steps()
        X = self.mat(self.b["answer"], "answer")
        self.same(A * X, sp.eye(A.rows), "A times the answer")
        return self.no_steps()

    def op_solve(self):
        self.need("A", "b", "answer")
        A, bb = self.mat(self.b["A"], "A"), self.mat(self.b["b"], "b")
        if bb.rows != A.rows:
            raise self.Err("b has the wrong length")
        if self.is_none(self.b["answer"]):
            if A.rank() == A.row_join(bb).rank():
                raise self.Err("the system is consistent, but the answer says no solution")
            return self.no_steps()
        x = self.mat(self.b["answer"], "answer")
        if x.rows != A.cols:
            raise self.Err(f"answer needs {A.cols} entries")
        params = [self.c.sym(str(p)) for p in (self.b.get("params") or [])]
        extra = x.free_symbols - set(params)
        if extra:
            raise self.Err(f"answer uses {sorted(map(str, extra))}; list free parameters in `params`")
        R = (A * x - bb).applyfunc(sp.expand)
        if not self.is_zero_mat(R):
            raise self.Err(f"A x - b = {list(R.applyfunc(sp.simplify))}, not 0")
        nullity = A.cols - A.rank()
        if len(params) != nullity:
            raise self.Err(f"the solution set has {nullity} free parameter(s); the answer has {len(params)}")
        if params:
            J = x.jacobian(params)
            if J.free_symbols & set(params) or J.rank() != len(params):
                raise self.Err("the parameter directions are not independent (the answer misses part of the solution set)")
        return self.no_steps()

    def space_basis(self) -> tuple[list[sp.Matrix], int, Callable[[sp.Matrix], bool]]:
        raw = self.b.get("space", "")
        space = "null" if raw is None else str(raw).strip()  # YAML reads a bare `null` as None
        if space in ("null", "col", "row", "left-null", "eigen"):
            self.need("A")
            A = self.mat(self.b["A"], "A")
            if space == "eigen":
                self.need("value")
                A = A - self.c.P(self.b["value"]) * sp.eye(A.rows)
                space = "null"
            if space == "null":
                return A.nullspace(), A.cols, lambda v: self.is_zero_mat(A * v)
            if space == "left-null":
                return A.T.nullspace(), A.rows, lambda v: self.is_zero_mat(A.T * v)
            M = A if space == "col" else A.T
            r = M.rank()
            return M.columnspace(), M.rows, lambda v: M.row_join(v).rank() == r
        if space in ("span", "complement"):
            self.need("vectors")
            W = self.vecs(self.b["vectors"], "vectors")
            M = sp.Matrix.hstack(*W)
            if space == "span":
                r = M.rank()
                return M.columnspace(), M.rows, lambda v: M.row_join(v).rank() == r
            return M.T.nullspace(), M.rows, lambda v: self.is_zero_mat(M.T * v)
        raise self.Err("space must be null, col, row, left-null, eigen, span or complement")

    def op_basis(self):
        self.need("answer")
        if "space" not in self.b:
            raise self.Err("basis needs `space`")
        ref, n, inside = self.space_basis()
        ans = self.b["answer"]
        if ans in ([], "none", "empty") or (isinstance(ans, str) and self.is_none(ans)):
            if ref:
                raise self.Err(f"the space has dimension {len(ref)}, but the answer is empty")
            return self.no_steps()
        V = self.vecs(ans, "answer")
        if V[0].rows != n:
            raise self.Err(f"basis vectors must have {n} entries")
        for k, v in enumerate(V):
            if not inside(v):
                raise self.Err(f"vector {k + 1} {list(v)} is not in the space")
        if sp.Matrix.hstack(*V).rank() != len(V):
            raise self.Err("the answer vectors are dependent")
        if len(V) != len(ref):
            raise self.Err(f"the space has dimension {len(ref)}; the answer has {len(V)} vectors")
        return self.no_steps()

    def op_independent(self):
        self.need("vectors", "answer")
        V = self.vecs(self.b["vectors"], "vectors")
        ind = sp.Matrix.hstack(*V).rank() == len(V)
        if ind != self.bool_answer():
            raise self.Err(f"the vectors are {'independent' if ind else 'dependent'}")
        return self.no_steps()

    def op_in_span(self):
        self.need("vectors", "target", "answer")
        V, t = self.vecs(self.b["vectors"], "vectors"), self.mat(self.b["target"], "target")
        M = sp.Matrix.hstack(*V)
        inside = M.rank() == M.row_join(t).rank()
        if inside != self.bool_answer():
            raise self.Err(f"the target is {'in' if inside else 'not in'} the span")
        if self.b.get("coeffs") is not None:
            cc = self.mat(self.b["coeffs"], "coeffs")
            self.same(M * cc, t, "combination with the stated coeffs")
        return self.no_steps()

    def op_coords(self):
        self.need("basis", "vector", "answer")
        B, v, x = self.vecs(self.b["basis"], "basis"), self.mat(self.b["vector"], "vector"), self.mat(self.b["answer"], "answer")
        M = sp.Matrix.hstack(*B)
        if M.rank() != len(B):
            raise self.Err("the basis vectors are dependent")
        self.same(M * x, v, "sum of coords times basis vectors")
        return self.no_steps()

    def op_change_of_basis(self):
        self.need("from", "to", "answer")
        F, T = sp.Matrix.hstack(*self.vecs(self.b["from"], "from")), sp.Matrix.hstack(*self.vecs(self.b["to"], "to"))
        if T.rank() != T.cols or F.rank() != F.cols:
            raise self.Err("both bases must be independent")
        self.same(T * self.mat(self.b["answer"], "answer"), F, "To * answer vs From")
        return self.no_steps()

    def op_diagonalize(self):
        self.need("A")
        A = self.mat(self.b["A"], "A")
        if self.is_none(self.b.get("answer")):
            if A.is_diagonalizable():
                raise self.Err("A is diagonalizable, but the answer says it is not")
            return self.no_steps()
        self.need("P", "D")
        Pm, D = self.mat(self.b["P"], "P"), self.mat(self.b["D"], "D")
        if any(not self.zero(D[i, j]) for i in range(D.rows) for j in range(D.cols) if i != j):
            raise self.Err("D is not diagonal")
        if self.zero(Pm.det()):
            raise self.Err("P is not invertible")
        self.same(A * Pm, Pm * D, "AP vs PD")
        if self.b.get("orthogonal"):
            self.same(Pm.T * Pm, sp.eye(Pm.cols), "P^T P (orthogonal diagonalization needs orthonormal columns)")
        return self.no_steps()

    def op_projection(self):
        self.need("vectors", "target", "answer")
        V, t, p = self.vecs(self.b["vectors"], "vectors"), self.mat(self.b["target"], "target"), self.mat(self.b["answer"], "answer")
        M = sp.Matrix.hstack(*V)
        if M.row_join(p).rank() != M.rank():
            raise self.Err("the answer is not in the subspace")
        r = t - p
        for k, v in enumerate(V):
            if not self.zero(v.dot(r)):
                raise self.Err(f"target minus answer is not orthogonal to vector {k + 1}")
        return self.no_steps()

    def op_projection_matrix(self):
        self.need("vectors", "answer")
        V, Pm = self.vecs(self.b["vectors"], "vectors"), self.mat(self.b["answer"], "answer")
        self.same(Pm * Pm, Pm, "P^2 vs P")
        self.same(Pm.T, Pm, "P^T vs P")
        for k, v in enumerate(V):
            self.same(Pm * v, v, f"P times vector {k + 1}")
        if self.rank(Pm) != sp.Matrix.hstack(*V).rank():
            raise self.Err("P has the wrong rank (it projects onto a bigger space)")
        return self.no_steps()

    def op_least_squares(self):
        self.need("A", "b", "answer")
        A, bb, x = self.mat(self.b["A"], "A"), self.mat(self.b["b"], "b"), self.mat(self.b["answer"], "answer")
        R = A.T * (A * x - bb)
        if not self.is_zero_mat(R):
            raise self.Err(f"normal equations fail: A^T(Ax - b) = {list(R.applyfunc(lambda z: sp.N(z, 6)))}")
        if self.b.get("min-norm"):
            for k, z in enumerate(A.nullspace()):
                if not self.zero(z.dot(x)):
                    raise self.Err("not the minimum-norm solution: x has a component in Nul A")
        elif A.rank() != A.cols:
            raise self.Err("A has dependent columns, so least squares has many solutions; set `min-norm: true` for the pseudoinverse one")
        return self.no_steps()

    def op_orthogonal_basis(self):
        self.need("vectors", "answer")
        V, U = self.vecs(self.b["vectors"], "vectors"), self.vecs(self.b["answer"], "answer")
        for i in range(len(U)):
            if self.zero(U[i].dot(U[i])):
                raise self.Err(f"answer vector {i + 1} is zero")
            if self.b.get("normalize") and not self.zero(U[i].dot(U[i]) - 1):
                raise self.Err(f"answer vector {i + 1} is not a unit vector")
            for j in range(i):
                if not self.zero(U[i].dot(U[j])):
                    raise self.Err(f"answer vectors {j + 1} and {i + 1} are not orthogonal")
        M = sp.Matrix.hstack(*V)
        if len(U) != M.rank():
            raise self.Err(f"the span has dimension {M.rank()}; the answer has {len(U)} vectors")
        ordered = self.b.get("ordered", True)
        ks = range(1, len(U) + 1) if ordered else [len(U)]
        for k in ks:
            A1, B1 = sp.Matrix.hstack(*V[:k]), sp.Matrix.hstack(*U[:k])
            r = A1.rank()
            if A1.row_join(B1).rank() != r or B1.rank() != r:
                raise self.Err(f"span of the first {k} answer vectors differs from the span of the first {k} inputs" if ordered else "spans differ")
        return self.no_steps()

    def op_qr(self):
        self.need("A", "Q", "R")
        A, Q, R = self.mat(self.b["A"], "A"), self.mat(self.b["Q"], "Q"), self.mat(self.b["R"], "R")
        self.same(Q.T * Q, sp.eye(Q.cols), "Q^T Q")
        if any(not self.zero(R[i, j]) for i in range(R.rows) for j in range(min(i, R.cols))):
            raise self.Err("R is not upper triangular")
        self.same(Q * R, A, "QR vs A")
        return self.no_steps()

    def op_lu(self):
        self.need("A", "L", "U")
        A, L, U = self.mat(self.b["A"], "A"), self.mat(self.b["L"], "L"), self.mat(self.b["U"], "U")
        if any(not self.zero(L[i, j]) for i in range(L.rows) for j in range(i + 1, L.cols)):
            raise self.Err("L is not lower triangular")
        if any(not self.zero(L[i, i] - 1) for i in range(min(L.shape))):
            raise self.Err("L needs 1s on its diagonal")
        if any(not self.zero(U[i, j]) for i in range(U.rows) for j in range(min(i, U.cols))):
            raise self.Err("U is not upper triangular")
        PA = self.mat(self.b["P"], "P") * A if self.b.get("P") is not None else A
        self.same(L * U, PA, "LU vs " + ("PA" if self.b.get("P") is not None else "A"))
        return self.no_steps()

    def op_svd(self):
        self.need("A", "answer")
        A = self.mat(self.b["A"], "A")
        want = sorted((sp.nsimplify(self.c.P(s)) for s in self.b["answer"]), key=lambda z: -float(z))
        evs = []
        for val, mult in (A.T * A).eigenvals().items():
            evs += [sp.sqrt(sp.nsimplify(val))] * mult
        evs = sorted(evs, key=lambda z: -float(z))[: min(A.shape)]
        if len(want) != len(evs) or any(not self.zero(a - c) for a, c in zip(want, evs)):
            raise self.Err(f"singular values are {evs}, stated {want}")
        if all(k in self.b for k in ("U", "S", "V")):
            U, S, V = self.mat(self.b["U"], "U"), self.mat(self.b["S"], "S"), self.mat(self.b["V"], "V")
            self.same(U.T * U, sp.eye(U.cols), "U^T U")
            self.same(V.T * V, sp.eye(V.cols), "V^T V")
            self.same(U * S * V.T, A, "U S V^T vs A")
        return self.no_steps()

    def op_characteristic(self):
        self.need("A", "var", "answer")
        A, lam = self.mat(self.b["A"], "A"), self.c.sym(str(self.b["var"]))
        ans = self.c.P(self.b["answer"])
        p1 = (lam * sp.eye(A.rows) - A).det()
        if not (self.zero(sp.expand(ans - p1)) or self.zero(sp.expand(ans - (A - lam * sp.eye(A.rows)).det()))):
            raise self.Err(f"characteristic polynomial is {sp.factor(p1)} (up to sign), stated {ans}")
        q = (A - lam * sp.eye(A.rows)).det()

        def step(e: sp.Expr, ssub: dict) -> None:
            e = e.subs(ssub) if ssub else e
            if not any(self.zero(sp.expand(e - t)) for t in (p1, q)):
                raise self.Err("step is not the characteristic polynomial")

        return step

    def op_map_matrix(self):
        self.need("answer")
        M = self.mat(self.b["answer"], "answer")
        if "map" in self.b:
            self.need("vars")
            xs = sp.Matrix([self.c.sym(str(v)) for v in self.b["vars"]])
            out = self.mat(list(self.b["map"]), "map")
            self.same((M * xs).applyfunc(sp.expand), out.applyfunc(sp.expand), "answer times the input vs the map")
            return self.no_steps()
        self.need("var", "basis", "transform")
        x = self.c.sym(str(self.b["var"]))
        basis = [self.c.P(e) for e in self.b["basis"]]
        cod = [self.c.P(e) for e in (self.b.get("codomain") or self.b["basis"])]
        f = sp.Function("f")
        T = self.expr(str(self.b["transform"]), {"f": f})
        if M.shape != (len(cod), len(basis)):
            raise self.Err(f"answer must be {len(cod)}x{len(basis)}")
        for j, bj in enumerate(basis):
            img = sp.expand(T.replace(f, sp.Lambda(x, bj)).doit())
            col = M[:, j]
            combo = sp.expand(sum(col[i] * cod[i] for i in range(len(cod))))
            if not self.zero(sp.expand(img - combo)):
                raise self.Err(f"column {j + 1}: T({bj}) = {img}, but the column gives {combo}")
        return self.no_steps()

    def op_steady_state(self):
        self.need("A", "answer")
        A, v = self.mat(self.b["A"], "A"), self.mat(self.b["answer"], "answer")
        for j in range(A.cols):
            if not self.zero(sum(A[:, j]) - 1):
                raise self.Err(f"column {j + 1} of A does not sum to 1 (use a column-stochastic matrix)")
        self.same(A * v, v, "A v vs v")
        if not self.zero(sum(v) - 1):
            raise self.Err("entries of the steady state must sum to 1")
        if any(float(sp.N(e)) < -1e-12 for e in v):
            raise self.Err("a probability vector has no negative entries")
        return self.no_steps()

    def op_quadratic_form(self):
        self.need("vars", "form", "answer")
        xs = sp.Matrix([self.c.sym(str(v)) for v in self.b["vars"]])
        A = self.mat(self.b["answer"], "answer")
        self.same(A.T, A, "answer must be symmetric")
        self.same(sp.expand((xs.T * A * xs)[0, 0]), sp.expand(self.c.P(self.b["form"])), "x^T A x vs the form")
        return self.no_steps()

    def op_definiteness(self):
        self.need("A", "answer")
        A = self.mat(self.b["A"], "A")
        self.same(A.T, A, "definiteness needs a symmetric matrix")
        evs = [sp.nsimplify(e) for e, m in A.eigenvals().items() for _ in range(m)]
        pos = sum(1 for e in evs if e > 0)
        neg = sum(1 for e in evs if e < 0)
        n = len(evs)
        if pos == n:
            kind = "positive definite"
        elif neg == n:
            kind = "negative definite"
        elif pos and neg:
            kind = "indefinite"
        elif neg == 0:
            kind = "positive semidefinite"
        else:
            kind = "negative semidefinite"
        stated = str(self.b["answer"]).strip().lower()
        if stated not in DEFINITENESS:
            raise self.Err(f"answer must be one of {', '.join(DEFINITENESS)}")
        if stated != kind:
            raise self.Err(f"A is {kind} (eigenvalues {evs}), stated {stated}")
        return self.no_steps()
