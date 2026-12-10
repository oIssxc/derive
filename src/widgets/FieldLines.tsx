import { useMemo, useState } from "react";
import { Coordinates, Mafs, MovablePoint, Text, Vector, useMovablePoint, useTransformContext, vec } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { contourGrid, fieldAt, fieldLines, fmtSI, potentialAt, type Charge, type Segment, type Vec2 } from "./em";

type Preset = "single" | "dipole" | "like" | "quadrupole";

const PRESETS: Record<Preset, Charge[]> = {
  single: [{ x: 0, y: 0, q: 2 }],
  dipole: [
    { x: -3, y: 0, q: 2 },
    { x: 3, y: 0, q: -2 },
  ],
  like: [
    { x: -3, y: 0, q: 2 },
    { x: 3, y: 0, q: 2 },
  ],
  quadrupole: [
    { x: -3, y: -3, q: 2 },
    { x: 3, y: -3, q: -2 },
    { x: 3, y: 3, q: 2 },
    { x: -3, y: 3, q: -2 },
  ],
};

const XR: Vec2 = [-9, 9];
const YR: Vec2 = [-7, 7];
const C_POS = "#FF8A8A";
const C_NEG = "#7FB2FF";
const C_LINE = "var(--accent)";
const C_PROBE = "#FFD38C";
const LEVELS = [100, 200, 400, 800, 1600, 3200];
const btnClass = "cursor-pointer rounded-lg border border-line px-3 py-1 text-xs text-ink hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40";

const fmtQ = (q: number) => `${q > 0 ? "+" : q < 0 ? "−" : ""}${Math.abs(q)}`;

/** Field lines with an arrowhead at their middle, drawn as one SVG path in pixel space. */
function LinesLayer({ lines }: { lines: Vec2[][] }) {
  const { viewTransform } = useTransformContext();
  const { d, heads } = useMemo(() => {
    let d = "";
    let heads = "";
    for (const l of lines) {
      const px = l.map((p) => vec.transform(p, viewTransform));
      px.forEach((p, i) => {
        d += `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
      });
      if (px.length < 8) continue;
      const m = Math.floor(px.length / 2);
      const a = px[m - 2]!;
      const b = px[m + 2]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len === 0) continue;
      const ux = (b[0] - a[0]) / len;
      const uy = (b[1] - a[1]) / len;
      const t = px[m]!;
      const bx = t[0] - ux * 8;
      const by = t[1] - uy * 8;
      heads += `M${(t[0] + ux * 2).toFixed(1)},${(t[1] + uy * 2).toFixed(1)}L${(bx - uy * 4).toFixed(1)},${(by + ux * 4).toFixed(1)}L${(bx + uy * 4).toFixed(1)},${(by - ux * 4).toFixed(1)}Z`;
    }
    return { d, heads };
  }, [lines, viewTransform]);
  return (
    <g>
      <path d={d} fill="none" stroke={C_LINE} strokeWidth={1.4} strokeOpacity={0.85} />
      <path d={heads} fill={C_LINE} />
    </g>
  );
}

/** Equipotential segments, dashed; positive levels warm, negative cool, zero grey. */
function ContourLayer({ sets }: { sets: { level: number; segs: Segment[] }[] }) {
  const { viewTransform } = useTransformContext();
  return (
    <g>
      {sets.map(({ level, segs }) => {
        let d = "";
        for (const [a, b] of segs) {
          const p = vec.transform(a, viewTransform);
          const q = vec.transform(b, viewTransform);
          d += `M${p[0].toFixed(1)},${p[1].toFixed(1)}L${q[0].toFixed(1)},${q[1].toFixed(1)}`;
        }
        const color = level > 0 ? C_POS : level < 0 ? C_NEG : "#BDBDBD";
        return <path key={level} d={d} fill="none" stroke={color} strokeWidth={1} strokeDasharray={level === 0 ? "2 3" : "5 3"} strokeOpacity={0.75} />;
      })}
    </g>
  );
}

/** Point charges with RK4-traced field lines, equipotentials and a probe reading E and V. */
export default function FieldLines({ preset = "dipole" }: { preset?: Preset }) {
  const [p, setP] = useState<Preset>(PRESETS[preset] ? preset : "dipole");
  const [charges, setCharges] = useState<Charge[]>(() => PRESETS[p].map((c) => ({ ...c })));
  const [sel, setSel] = useState(0);
  const [showV, setShowV] = useState<"on" | "off">("off");
  const probe = useMovablePoint([0, 4], { color: C_PROBE, constrain: ([x, y]) => [Math.min(XR[1], Math.max(XR[0], x)), Math.min(YR[1], Math.max(YR[0], y))] });

  const choosePreset = (k: Preset) => {
    setP(k);
    setCharges(PRESETS[k].map((c) => ({ ...c })));
    setSel(0);
  };
  const selected = charges[Math.min(sel, charges.length - 1)];
  const setQ = (q: number) => setCharges((cs) => cs.map((c, i) => (i === sel ? { ...c, q } : c)));
  const move = (i: number, [x, y]: Vec2) => {
    setSel(i);
    setCharges((cs) => cs.map((c, j) => (j === i ? { ...c, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } : c)));
  };
  const add = () => {
    if (charges.length >= 6) return;
    setCharges((cs) => [...cs, { x: 0, y: -4, q: -1 }]);
    setSel(charges.length);
  };
  const remove = () => {
    if (charges.length <= 1) return;
    setCharges((cs) => cs.filter((_, i) => i !== sel));
    setSel(0);
  };

  const lines = useMemo(() => fieldLines(charges, { perNc: 6, bound: 11, maxSteps: 700, h: 0.08 }), [charges]);
  const contours = useMemo(() => {
    if (showV === "off") return [];
    const nx = 90;
    const ny = 70;
    const dx = (XR[1] - XR[0]) / nx;
    const dy = (YR[1] - YR[0]) / ny;
    const g: number[][] = [];
    for (let j = 0; j <= ny; j++) {
      const row: number[] = [];
      for (let i = 0; i <= nx; i++) row.push(potentialAt(charges, XR[0] + i * dx, YR[0] + j * dy));
      g.push(row);
    }
    const hasPos = charges.some((c) => c.q > 0);
    const hasNeg = charges.some((c) => c.q < 0);
    const levels = [...(hasPos ? LEVELS : []), ...(hasNeg ? LEVELS.map((l) => -l) : []), ...(hasPos && hasNeg ? [0] : [])];
    return levels.map((level) => ({ level, segs: contourGrid(g, XR[0], YR[0], dx, dy, level) }));
  }, [charges, showV]);

  const [ex, ey] = fieldAt(charges, probe.x, probe.y);
  const Emag = Math.hypot(ex, ey);
  const V = potentialAt(charges, probe.x, probe.y);
  const arrowLen = Math.min(3, 0.9 * Math.log10(1 + Emag / 300));
  const tip: Vec2 = Emag > 0 ? [probe.x + (ex / Emag) * arrowLen, probe.y + (ey / Emag) * arrowLen] : [probe.x, probe.y];
  const angle = (Math.atan2(ey, ex) * 180) / Math.PI;
  const net = charges.reduce((s, c) => s + c.q, 0);

  return (
    <WidgetFrame
      title="Electric field lines"
      controls={
        <>
          <Segmented
            label="Preset"
            value={p}
            onChange={choosePreset}
            options={[
              { value: "single", label: "Single" },
              { value: "dipole", label: "Dipole" },
              { value: "like", label: "Like charges" },
              { value: "quadrupole", label: "Quadrupole" },
            ]}
          />
          <Segmented
            label="Selected"
            value={String(Math.min(sel, charges.length - 1))}
            onChange={(v) => setSel(Number(v))}
            options={charges.map((c, i) => ({ value: String(i), label: `q${i + 1} (${fmtQ(c.q)} nC)` }))}
          />
          {selected && (
            <Slider label="Charge q" value={selected.q} min={-5} max={5} step={0.5} onChange={setQ} format={(q) => `${fmtQ(q)} nC`} />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btnClass} onClick={add} disabled={charges.length >= 6}>
              Add charge
            </button>
            <button type="button" className={btnClass} onClick={remove} disabled={charges.length <= 1}>
              Remove selected
            </button>
            <button type="button" className={btnClass} aria-pressed={showV === "on"} onClick={() => setShowV((s) => (s === "on" ? "off" : "on"))}>
              {showV === "on" ? "Hide equipotentials" : "Show equipotentials"}
            </button>
          </div>
        </>
      }
      caption="Drag the charges and the yellow probe. Lines start on + charges (12 lines per 2 nC) and end on − charges; where they crowd the field is strong. Turn on the equipotentials: they always cross the field lines at right angles."
    >
      <Mafs height={340} viewBox={{ x: XR, y: YR }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 2, labels: (x) => `${x}` }} yAxis={{ lines: 2, labels: (y) => `${y}` }} />
        {showV === "on" && <ContourLayer sets={contours} />}
        <LinesLayer lines={lines} />
        {charges.map((c, i) => (
          <MovablePoint
            key={i}
            point={[c.x, c.y]}
            color={c.q >= 0 ? C_POS : C_NEG}
            onMove={(pt) => move(i, pt)}
            constrain={([x, y]) => [Math.min(8, Math.max(-8, x)), Math.min(6.5, Math.max(-6.5, y))]}
          />
        ))}
        {charges.map((c, i) => (
          <Text key={`t${i}`} x={c.x} y={c.y + 0.55} attach="n" size={13} color={c.q >= 0 ? C_POS : C_NEG}>
            {`${i === sel ? "▸" : ""}q${i + 1} ${fmtQ(c.q)}`}
          </Text>
        ))}
        {Emag > 0 && arrowLen > 0.05 && <Vector tail={[probe.x, probe.y]} tip={tip} color={C_PROBE} weight={3} />}
        {probe.element}
      </Mafs>
      <p className="mt-2 font-mono text-xs text-ink">
        probe ({probe.x.toFixed(1)}, {probe.y.toFixed(1)}) cm · E = ({fmtSI(ex, "N/C")}, {fmtSI(ey, "N/C")}) · |E| = {fmtSI(Emag, "N/C")} at{" "}
        {angle.toFixed(0)}° · V = {fmtSI(V, "V")}
      </p>
      <p className="font-mono text-xs text-muted">
        net charge {fmtQ(net)} nC · {lines.length} lines · axes in cm{showV === "on" ? ` · contours at ±${LEVELS.join(", ±")} V (0 V dotted)` : ""}
      </p>
      <p className="text-sm">
        <Tex tex="\vec E = \sum_i \frac{k q_i}{r_i^2}\,\hat r_i,\qquad V = \sum_i \frac{k q_i}{r_i},\qquad k = 8.99\times10^9\ \mathrm{N\,m^2/C^2}" />
      </p>
    </WidgetFrame>
  );
}
