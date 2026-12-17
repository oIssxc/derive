import { useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { componentR, mttf, niceTicks, scale, systemR, type ReliabilityMode } from "./engstats";

const W = 400;
const H = 210;
const M = { l: 36, r: 12, t: 10, b: 28 };
const SYS = "var(--accent)";
const ONE = "#7ED6FF";

const MODES: { value: ReliabilityMode; label: string }[] = [
  { value: "series", label: "Series" },
  { value: "parallel", label: "Parallel" },
  { value: "kofn", label: "k-out-of-n" },
];

function BlockDiagram({ mode, n, k }: { mode: ReliabilityMode; n: number; k: number }) {
  const BW = 46;
  const BH = 22;
  if (mode === "series") {
    const gap = 14;
    const total = n * BW + (n - 1) * gap;
    const x0 = (400 - total) / 2;
    return (
      <svg viewBox="0 0 400 54" className="w-full" role="img" aria-label={`Block diagram: ${n} components in series`}>
        <line x1={10} x2={390} y1={27} y2={27} stroke="currentColor" className="text-muted" strokeWidth={1.5} />
        <text x={10} y={18} fontSize={9} fill="currentColor" className="text-muted">
          in
        </text>
        <text x={390} y={18} fontSize={9} textAnchor="end" fill="currentColor" className="text-muted">
          out
        </text>
        {Array.from({ length: n }, (_, i) => (
          <g key={i}>
            <rect x={x0 + i * (BW + gap)} y={16} width={BW} height={BH} rx={4} fill="#13212b" stroke={ONE} strokeWidth={1.5} />
            <text x={x0 + i * (BW + gap) + BW / 2} y={31} textAnchor="middle" fontSize={10} fill={ONE}>
              C{i + 1}
            </text>
          </g>
        ))}
      </svg>
    );
  }
  const rowH = 28;
  const h = n * rowH + 12;
  const xl = 120;
  const xr = 280;
  const bx = (400 - BW) / 2;
  return (
    <svg viewBox={`0 0 400 ${h}`} className="w-full" role="img" aria-label={mode === "parallel" ? `Block diagram: ${n} components in parallel` : `Block diagram: ${k}-out-of-${n} voting system`}>
      <line x1={10} x2={xl} y1={h / 2} y2={h / 2} stroke="currentColor" className="text-muted" strokeWidth={1.5} />
      <line x1={xr} x2={mode === "kofn" ? 318 : 390} y1={h / 2} y2={h / 2} stroke="currentColor" className="text-muted" strokeWidth={1.5} />
      <line x1={xl} x2={xl} y1={6 + rowH / 2} y2={6 + (n - 0.5) * rowH} stroke="currentColor" className="text-muted" strokeWidth={1.5} />
      <line x1={xr} x2={xr} y1={6 + rowH / 2} y2={6 + (n - 0.5) * rowH} stroke="currentColor" className="text-muted" strokeWidth={1.5} />
      {Array.from({ length: n }, (_, i) => {
        const y = 6 + (i + 0.5) * rowH;
        return (
          <g key={i}>
            <line x1={xl} x2={xr} y1={y} y2={y} stroke="currentColor" className="text-muted" strokeWidth={1.5} />
            <rect x={bx} y={y - BH / 2} width={BW} height={BH} rx={4} fill="#13212b" stroke={ONE} strokeWidth={1.5} />
            <text x={bx + BW / 2} y={y + 4} textAnchor="middle" fontSize={10} fill={ONE}>
              C{i + 1}
            </text>
          </g>
        );
      })}
      {mode === "kofn" && (
        <>
          <rect x={318} y={h / 2 - 13} width={44} height={26} rx={13} fill="#2b2113" stroke="#FFB36B" strokeWidth={1.5} />
          <text x={340} y={h / 2 + 4} textAnchor="middle" fontSize={10} fill="#FFB36B">
            {k}/{n}
          </text>
          <line x1={362} x2={390} y1={h / 2} y2={h / 2} stroke="currentColor" className="text-muted" strokeWidth={1.5} />
        </>
      )}
      <text x={10} y={h / 2 - 6} fontSize={9} fill="currentColor" className="text-muted">
        in
      </text>
      <text x={390} y={h / 2 - 6} fontSize={9} textAnchor="end" fill="currentColor" className="text-muted">
        out
      </text>
    </svg>
  );
}

/** Series, parallel and k-out-of-n systems of identical components: R_sys(t) and MTTF. */
export default function ReliabilityBlocks({ mode: m0 = "series" }: { mode?: ReliabilityMode }) {
  const [mode, setMode] = useState<ReliabilityMode>(m0);
  const [n, setN] = useState(m0 === "kofn" ? 3 : 2);
  const [k, setK] = useState(2);
  const [lam, setLam] = useState(1); // failures per 1000 h
  const [beta, setBeta] = useState(1);
  const [t, setT] = useState(500);

  const kk = Math.min(k, n);
  const lambda = lam / 1000;
  const Rc = (tt: number) => componentR(tt, lambda, beta);
  const Rs = (tt: number) => systemR(mode, n, Rc(tt), kk);
  const tMax = 3000 / lam;
  const tt = Math.min(t, tMax);

  const { sysMttf, oneMttf } = useMemo(() => {
    const rc = (x: number) => componentR(x, lambda, beta);
    return {
      sysMttf: mttf((x) => systemR(mode, n, rc(x), kk), 1 / lambda),
      oneMttf: mttf(rc, 1 / lambda),
    };
  }, [mode, n, kk, lambda, beta]);

  const sx = scale(0, tMax, M.l, W - M.r);
  const sy = scale(0, 1, H - M.b, M.t);
  const path = (f: (x: number) => number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 160; i++) {
      const x = (tMax * i) / 160;
      pts.push(`${sx(x).toFixed(1)},${sy(f(x)).toFixed(1)}`);
    }
    return pts.join(" ");
  };
  const xt = niceTicks(0, tMax, 5);

  const formula =
    mode === "series"
      ? `R_{\\text{sys}} = R^{${n}}`
      : mode === "parallel"
        ? `R_{\\text{sys}} = 1-(1-R)^{${n}}`
        : `R_{\\text{sys}} = \\sum_{i=${kk}}^{${n}} \\binom{${n}}{i} R^i (1-R)^{${n}-i}`;
  const compTex = beta === 1 ? `R(t) = e^{-\\lambda t}` : `R(t) = e^{-(\\lambda t)^{${beta.toFixed(1)}}}`;

  return (
    <WidgetFrame
      title="System reliability from component blocks"
      controls={
        <>
          <Segmented label="Configuration" value={mode} onChange={setMode} options={MODES} />
          <Slider label="Components n" value={n} min={1} max={6} step={1} onChange={setN} />
          {mode === "kofn" && <Slider label="Needed k" value={kk} min={1} max={n} step={1} onChange={setK} format={(v) => `${v} of ${n}`} />}
          <Slider label="Failure rate λ" value={lam} min={0.2} max={5} step={0.1} onChange={setLam} format={(v) => `${v.toFixed(1)} /1000 h`} />
          <Slider label="Weibull shape β" value={beta} min={0.5} max={3} step={0.1} onChange={setBeta} format={(v) => (v === 1 ? "1 (exp.)" : v.toFixed(1))} />
          <Slider label="Mission time t" value={tt} min={0} max={Math.round(tMax)} step={Math.max(1, Math.round(tMax / 300))} onChange={setT} format={(v) => `${Math.round(v)} h`} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${compTex},\\quad ${formula}`} />
          </p>
          <p className="font-mono text-xs text-ink">
            at t = {Math.round(tt)} h: R(component) = {Rc(tt).toFixed(4)} · R_sys = {Rs(tt).toFixed(4)} · MTTF component ={" "}
            {Math.round(oneMttf).toLocaleString("en-US")} h · MTTF system = {Math.round(sysMttf).toLocaleString("en-US")} h
          </p>
          <p className="text-muted">
            Add components in series and the system gets weaker than its weakest part; in parallel it gets stronger, but with
            diminishing returns (two exponential units in parallel give MTTF = 3/(2λ), only 50% more). Try β &gt; 1 (wear-out):
            redundancy then buys much more reliability early in the mission.
          </p>
        </div>
      }
    >
      <BlockDiagram mode={mode} n={n} k={kk} />
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Reliability versus time for the system and a single component">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={sy(v)} y2={sy(v)} stroke="currentColor" className="text-line" strokeWidth={0.5} />
            <text x={M.l - 4} y={sy(v) + 3} textAnchor="end" fontSize={9} fill="currentColor" className="text-muted">
              {v}
            </text>
          </g>
        ))}
        {xt.map((v) => (
          <text key={v} x={sx(v)} y={H - M.b + 12} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
            {v}
          </text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 3} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
          time t (h)
        </text>
        <polyline points={path(Rc)} fill="none" stroke={ONE} strokeWidth={1.5} strokeDasharray="5 3" />
        <polyline points={path(Rs)} fill="none" stroke={SYS} strokeWidth={2.5} />
        <line x1={sx(tt)} x2={sx(tt)} y1={M.t} y2={H - M.b} stroke="#F0F0F0" strokeWidth={1} strokeDasharray="2 3" />
        <circle cx={sx(tt)} cy={sy(Rc(tt))} r={4} fill={ONE} />
        <rect x={sx(tt) - 4} y={sy(Rs(tt)) - 4} width={8} height={8} fill={SYS} stroke="#F0F0F0" />
        <g fontSize={9}>
          <line x1={W - 150} x2={W - 130} y1={M.t + 8} y2={M.t + 8} stroke={SYS} strokeWidth={2.5} />
          <text x={W - 126} y={M.t + 11} fill="currentColor" className="text-ink">
            system R_sys(t)
          </text>
          <line x1={W - 150} x2={W - 130} y1={M.t + 22} y2={M.t + 22} stroke={ONE} strokeWidth={1.5} strokeDasharray="5 3" />
          <text x={W - 126} y={M.t + 25} fill="currentColor" className="text-ink">
            one component R(t)
          </text>
        </g>
      </svg>
    </WidgetFrame>
  );
}
