import { useEffect, useId, useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Polyline } from "mafs";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { faradayDuration, faradayState, motionalEmf, niceStep, si, type FaradayParams, type FaradayPhase } from "./circuits";

const C_ACC = "var(--accent)";
const C_ALT = "#FFB36B";
const C_RED = "#FF7A7A";
const C_DIM = "#9A9A9A";
const C_INK = "#F0F0F0";

const D = 0.4; // field region width (m)
const X0 = -0.1; // leading edge at t = 0 (m)
const VIEW: [number, number] = [-0.75, 1.25]; // world x shown (m)
const SX = 200; // svg units per metre

const PHASE_TEXT: Record<FaradayPhase, string> = {
  before: "Outside, approaching: no flux, no EMF",
  entering: "Entering: flux increasing",
  inside: "Fully inside: flux constant, no EMF",
  spanning: "Spanning the whole field: flux constant, no EMF",
  leaving: "Leaving: flux decreasing",
  after: "Out the other side: no flux, no EMF",
};

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** si() formatted for TeX, e.g. "12.3\\ \\text{mV}". */
const texSI = (x: number, unit: string) => {
  const [num = "", u = ""] = si(x, unit).split(" ");
  return u.startsWith("µ") ? `${num}\\ \\mu\\text{${u.slice(1)}}` : `${num}\\ \\text{${u}}`;
};

const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";

/** A rectangular loop pulled at constant speed through a strip of uniform magnetic field: flux, EMF, current and drag. */
export default function FaradayLoop() {
  const id = useId().replace(/:/g, "");
  const [B, setB] = useState(0.5);
  const [v, setV] = useState(0.4);
  const [R, setR] = useState(2);
  const [wCm, setWCm] = useState(20);
  const [lCm, setLCm] = useState(15);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());

  const p: FaradayParams = useMemo(() => ({ B, D, w: wCm / 100, l: lCm / 100, R, v, x0: X0 }), [B, wCm, lCm, R, v]);
  const T = faradayDuration(p);
  const tt = Math.min(t, T);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setT((x) => {
        const nx = x + dt;
        return nx > T ? 0 : nx;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, T]);

  const s = faradayState(p, tt);
  const emf0 = motionalEmf(B, p.l, v);
  const I0 = emf0 / R;

  const series = useMemo(() => {
    const n = 600;
    const phi: [number, number][] = [];
    const emf: [number, number][] = [];
    const cur: [number, number][] = [];
    for (let k = 0; k <= n; k++) {
      const tk = (T * k) / n;
      const st = faradayState(p, tk);
      phi.push([tk, st.flux * 1e3]);
      emf.push([tk, st.emf * 1e3]);
      cur.push([tk, st.current * 1e3]);
    }
    return { phi, emf, cur };
  }, [p, T]);

  // Scene geometry (svg y down; loop centred vertically).
  const toX = (x: number) => (x - VIEW[0]) * SX;
  const W = (VIEW[1] - VIEW[0]) * SX;
  const H = 150;
  const lh = p.l * SX;
  const top = (H - lh) / 2;
  const xl = toX(s.x - p.w);
  const xr = toX(s.x);
  const crosses: [number, number][] = [];
  for (let gx = toX(0) + 10; gx < toX(D); gx += 20) for (let gy = 12; gy < H; gy += 20) crosses.push([gx, gy]);

  const ccw = s.direction === "ccw";
  const cutting: number[] = [];
  if (s.direction !== "none") {
    if (s.x > 0 && s.x < D) cutting.push(xr);
    if (s.x - p.w > 0 && s.x - p.w < D) cutting.push(xl);
  }
  const phiMax = B * p.l * Math.min(D, p.w) * 1e3;
  const eMax = emf0 * 1e3;
  const iMax = I0 * 1e3;

  const plot = (label: string, pts: [number, number][], lo: number, hi: number, color: string) => (
    <div>
      <Mafs height={120} viewBox={{ x: [0, T], y: [lo, hi], padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false}>
        <Coordinates.Cartesian
          subdivisions={false}
          xAxis={{ lines: niceStep(T, 4), labels: (x) => (x === 0 ? "" : `${+x.toPrecision(3)}`) }}
          yAxis={{ lines: niceStep(hi - lo, 3), labels: (y) => (y === 0 ? "" : `${+y.toPrecision(3)}`) }}
        />
        <Polyline points={pts} color={color} weight={2.5} fillOpacity={0} />
        <Line.Segment point1={[tt, lo]} point2={[tt, hi]} color={C_DIM} style="dashed" />
      </Mafs>
      <p className="mt-0.5 text-center text-xs text-muted">{label}</p>
    </div>
  );

  return (
    <WidgetFrame
      title="Faraday's law: pulling a loop through a field"
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={btn} onClick={() => setT(0)}>
              <RotateCcw className="size-3.5" /> Restart
            </button>
          </div>
          <Slider label="Time t" value={tt} min={0} max={T} step={T / 400} onChange={(x) => { setPlaying(false); setT(x); }} format={(x) => `${x.toFixed(2)} s`} />
          <Slider label="Field B" value={B} min={0.1} max={1} step={0.05} onChange={setB} format={(x) => `${x.toFixed(2)} T`} />
          <Slider label="Speed v" value={v} min={0.1} max={2} step={0.05} onChange={setV} format={(x) => `${x.toFixed(2)} m/s`} />
          <Slider label="Resistance R" value={R} min={0.5} max={10} step={0.5} onChange={setR} format={(x) => `${x.toFixed(1)} Ω`} />
          <Slider label="Width w" value={wCm} min={5} max={60} step={1} onChange={setWCm} format={(x) => `${x} cm`} />
          <Slider label="Length l" value={lCm} min={5} max={30} step={1} onChange={setLCm} format={(x) => `${x} cm`} />
        </>
      }
      caption={
        <div className="space-y-1">
          <p>
            <Tex
              tex={`\\mathcal{E} = B l v = (${B.toFixed(2)})(${p.l.toFixed(2)})(${v.toFixed(2)}) = ${texSI(emf0, "V")}`}
            />
            {"  "}
            <Tex tex={`I = \\mathcal{E}/R = ${texSI(I0, "A")},\\quad F = B I l = ${texSI(B * I0 * p.l, "N")},\\quad P = I^2 R = ${texSI(I0 * I0 * R, "W")}`} />
          </p>
          <p className="text-muted">
            Watch the EMF switch on only while one vertical edge is inside the field and the other is not: that is when the
            flux changes. The induced current opposes the change (Lenz), and the field then pushes back on the current-carrying
            edge, so the agent pulling the loop does work <Tex tex="Fv = I^2R" /> that ends up as heat. Make the loop wider than
            the field to see the flux plateau with both edges outside.
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Loop ${PHASE_TEXT[s.phase]}; induced current ${s.direction === "none" ? "zero" : ccw ? "counterclockwise" : "clockwise"}`}>
        <defs>
          <marker id={`${id}-c`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={C_ALT} />
          </marker>
          <marker id={`${id}-f`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={C_RED} />
          </marker>
          <marker id={`${id}-v`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={C_INK} />
          </marker>
        </defs>
        <rect x={toX(0)} y={0} width={D * SX} height={H} fill="color-mix(in oklab, var(--accent) 12%, transparent)" stroke={C_ACC} strokeOpacity={0.5} />
        {crosses.map(([cx, cy]) => (
          <path key={`${cx}-${cy}`} d={`M ${cx - 3} ${cy - 3} L ${cx + 3} ${cy + 3} M ${cx - 3} ${cy + 3} L ${cx + 3} ${cy - 3}`} stroke={C_ACC} strokeOpacity={0.55} strokeWidth={1} />
        ))}
        <text x={toX(D) - 4} y={H - 4} fontSize={11} fill={C_ACC} textAnchor="end">
          B into page (×)
        </text>
        <rect x={xl} y={top} width={xr - xl} height={lh} fill="none" stroke={C_INK} strokeWidth={2.5} />
        {s.direction !== "none" && (
          <>
            {/* Arrows on the top and bottom edges: ccw on screen means leftward on top, rightward on the bottom. */}
            <line x1={(xl + xr) / 2 + (ccw ? 8 : -8)} y1={top} x2={(xl + xr) / 2 + (ccw ? -8 : 8)} y2={top} stroke={C_ALT} strokeWidth={3} markerEnd={`url(#${id}-c)`} />
            <line x1={(xl + xr) / 2 + (ccw ? -8 : 8)} y1={top + lh} x2={(xl + xr) / 2 + (ccw ? 8 : -8)} y2={top + lh} stroke={C_ALT} strokeWidth={3} markerEnd={`url(#${id}-c)`} />
            <text x={(xl + xr) / 2} y={top - 6} fontSize={11} fill={C_ALT} textAnchor="middle">
              I ({ccw ? "counterclockwise" : "clockwise"})
            </text>
          </>
        )}
        {cutting.map((cx) => (
          <g key={cx}>
            <line x1={cx} y1={H / 2} x2={cx - 32} y2={H / 2} stroke={C_RED} strokeWidth={2.5} markerEnd={`url(#${id}-f)`} />
            <text x={cx - 34} y={H / 2 - 6} fontSize={11} fill={C_RED} textAnchor="end">
              F drag
            </text>
          </g>
        ))}
        <line x1={xr + 4} y1={top + lh + 14} x2={xr + 30} y2={top + lh + 14} stroke={C_INK} strokeWidth={1.5} markerEnd={`url(#${id}-v)`} />
        <text x={xr + 34} y={top + lh + 18} fontSize={11} fill={C_INK}>
          v
        </text>
      </svg>
      <p className="mt-1 text-sm">
        <span className="font-semibold text-ink">{PHASE_TEXT[s.phase]}.</span>{" "}
        <span className="font-mono text-xs text-muted">
          Φ = {si(s.flux, "Wb")} · EMF = {si(s.emf, "V")} · I = {si(s.current, "A")} · F = {si(s.force, "N")} · P = {si(s.power, "W")}
        </span>
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {plot("Flux Φ (mWb) vs t (s)", series.phi, -0.1 * phiMax, 1.15 * phiMax, C_ACC)}
        {plot("EMF = −dΦ/dt (mV) vs t (s)", series.emf, -1.2 * eMax, 1.2 * eMax, C_ALT)}
        {plot("Current I (mA) vs t (s)", series.cur, -1.2 * iMax, 1.2 * iMax, C_RED)}
      </div>
      <p className="mt-1 text-xs text-muted">Signs: Φ counts field into the page as positive; EMF and I are positive clockwise.</p>
    </WidgetFrame>
  );
}
