import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { TAYLOR, taylorPoly, type TaylorKind } from "./series";

const META: Record<TaylorKind, { label: string; tex: string; y: [number, number] }> = {
  exp: { label: "eˣ", tex: "e^x", y: [-2, 8] },
  sin: { label: "sin x", tex: "\\sin x", y: [-2.5, 2.5] },
  cos: { label: "cos x", tex: "\\cos x", y: [-2.5, 2.5] },
  ln1p: { label: "ln(1+x)", tex: "\\ln(1 + x)", y: [-3, 2.5] },
  geometric: { label: "1/(1−x)", tex: "\\frac{1}{1 - x}", y: [-3, 6] },
  atan: { label: "arctan x", tex: "\\arctan x", y: [-2.5, 2.5] },
  sqrt1p: { label: "√(1+x)", tex: "\\sqrt{1 + x}", y: [-1, 3] },
};

/** A function and its degree-n Maclaurin polynomial, with the error at a chosen x and the interval of convergence. */
export default function TaylorExplorer({ fn: f0 = "sin" as TaylorKind, n: n0 = 3 }: { fn?: TaylorKind; n?: number }) {
  const [kind, setKind] = useState<TaylorKind>(f0);
  const [n, setN] = useState(n0);
  const [x0, setX0] = useState(0.5);
  const info = TAYLOR[kind];
  const m = META[kind];
  const X = 6;
  const R = info.radius;
  const fx = info.f;
  const inDomain = (x: number) => x > info.domain[0] + 1e-6 && x < info.domain[1] && !(kind === "geometric" && Math.abs(1 - x) < 0.05);
  const Tn = useMemo(() => (x: number) => taylorPoly(kind, n, x), [kind, n]);
  const exact = inDomain(x0) ? fx(x0) : NaN;
  const approx = Tn(x0);
  const clampY = (y: number) => Math.max(m.y[0] - 1, Math.min(m.y[1] + 1, y));

  return (
    <WidgetFrame
      title="Taylor polynomials"
      controls={
        <>
          <Segmented label="Function" value={kind} onChange={setKind} options={(Object.keys(META) as TaylorKind[]).map((v) => ({ value: v, label: META[v].label }))} />
          <Slider label="Degree n" value={n} min={0} max={25} step={1} onChange={setN} />
          <Slider label="Evaluate at x" value={x0} min={-X + 0.5} max={X - 0.5} step={0.05} onChange={setX0} format={(x) => x.toFixed(2)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`f(x) = ${m.tex},\\quad T_{${n}}(${x0.toFixed(2)}) \\approx ${approx.toPrecision(7)},\\quad f(${x0.toFixed(2)}) ${Number.isFinite(exact) ? `\\approx ${exact.toPrecision(7)},\\quad \\text{error} \\approx ${Math.abs(exact - approx).toExponential(2)}` : "\\text{ undefined}"}`}
            />
          </p>
          <p className="text-muted">
            White: <Tex tex="f" />. Colored: <Tex tex={`T_{${n}}`} />.{" "}
            {Number.isFinite(R) ? (
              <>The shaded band is the interval of convergence, radius <Tex tex={`R = ${R}`} />. Outside it, raising the degree makes things worse, not better.</>
            ) : (
              <>The series converges for every <Tex tex="x" /> (<Tex tex="R = \infty" />), but far from 0 you need a high degree.</>
            )}
          </p>
        </div>
      }
    >
      <Mafs height={280} viewBox={{ x: [-X, X], y: m.y, padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        {Number.isFinite(R) && (
          <>
            <Line.Segment point1={[-R, m.y[0]]} point2={[-R, m.y[1]]} color="#FFB36B" style="dashed" />
            <Line.Segment point1={[R, m.y[0]]} point2={[R, m.y[1]]} color="#FFB36B" style="dashed" />
          </>
        )}
        <Plot.OfX y={(x) => (inDomain(x) ? fx(x) : NaN)} color="#F0F0F0" weight={2} />
        <Plot.OfX y={(x) => clampY(Tn(x))} color="var(--accent)" weight={2.5} />
        {Number.isFinite(exact) && <Point x={x0} y={clampY(exact)} color="#F0F0F0" />}
        <Point x={x0} y={clampY(approx)} color="var(--accent)" />
      </Mafs>
    </WidgetFrame>
  );
}
