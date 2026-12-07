import { useEffect, useMemo, useRef, useState } from "react";
import { Coordinates, Line, Mafs, MovablePoint, Plot, Point, Polygon, Text } from "mafs";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  LANDSCAPES,
  allowedIntervals,
  equilibria,
  releasePoint,
  totalEnergy,
  turningPoints,
  verletStep,
  type Landscape,
  type LandscapePreset,
  type Particle,
} from "./dynamics";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

const fmt = (x: number, d = 2) => (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d));
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const DT = 0.0005; // Verlet substep (s)

/** Start the ball for total energy E: from rest at a turning point, or at speed sqrt(2(E-U)/m) if the region reaches the walls. */
function launch(L: Landscape, E: number, near: number): Particle | null {
  const x = releasePoint(L, E, near);
  if (x === null) return null;
  return { x, v: Math.sqrt(Math.max(0, (2 * (E - L.U(x))) / L.mass)) };
}

/** Vertical KE / PE / E bar chart with a zero baseline (PE can be negative). */
function EnergyBars({ ke, pe, E, lo, hi, unit }: { ke: number; pe: number; E: number; lo: number; hi: number; unit: string }) {
  const H = 200;
  const top = 18;
  const bottom = H - 22;
  const y = (v: number) => top + ((hi - clamp(v, lo, hi)) / (hi - lo)) * (bottom - top);
  const y0 = y(0);
  const bars = [
    { label: "KE", v: ke, fill: "#6BCB77" },
    { label: "PE", v: pe, fill: "#6BA8FF" },
    { label: "E", v: E, fill: "var(--accent)" },
  ];
  return (
    <svg viewBox={`0 0 130 ${H}`} className="mx-auto w-full max-w-[160px]" role="img" aria-label={`Energy bars: kinetic ${fmt(ke)}, potential ${fmt(pe)}, total ${fmt(E)} ${unit}`}>
      <line x1={4} x2={126} y1={y0} y2={y0} stroke="#777" />
      {bars.map((b, i) => {
        const x = 10 + i * 40;
        const yv = y(b.v);
        return (
          <g key={b.label}>
            <rect x={x} y={Math.min(yv, y0)} width={30} height={Math.max(1, Math.abs(yv - y0))} fill={b.fill} opacity={0.9} />
            <text x={x + 15} y={H - 8} fontSize={11} textAnchor="middle" fill="#c8c8c8">
              {b.label}
            </text>
            <text x={x + 15} y={10} fontSize={9} textAnchor="middle" fill="#9a9a9a">
              {fmt(b.v)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Potential-energy diagram: drag the total-energy line, see allowed regions, turning points and equilibria. */
export default function EnergyLandscape({ preset: preset0 = "spring" }: { preset?: LandscapePreset }) {
  const [preset, setPreset] = useState<LandscapePreset>(preset0);
  const L = LANDSCAPES[preset];
  const [E, setE] = useState(L.E0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [p, setP] = useState<Particle | null>(() => launch(L, L.E0, L.xMin));
  const pRef = useRef(p);
  pRef.current = p;

  const restart = (Lnext: Landscape, Enext: number, near: number) => setP(launch(Lnext, Enext, near));

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setP((cur) => {
        if (!cur) return cur;
        let q = cur;
        const n = Math.max(1, Math.round(dt / DT));
        for (let i = 0; i < n; i++) q = verletStep(L, q, dt / n);
        return q;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, L]);

  const ivs = useMemo(() => allowedIntervals(L.U, E, L.xMin, L.xMax), [L, E]);
  const tps = useMemo(() => turningPoints(ivs), [ivs]);
  const eqs = useMemo(() => equilibria(L), [L]);
  const shades = useMemo(
    () =>
      ivs.map((iv) => {
        const pts: [number, number][] = [[iv.from, E]];
        const N = 80;
        for (let i = 0; i <= N; i++) {
          const x = iv.from + ((iv.to - iv.from) * i) / N;
          pts.push([x, Math.max(L.uMin, Math.min(E, L.U(x)))]);
        }
        pts.push([iv.to, E]);
        return pts;
      }),
    [ivs, E, L],
  );

  const setEnergy = (v: number) => {
    const e = clamp(v, L.uMin, L.uMax);
    setE(e);
    restart(L, e, pRef.current?.x ?? L.xMin);
  };

  const pad = 0.04 * (L.xMax - L.xMin);
  const handleX = L.xMax + pad * 0.5;
  const xs = L.xLabel;
  const pe = p ? L.U(p.x) : NaN;
  const Etrue = p ? totalEnergy(L, p) : NaN;
  const ke = p ? Etrue - pe : NaN;
  const btn = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)]";
  const eStep = (L.uMax - L.uMin) / 200;

  return (
    <WidgetFrame
      title="Energy landscape"
      controls={
        <>
          <Segmented
            label="Potential"
            value={preset}
            onChange={(v) => {
              setPreset(v);
              const Ln = LANDSCAPES[v];
              setE(Ln.E0);
              restart(Ln, Ln.E0, Ln.xMin);
            }}
            options={[
              { value: "spring", label: "Spring" },
              { value: "hill", label: "Hill" },
              { value: "molecule", label: "Molecule" },
              { value: "gravity", label: "Gravity" },
            ]}
          />
          <Slider label="Total energy E" value={Number(E.toFixed(4))} min={L.uMin} max={L.uMax} step={eStep} onChange={setEnergy} format={(v) => `${fmt(v)} ${L.eUnit}`} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => setPlaying(!playing)} aria-pressed={playing}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={btn} onClick={() => restart(L, E, p?.x ?? L.xMin)}>
              <RotateCcw className="size-3.5" /> Release again
            </button>
          </div>
        </>
      }
      caption={
        <div className="space-y-1">
          <p>
            <Tex tex={L.tex} />
            {L.leftWall ? ` (the left edge is the ${L.leftWall}).` : "."}
          </p>
          <p>
            Drag the orange handle (or use the slider) to move the energy line E. The ball can only be where E ≥ U (shaded), so it turns around where the line meets the curve. Notice it speeds up in the valleys
            (big KE bar) and slows near the turning points, while the total stays fixed; a ball resting at a stable point stays put, but the slightest nudge sends it off an unstable one.
          </p>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
        <div>
          <p className="mb-1 text-xs text-muted">
            U({xs}) in {L.eUnit} vs {xs} in {L.xUnit}; shaded = allowed (E ≥ U)
          </p>
          <Mafs height={260} viewBox={{ x: [L.xMin - pad, L.xMax + pad], y: [L.uMin, L.uMax], padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false}>
            <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: L.xMax - L.xMin > 4 ? 1 : 0.5, labels: (v) => fmt(v, 1) }} yAxis={{ lines: niceStep(L.uMax - L.uMin), labels: (v) => fmt(v, 1) }} />
            {L.leftWall && <Polygon points={[[L.xMin - pad, L.uMin], [L.xMin, L.uMin], [L.xMin, L.uMax], [L.xMin - pad, L.uMax]]} color="#8a6a4a" fillOpacity={0.5} weight={0} />}
            {shades.map((pts, i) => (
              <Polygon key={i} points={pts} color="var(--accent)" fillOpacity={0.2} weight={0} />
            ))}
            <Plot.OfX y={L.U} domain={[L.xMin, L.xMax]} color="#6BA8FF" weight={2.5} />
            <Line.Segment point1={[L.xMin, E]} point2={[L.xMax, E]} color="var(--accent)" style="dashed" weight={2} />
            {tps.map((x, i) => (
              <g key={`tp${i}`}>
                <Line.Segment point1={[x, L.uMin]} point2={[x, E]} color="#c8c8c8" opacity={0.5} style="dashed" />
                <Text x={x} y={L.uMin} attach="ne" size={11} color="#c8c8c8">
                  TP
                </Text>
              </g>
            ))}
            {eqs.map((q, i) => (
              <g key={`eq${i}`}>
                <Point x={q.x} y={q.U} color={q.stable ? "#6BCB77" : "#FF6B6B"} svgCircleProps={q.stable ? undefined : { fill: "none", strokeWidth: 2 }} />
                <Text x={q.x} y={q.U} attach={q.stable ? "s" : "n"} size={11} color={q.stable ? "#6BCB77" : "#FF6B6B"}>
                  {q.stable ? "stable" : "unstable"}
                </Text>
              </g>
            ))}
            {p && <Point x={p.x} y={pe} color="#F0F0F0" />}
            <MovablePoint point={[handleX, E]} onMove={([, y]) => setEnergy(y)} constrain={([, y]) => [handleX, y]} color="#FFB36B" />
          </Mafs>
        </div>
        <EnergyBars ke={ke} pe={pe} E={Etrue} lo={L.uMin} hi={L.uMax} unit={L.eUnit} />
      </div>
      <div className="mt-2 grid gap-x-4 gap-y-1 text-xs text-muted sm:grid-cols-2">
        <p>
          E = <span className="font-mono text-ink">{fmt(E)} {L.eUnit}</span>
          {p ? (
            <>
              {" "}· {xs} = <span className="font-mono text-ink">{fmt(p.x)} {L.xUnit}</span> · KE = <span className="font-mono text-ink">{fmt(ke)}</span> · PE = <span className="font-mono text-ink">{fmt(pe)} {L.eUnit}</span>
            </>
          ) : (
            <span className="text-ink"> · E is below every U: no motion is allowed.</span>
          )}
        </p>
        <p>
          Turning points (U = E): <span className="font-mono text-ink">{tps.length ? tps.map((x) => `${xs} = ${fmt(x)}`).join(", ") : "none in view"}</span>
        </p>
        <p className="sm:col-span-2">
          Equilibria (U′ = 0):{" "}
          <span className="font-mono text-ink">
            {eqs.length ? eqs.map((q) => `${xs} = ${fmt(q.x)} ${q.stable ? "stable (U″ > 0)" : "unstable (U″ < 0)"}`).join("; ") : "none (U′ never vanishes)"}
          </span>
        </p>
      </div>
    </WidgetFrame>
  );
}

function niceStep(range: number): number {
  if (!(range > 0)) return 1;
  const raw = range / 5;
  const pw = 10 ** Math.floor(Math.log10(raw));
  const r = raw / pw;
  return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * pw;
}
