import { useEffect, useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Polygon, Text } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { DEFAULT_MOTION, makeMotion, type MotionParams, type MotionPreset } from "./mechanics";

const LABELS: Record<MotionPreset, string> = {
  constant: "Constant a",
  brake: "Braking car",
  oscillate: "Oscillation",
  jerk: "Constant jerk",
};
const T_MAX = 6;
const C_X = "#5FF4D0";
const C_V = "#FFB36B";
const C_A = "#F79BD3";

function range(f: (t: number) => number): [number, number] {
  let lo = 0;
  let hi = 0;
  for (let i = 0; i <= 120; i++) {
    const y = f((i / 120) * T_MAX);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  const pad = Math.max(0.5, 0.12 * (hi - lo));
  return [lo - pad, hi + pad];
}

function Graph({
  f,
  t,
  color,
  label,
  children,
}: {
  f: (t: number) => number;
  t: number;
  color: string;
  label: string;
  children?: React.ReactNode;
}) {
  const y = useMemo(() => range(f), [f]);
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-2 top-1 z-10 rounded bg-panel/80 px-1 font-mono text-xs" style={{ color }}>
        {label}
      </span>
      <Mafs height={150} viewBox={{ x: [0, T_MAX], y, padding: 0.1 }} preserveAspectRatio={false} pan={false} zoom={false}>
        <Coordinates.Cartesian
          subdivisions={false}
          xAxis={{ lines: 1, labels: (n) => (n === 0 ? "" : `${n}`) }}
          yAxis={{ lines: Math.max(0.5, Math.round((y[1] - y[0]) / 4)), labels: () => "" }}
        />
        {children}
        <Plot.OfX y={f} color={color} weight={2.5} />
        <Line.Segment point1={[t, y[0]]} point2={[t, y[1]]} color="#9A9A9A" style="dashed" weight={1} />
        <Point x={t} y={f(t)} color={color} />
      </Mafs>
    </div>
  );
}

/** Linked x(t), v(t), a(t) plots with a time playhead, the tangent on x(t), and area under v(t). */
export default function MotionGraphs({ preset = "constant" }: { preset?: MotionPreset }) {
  const [kind, setKind] = useState<MotionPreset>(preset);
  const [params, setParams] = useState<Record<MotionPreset, MotionParams>>(DEFAULT_MOTION);
  const [t, setT] = useState(1.5);
  const [playing, setPlaying] = useState(false);
  const p = params[kind];
  const set = (k: keyof MotionParams) => (v: number) => setParams((old) => ({ ...old, [kind]: { ...old[kind], [k]: v } }));
  const m = useMemo(() => makeMotion(kind, p, T_MAX), [kind, p]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setT((prev) => (prev + dt >= T_MAX ? 0 : prev + dt));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const x = m.x(t);
  const v = m.v(t);
  const a = m.a(t);
  const dx = x - m.x(0);
  const area = useMemo(() => {
    const pts: [number, number][] = [[0, 0]];
    const n = 80;
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * t;
      pts.push([s, m.v(s)]);
    }
    pts.push([t, 0]);
    return pts;
  }, [m, t]);

  return (
    <WidgetFrame
      title="Motion graphs: x, v, a"
      controls={
        <>
          <Segmented
            label="Motion"
            value={kind}
            onChange={setKind}
            options={(Object.keys(LABELS) as MotionPreset[]).map((k) => ({ value: k, label: LABELS[k] }))}
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlaying((q) => !q)}
              className="cursor-pointer rounded-lg border border-line px-3 py-1 text-xs text-ink hover:border-[var(--accent)]"
              aria-pressed={playing}
            >
              {playing ? "Pause" : "Play"}
            </button>
            <div className="flex-1">
              <Slider label="Time t (s)" value={t} min={0} max={T_MAX} step={0.01} onChange={setT} format={(s) => `${s.toFixed(2)} s`} />
            </div>
          </div>
          {kind === "constant" && (
            <>
              <Slider label="v₀ (m/s)" value={p.v0} min={-4} max={4} step={0.1} onChange={set("v0")} format={(s) => s.toFixed(1)} />
              <Slider label="a (m/s²)" value={p.a} min={-3} max={3} step={0.1} onChange={set("a")} format={(s) => s.toFixed(1)} />
            </>
          )}
          {kind === "brake" && (
            <>
              <Slider label="v₀ (m/s)" value={p.v0} min={2} max={20} step={0.5} onChange={set("v0")} format={(s) => s.toFixed(1)} />
              <Slider label="Braking d (m/s²)" value={-p.a} min={1} max={9} step={0.1} onChange={(d) => set("a")(-d)} format={(s) => s.toFixed(1)} />
            </>
          )}
          {kind === "oscillate" && (
            <>
              <Slider label="Amplitude A (m)" value={p.A} min={0.5} max={4} step={0.1} onChange={set("A")} format={(s) => s.toFixed(1)} />
              <Slider label="ω (rad/s)" value={p.omega} min={0.5} max={4} step={0.05} onChange={set("omega")} format={(s) => s.toFixed(2)} />
            </>
          )}
          {kind === "jerk" && (
            <>
              <Slider label="v₀ (m/s)" value={p.v0} min={-3} max={3} step={0.1} onChange={set("v0")} format={(s) => s.toFixed(1)} />
              <Slider label="a₀ (m/s²)" value={p.a} min={-3} max={3} step={0.1} onChange={set("a")} format={(s) => s.toFixed(1)} />
              <Slider label="Jerk j (m/s³)" value={p.j} min={-1.5} max={1.5} step={0.05} onChange={set("j")} format={(s) => s.toFixed(2)} />
            </>
          )}
        </>
      }
      caption={
        <div className="space-y-1">
          <p>
            <Tex tex={m.tex} />
          </p>
          <p className="font-mono text-xs text-ink">
            t = {t.toFixed(2)} s · x = {x.toFixed(2)} m · v = {v.toFixed(2)} m/s · a = {a.toFixed(2)} m/s²
          </p>
          <p className="font-mono text-xs text-ink">
            shaded area under v(t) = {dx.toFixed(2)} m = x(t) − x(0)
          </p>
          <p>
            Drag the time slider (or press Play). The dashed tangent on x(t) has slope equal to v at that instant, and the shaded area
            under v(t) (counting below the axis as negative) equals the displacement. Notice where x(t) peaks: v crosses zero there.
          </p>
        </div>
      }
    >
      <div className="space-y-1">
        <Graph f={m.x} t={t} color={C_X} label="x(t) (m)">
          <Line.PointSlope point={[t, x]} slope={v} color="var(--accent)" style="dashed" weight={1.5} />
          <Text x={t} y={x} attach="ne" size={12} color="var(--accent)">
            {`slope = ${v.toFixed(2)}`}
          </Text>
        </Graph>
        <Graph f={m.v} t={t} color={C_V} label="v(t) (m/s)">
          {t > 0.005 && <Polygon points={area} color={C_V} fillOpacity={0.25} weight={0} />}
        </Graph>
        <Graph f={m.a} t={t} color={C_A} label="a(t) (m/s²)" />
      </div>
    </WidgetFrame>
  );
}
