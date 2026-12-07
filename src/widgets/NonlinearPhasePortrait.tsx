import { useMemo, useState, type ReactNode } from "react";
import { Coordinates, Line, Mafs, Point, Polyline, useMovablePoint } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  PRESETS,
  defaults,
  directionField,
  findEquilibria,
  rk4Orbit,
  type EqKind,
  type PresetId,
} from "./nonlinear";

const COLORS: Record<EqKind, string> = {
  saddle: "#FFB36B",
  "stable node": "#7EE787",
  "stable spiral": "#7EE787",
  "unstable node": "#FF7B72",
  "unstable spiral": "#FF7B72",
  center: "#79C0FF",
  degenerate: "#C9C9C9",
};

const ORDER: PresetId[] = ["pendulum", "damped", "vanderpol", "competing", "predprey"];

/** Phase portrait of a planar nonlinear system: direction field, equilibria classified by the
 *  Jacobian, and the RK4 trajectory (forward and backward) through a draggable point. */
export default function NonlinearPhasePortrait({ preset = "pendulum" }: { preset?: PresetId }) {
  const [id, setId] = useState<PresetId>(ORDER.includes(preset) ? preset : "pendulum");
  return (
    <Portrait
      key={id}
      id={id}
      picker={
        <Segmented
          label="System"
          value={id}
          onChange={setId}
          options={ORDER.map((k) => ({ value: k, label: PRESETS[k].label }))}
        />
      }
    />
  );
}

function Portrait({ id, picker }: { id: PresetId; picker: ReactNode }) {
  const P = PRESETS[id];
  const [params, setParams] = useState<Record<string, number>>(() => defaults(P));
  const clamp = (v: number, r: [number, number]) => Math.min(r[1], Math.max(r[0], v));
  const start = useMovablePoint(P.start, { constrain: ([x, y]) => [clamp(x, P.x), clamp(y, P.y)] });
  const [x0, y0] = start.point;
  const F = useMemo(() => P.field(params), [P, params]);
  const arrows = useMemo(() => directionField(F, P.x, P.y), [F, P]);
  const eqs = useMemo(() => findEquilibria(F, P.x, P.y), [F, P]);
  const lim = 4 * Math.max(Math.abs(P.x[0]), Math.abs(P.x[1]), Math.abs(P.y[0]), Math.abs(P.y[1]));
  const fwd = useMemo(() => rk4Orbit(F, x0, y0, P.T, 3000, lim), [F, x0, y0, P.T, lim]);
  const bwd = useMemo(() => rk4Orbit(F, x0, y0, -P.T / 3, 1000, lim), [F, x0, y0, P.T, lim]);

  return (
    <WidgetFrame
      title="Nonlinear phase portrait"
      controls={
        <>
          {picker}
          {P.params.map((q) => (
            <Slider
              key={q.key}
              label={q.label}
              value={params[q.key] ?? q.value}
              min={q.min}
              max={q.max}
              step={q.step}
              onChange={(v) => setParams((s) => ({ ...s, [q.key]: v }))}
              format={(v) => v.toFixed(2)}
            />
          ))}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={P.tex(params)} />
          </p>
          <p className="text-muted">{P.note}</p>
          <p className="text-muted">
            Drag the point. Bright curve: where it goes (RK4, forward in time); faint curve: where it came from. Equilibria,
            classified from the Jacobian:{" "}
            {eqs.map((e, i) => (
              <span key={i} style={{ color: COLORS[e.kind] }}>
                ({e.x.toFixed(2)}, {e.y.toFixed(2)}) {e.kind}
                {i < eqs.length - 1 ? "; " : "."}
              </span>
            ))}
          </p>
        </div>
      }
    >
      <Mafs
        height={340}
        viewBox={{ x: P.x, y: P.y, padding: 0 }}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        {arrows.map((s, i) => (
          <Line.Segment key={i} point1={s[0]} point2={s[1]} color="#9A9A9A" opacity={0.55} />
        ))}
        {bwd.length > 1 && <Polyline points={bwd} color="var(--accent)" weight={1.5} strokeOpacity={0.4} strokeStyle="dashed" />}
        {fwd.length > 1 && <Polyline points={fwd} color="var(--accent)" weight={2.5} />}
        {eqs.map((e, i) => (
          <Point key={i} x={e.x} y={e.y} color={COLORS[e.kind]} />
        ))}
        {start.element}
      </Mafs>
    </WidgetFrame>
  );
}
