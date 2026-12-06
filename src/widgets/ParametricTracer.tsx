import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Point, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { PARAM_CURVES, lissajous, paramArcLength, type ParamCurve } from "./curves";

type Kind = keyof typeof PARAM_CURVES | "lissajous";
const LABELS: Record<Kind, string> = { circle: "Circle", ellipse: "Ellipse", cycloid: "Cycloid", projectile: "Projectile", lissajous: "Lissajous (scope X–Y)" };
const VIEWS: Record<Kind, { x: [number, number]; y: [number, number] }> = {
  circle: { x: [-2.2, 2.2], y: [-1.6, 1.6] },
  ellipse: { x: [-2.6, 2.6], y: [-1.6, 1.6] },
  cycloid: { x: [-0.5, 13], y: [-0.6, 3.2] },
  projectile: { x: [-0.5, 10.5], y: [-0.5, 4.2] },
  lissajous: { x: [-1.8, 1.8], y: [-1.3, 1.3] },
};

/** A point moving along a parametric curve, with its velocity vector and tangent slope. */
export default function ParametricTracer({ curve: c0 = "cycloid" as Kind }: { curve?: Kind }) {
  const [kind, setKind] = useState<Kind>(c0);
  const [frac, setFrac] = useState(0.2);
  const [a, setA] = useState(1);
  const [b, setB] = useState(2);
  const [phi, setPhi] = useState(0);
  const C: ParamCurve = useMemo(() => (kind === "lissajous" ? lissajous(a, b, phi) : PARAM_CURVES[kind]), [kind, a, b, phi]);
  const t = C.t0 + frac * (C.t1 - C.t0);
  const px = C.x(t);
  const py = C.y(t);
  const vx = C.dx(t);
  const vy = C.dy(t);
  const speed = Math.hypot(vx, vy);
  const slope = Math.abs(vx) < 1e-9 ? "\\text{undefined (vertical)}" : (vy / vx).toFixed(3);
  const L = paramArcLength(C, C.t0, t, 600);
  const V = VIEWS[kind];
  const scale = (0.18 * (V.x[1] - V.x[0])) / Math.max(1, speed);

  return (
    <WidgetFrame
      title="Parametric curve tracer"
      controls={
        <>
          <Segmented label="Curve" value={kind} onChange={setKind} options={(Object.keys(LABELS) as Kind[]).map((k) => ({ value: k, label: LABELS[k] }))} />
          <Slider label="Time t" value={frac} min={0} max={1} step={0.002} onChange={setFrac} format={() => t.toFixed(2)} />
          {kind === "lissajous" && (
            <>
              <Slider label="x frequency a" value={a} min={1} max={5} step={1} onChange={setA} />
              <Slider label="y frequency b" value={b} min={1} max={5} step={1} onChange={setB} />
              <Slider label="Phase φ" value={phi} min={0} max={Math.PI} step={Math.PI / 24} onChange={setPhi} format={(x) => `${Math.round((x * 180) / Math.PI)}°`} />
            </>
          )}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${C.tex}`} />
          </p>
          <p>
            <Tex
              tex={`(x, y) = (${px.toFixed(2)},\\ ${py.toFixed(2)}),\\quad \\tfrac{dy}{dx} = \\tfrac{y^{\\prime}(t)}{x^{\\prime}(t)} = ${slope},\\quad \\text{speed} = ${speed.toFixed(2)},\\quad \\text{distance so far} \\approx ${L.toFixed(2)}`}
            />
          </p>
          <p className="text-muted">
            The arrow is the velocity <Tex tex="(x^{\prime}(t), y^{\prime}(t))" />, scaled to fit. It is always tangent to the curve, and its
            length is the speed. {kind === "cycloid" && "At the cusps the velocity is zero: the point on the rolling wheel touches the ground and momentarily stops."}
            {kind === "lissajous" && " On an oscilloscope in X–Y mode, the ratio a:b of the two frequencies is the ratio of the number of times the figure touches a horizontal edge to the number of times it touches a vertical edge, and a 1:1 figure's shape gives the phase shift."}
          </p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ x: V.x, y: V.y, padding: 0 }} preserveAspectRatio={kind === "lissajous" ? false : undefined} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        <Plot.Parametric xy={(s) => [C.x(s), C.y(s)]} domain={[C.t0, C.t1]} color="#9A9A9A" weight={1.5} />
        <Plot.Parametric xy={(s) => [C.x(s), C.y(s)]} domain={[C.t0, Math.max(C.t0 + 1e-6, t)]} color="var(--accent)" weight={3} />
        <Vector tail={[px, py]} tip={[px + vx * scale, py + vy * scale]} color="#FFB36B" weight={2.5} />
        <Point x={px} y={py} color="#F0F0F0" />
      </Mafs>
    </WidgetFrame>
  );
}
