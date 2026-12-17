import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, WidgetFrame } from "./WidgetFrame";
import { linearFit, mulberry32, niceTicks, regressionDataset, scale, type Pt, type RegressionDataset } from "./engstats";

const W = 400;
const H = 230;
const RH = 110;
const M = { l: 40, r: 10, t: 10, b: 26 };
const X0 = -5;
const X1 = 95;
const Y0 = 1;
const Y1 = 4;
const btn =
  "cursor-pointer rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-40";

const DATASETS: { value: RegressionDataset; label: string }[] = [
  { value: "thermistor", label: "Thermistor" },
  { value: "random", label: "Random" },
  { value: "outlier", label: "With outlier" },
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Draggable scatter with its least-squares line and residual plot:
 * calibration of a temperature sensor, and what one bad point does.
 */
export default function RegressionFit({ dataset: ds0 = "thermistor" }: { dataset?: RegressionDataset }) {
  const [dataset, setDataset] = useState<RegressionDataset>(ds0);
  const [seed, setSeed] = useState(1);
  const [pts, setPts] = useState<Pt[]>(() => regressionDataset(ds0, 1));
  const [sel, setSel] = useState<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const addCount = useRef(0);

  const fit = useMemo(() => linearFit(pts), [pts]);
  const sx = scale(X0, X1, M.l, W - M.r);
  const sy = scale(Y0, Y1, H - M.b, M.t);
  const rMax = Math.max(0.1, ...fit.residuals.map((e) => Math.abs(e))) * 1.15;
  const ry = scale(-rMax, rMax, RH - 20, 8);
  const invX = scale(M.l, W - M.r, X0, X1);
  const invY = scale(H - M.b, M.t, Y0, Y1);

  const load = (d: RegressionDataset, s = seed) => {
    setDataset(d);
    setPts(regressionDataset(d, s));
    setSel(null);
  };

  const toData = (e: PointerEvent): Pt | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    return { x: clamp(Math.round(invX(px) * 2) / 2, 0, 90), y: clamp(Math.round(invY(py) * 100) / 100, Y0 + 0.05, Y1 - 0.05) };
  };

  const move = (i: number, p: Pt) => setPts((old) => old.map((q, j) => (j === i ? p : q)));

  const onKey = (i: number) => (e: KeyboardEvent) => {
    const p = pts[i];
    if (!p) return;
    const big = e.shiftKey ? 5 : 1;
    const d: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, 0.01],
      ArrowDown: [0, -0.01],
    };
    const v = d[e.key];
    if (!v) return;
    e.preventDefault();
    move(i, { x: clamp(p.x + v[0] * big, 0, 90), y: clamp(Math.round((p.y + v[1] * big) * 100) / 100, Y0 + 0.05, Y1 - 0.05) });
  };

  const addPoint = () => {
    const rng = mulberry32(1000 + addCount.current++);
    const x = Math.round(5 + 80 * rng());
    const y = clamp(Math.round((fit.intercept + fit.slope * x + (rng() - 0.5) * 0.3) * 100) / 100, Y0 + 0.05, Y1 - 0.05);
    setPts((old) => [...old, { x, y }]);
    setSel(pts.length);
  };
  const removePoint = () => {
    const i = sel ?? pts.length - 1;
    setPts((old) => old.filter((_, j) => j !== i));
    setSel(null);
  };

  const xt = niceTicks(0, 90, 6);
  const yt = niceTicks(Y0, Y1, 6);
  const f2 = (v: number, d = 3) => (Number.isFinite(v) ? v.toFixed(d) : "—");
  const sgn = fit.intercept >= 0 ? "" : "-";

  return (
    <WidgetFrame
      title="Least-squares calibration line"
      controls={
        <>
          <Segmented label="Data" value={dataset} onChange={(d) => load(d)} options={DATASETS} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">Points</span>
            <button type="button" className={btn} onClick={addPoint} disabled={pts.length >= 30}>
              + Add point
            </button>
            <button type="button" className={btn} onClick={removePoint} disabled={pts.length <= 3}>
              − Remove {sel !== null ? "selected" : "last"} point
            </button>
            <button type="button" className={btn} onClick={() => load(dataset)}>
              Reset
            </button>
            {dataset === "random" && (
              <button
                type="button"
                className={btn}
                onClick={() => {
                  const s = seed + 1;
                  setSeed(s);
                  load("random", s);
                }}
              >
                New sample
              </button>
            )}
          </div>
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`\\hat V = ${f2(fit.intercept)} ${fit.slope >= 0 ? "+" : "-"} ${f2(Math.abs(fit.slope), 4)}\\,T`} />
            <span className="text-muted"> (V, with T in °C)</span>
          </p>
          <p className="font-mono text-xs text-ink">
            slope b₁ = {f2(fit.slope * 1000, 2)} mV/°C · intercept b₀ = {sgn}
            {f2(Math.abs(fit.intercept))} V · r = {f2(fit.r)} · R² = {f2(fit.r2)} · s = {f2(fit.s * 1000, 1)} mV · n = {fit.n}
          </p>
          <p className="text-muted">
            Drag a point (or focus it with Tab and use the arrow keys, Shift for bigger steps) and watch the line and the
            residuals below. Try “With outlier”: one bad reading at 80 °C tilts the whole line, R² collapses and the
            residual plot shows a clear pattern instead of random scatter.
          </p>
        </div>
      }
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="group"
        aria-label="Scatter plot of sensor voltage against temperature with the least-squares line"
        onPointerMove={(e) => {
          if (drag === null) return;
          const p = toData(e);
          if (p) move(drag, p);
        }}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
      >
        {xt.map((t) => (
          <g key={`x${t}`}>
            <line x1={sx(t)} x2={sx(t)} y1={M.t} y2={H - M.b} stroke="currentColor" className="text-line" strokeWidth={0.5} />
            <text x={sx(t)} y={H - M.b + 12} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
              {t}
            </text>
          </g>
        ))}
        {yt.map((t) => (
          <g key={`y${t}`}>
            <line x1={M.l} x2={W - M.r} y1={sy(t)} y2={sy(t)} stroke="currentColor" className="text-line" strokeWidth={0.5} />
            <text x={M.l - 4} y={sy(t) + 3} textAnchor="end" fontSize={9} fill="currentColor" className="text-muted">
              {t.toFixed(1)}
            </text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 3} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
          temperature T (°C)
        </text>
        <text x={10} y={(H - M.b) / 2} fontSize={9} fill="currentColor" className="text-muted" transform={`rotate(-90 10 ${(H - M.b) / 2})`} textAnchor="middle">
          voltage V (V)
        </text>
        <line
          x1={sx(X0)}
          y1={sy(fit.intercept + fit.slope * X0)}
          x2={sx(X1)}
          y2={sy(fit.intercept + fit.slope * X1)}
          stroke="var(--accent)"
          strokeWidth={2}
        />
        {pts.map((p, i) => {
          const yhat = fit.intercept + fit.slope * p.x;
          return (
            <line key={`r${i}`} x1={sx(p.x)} x2={sx(p.x)} y1={sy(p.y)} y2={sy(yhat)} stroke="#FFB36B" strokeDasharray="2 2" strokeWidth={1} />
          );
        })}
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={sx(p.x)}
            cy={sy(p.y)}
            r={sel === i ? 7 : 5.5}
            fill={sel === i ? "#FFB36B" : "#7ED6FF"}
            stroke={sel === i ? "#F0F0F0" : "#0b2a3a"}
            strokeWidth={sel === i ? 2 : 1}
            tabIndex={0}
            role="button"
            aria-label={`Point ${i + 1}: ${p.x} °C, ${p.y.toFixed(2)} V. Arrow keys move it.`}
            className="cursor-grab outline-none focus:stroke-[var(--accent)]"
            onFocus={() => setSel(i)}
            onKeyDown={onKey(i)}
            onPointerDown={(e) => {
              e.preventDefault();
              (e.target as Element).setPointerCapture?.(e.pointerId);
              setDrag(i);
              setSel(i);
            }}
          />
        ))}
      </svg>
      <svg viewBox={`0 0 ${W} ${RH}`} className="mt-1 w-full" role="img" aria-label="Residual plot">
        <line x1={M.l} x2={W - M.r} y1={ry(0)} y2={ry(0)} stroke="var(--accent)" strokeWidth={1} />
        {[-rMax / 1.15, rMax / 1.15].map((v) => (
          <text key={v} x={M.l - 4} y={ry(v) + 3} textAnchor="end" fontSize={8} fill="currentColor" className="text-muted">
            {(v * 1000).toFixed(0)}
          </text>
        ))}
        <text x={M.l - 4} y={ry(0) + 3} textAnchor="end" fontSize={8} fill="currentColor" className="text-muted">
          0
        </text>
        <text x={M.l + 4} y={RH - 6} fontSize={9} fill="currentColor" className="text-muted">
          residual e = V − V̂ (mV) vs T
        </text>
        {pts.map((p, i) => {
          const e = fit.residuals[i] ?? 0;
          return (
            <g key={i}>
              <line x1={sx(p.x)} x2={sx(p.x)} y1={ry(0)} y2={ry(e)} stroke="#FFB36B" strokeWidth={1} />
              <rect x={sx(p.x) - 3.5} y={ry(e) - 3.5} width={7} height={7} fill={sel === i ? "#FFB36B" : "#7ED6FF"} />
            </g>
          );
        })}
      </svg>
    </WidgetFrame>
  );
}
