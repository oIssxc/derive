import { useEffect, useMemo, useState } from "react";
import { Coordinates, Mafs, Point, Polyline, Text, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { G, dragTrajectory, trajAt, trajSummary, vacuumProjectile, type Vec2 } from "./mechanics";

const C_VAC = "#5FF4D0";
const C_DRAG = "#FFB36B";
const C_VX = "#7FB2FF";
const C_VY = "#F79BD3";

/** Projectile launched from a height: vacuum parabola, optionally compared with quadratic air drag (RK4). */
export default function ProjectileLab({ drag = false }: { drag?: boolean }) {
  const [v0, setV0] = useState(20);
  const [ang, setAng] = useState(45);
  const [h0, setH0] = useState(0);
  const [dragOn, setDragOn] = useState(drag);
  const [k, setK] = useState(0.02);
  const [t, setT] = useState(0.8);
  const [playing, setPlaying] = useState(false);

  const launch = useMemo(() => ({ v0, angleDeg: ang, h0 }), [v0, ang, h0]);
  const vac = useMemo(() => vacuumProjectile(launch), [launch]);
  const dragPts = useMemo(() => (dragOn ? dragTrajectory(launch, k, 0.01) : null), [dragOn, launch, k]);
  const dragSum = dragPts ? trajSummary(dragPts) : null;
  const tEnd = Math.max(vac.tFlight, dragSum?.tFlight ?? 0);
  const tc = Math.min(t, tEnd);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setT((prev) => (prev + dt > tEnd ? 0 : prev + dt));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, tEnd]);

  const vacPath = useMemo(() => {
    const n = 120;
    const out: Vec2[] = [];
    for (let i = 0; i <= n; i++) out.push(vac.pos((i / n) * vac.tFlight));
    return out;
  }, [vac]);
  const dragPath = useMemo(() => {
    if (!dragPts) return null;
    const stride = Math.max(1, Math.floor(dragPts.length / 200));
    const out: Vec2[] = dragPts.filter((_, i) => i % stride === 0).map((p) => [p.x, p.y]);
    const last = dragPts[dragPts.length - 1];
    if (last) out.push([last.x, last.y]);
    return out;
  }, [dragPts]);

  // equal-scale view that fits the vacuum trajectory (the dragged one is always shorter)
  const xMax = Math.max(5, vac.range * 1.08);
  const yMax = Math.max(3, vac.maxHeight * 1.15);
  const span = Math.max(xMax, yMax * 1.6);
  const view = { x: [-0.04 * span, span] as [number, number], y: [-0.04 * span, span / 1.6] as [number, number] };
  const arrowScale = (0.12 * span) / Math.max(1, v0);

  const tVac = Math.min(tc, vac.tFlight);
  const P = vac.pos(tVac);
  const V = vac.vel(tVac);
  const D = dragPts ? trajAt(dragPts, tc) : null;

  return (
    <WidgetFrame
      title="Projectile lab"
      controls={
        <>
          <Slider label="Speed v₀" value={v0} min={2} max={40} step={0.5} onChange={setV0} format={(x) => `${x.toFixed(1)} m/s`} />
          <Slider label="Angle θ" value={ang} min={0} max={90} step={1} onChange={setAng} format={(x) => `${x}°`} />
          <Slider label="Height h₀" value={h0} min={0} max={30} step={0.5} onChange={setH0} format={(x) => `${x.toFixed(1)} m`} />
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
              <Slider label="Time t" value={tc} min={0} max={tEnd} step={0.01} onChange={setT} format={(x) => `${x.toFixed(2)} s`} />
            </div>
          </div>
          <Segmented
            label="Air drag"
            value={dragOn ? "on" : "off"}
            onChange={(v) => setDragOn(v === "on")}
            options={[
              { value: "off", label: "Off (vacuum only)" },
              { value: "on", label: "On: compare" },
            ]}
          />
          {dragOn && (
            <Slider label="Drag b/m" value={k} min={0.001} max={0.1} step={0.001} onChange={setK} format={(x) => `${x.toFixed(3)} /m`} />
          )}
        </>
      }
      caption={
        <div className="space-y-1">
          <p className="font-mono text-xs text-ink">
            Vacuum (solid): range {vac.range.toFixed(2)} m · max height {vac.maxHeight.toFixed(2)} m · time of flight {vac.tFlight.toFixed(2)} s
          </p>
          {dragSum && (
            <p className="font-mono text-xs text-ink">
              With drag (dashed): range {dragSum.range.toFixed(2)} m · max height {dragSum.maxHeight.toFixed(2)} m · time of flight{" "}
              {dragSum.tFlight.toFixed(2)} s
            </p>
          )}
          <p className="font-mono text-xs text-ink">
            t = {tVac.toFixed(2)} s: v_x = {V[0].toFixed(2)} m/s (constant), v_y = {V[1].toFixed(2)} m/s, |v| = {Math.hypot(V[0], V[1]).toFixed(2)} m/s
          </p>
          <p>
            <Tex
              tex={`g = ${G.toFixed(2)}\\ \\text{m/s}^2,\\quad x = v_0\\cos\\theta\\, t,\\quad y = h_0 + v_0\\sin\\theta\\, t - \\tfrac12 g t^2${dragOn ? ",\\quad \\vec a_{\\text{drag}} = -\\tfrac{b}{m}|\\vec v|\\vec v" : ""}`}
            />
          </p>
          <p>
            Change the angle and watch the range peak at 45° from the ground (lower once h₀ &gt; 0). The horizontal velocity arrow never
            changes while the vertical one shrinks, flips at the top, and grows. Turn drag on: the path is no longer symmetric, it comes
            down more steeply, and the best angle drops below 45°.
          </p>
        </div>
      }
    >
      <Mafs height={320} viewBox={{ ...view, padding: 0 }} pan={false} zoom={false}>
        <Coordinates.Cartesian subdivisions={false} />
        <Polyline points={vacPath} color={C_VAC} weight={2.5} fillOpacity={0} />
        {dragPath && <Polyline points={dragPath} color={C_DRAG} weight={2.5} fillOpacity={0} strokeStyle="dashed" />}
        <Vector tail={P} tip={[P[0] + V[0] * arrowScale, P[1]]} color={C_VX} weight={2} />
        <Vector tail={P} tip={[P[0], P[1] + V[1] * arrowScale]} color={C_VY} weight={2} />
        <Vector tail={P} tip={[P[0] + V[0] * arrowScale, P[1] + V[1] * arrowScale]} color="#F0F0F0" weight={2.5} />
        <Text x={P[0] + V[0] * arrowScale} y={P[1]} attach="e" size={12} color={C_VX}>
          vₓ
        </Text>
        <Text x={P[0]} y={P[1] + V[1] * arrowScale} attach="w" size={12} color={C_VY}>
          v_y
        </Text>
        <Point x={P[0]} y={P[1]} color={C_VAC} />
        {D && <Point x={D.x} y={D.y} color={C_DRAG} />}
        <Point x={vac.range} y={0} color={C_VAC} opacity={0.6} />
      </Mafs>
    </WidgetFrame>
  );
}
