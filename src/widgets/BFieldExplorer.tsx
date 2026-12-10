import { useId, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  MU0,
  dipoleAxisField,
  idealSolenoidField,
  loopAxisField,
  niceStep,
  si,
  solenoidAxisField,
  turnDensity,
  wireField,
} from "./circuits";

type Mode = "wire" | "loop" | "solenoid";

const C_FIELD = "var(--accent)";
const C_ALT = "#FFB36B";
const C_DIM = "#9A9A9A";
const C_INK = "#F0F0F0";

/** si() formatted for TeX, e.g. "12.3\\ \\text{µT}". */
const texSI = (x: number, unit: string, d = 3) => {
  const [num = "", u = ""] = si(x, unit, d).split(" ");
  return u.startsWith("µ") ? `${num}\\ \\mu\\text{${u.slice(1)}}` : `${num}\\ \\text{${u}}`;
};

/** Magnetic fields from currents: a long wire, a circular loop (on its axis) and a finite solenoid (on its axis). */
export default function BFieldExplorer({ mode: mode0 = "wire" }: { mode?: Mode }) {
  const [mode, setMode] = useState<Mode>(mode0);
  const [I, setI] = useState(5);
  const [out, setOut] = useState<"out" | "in">("out");
  const [rCm, setRCm] = useState(2);
  const [loopRCm, setLoopRCm] = useState(5);
  const [xCm, setXCm] = useState(8);
  const [N, setN] = useState(200);
  const [LCm, setLCm] = useState(20);
  const [solRCm, setSolRCm] = useState(2);
  const [sxCm, setSxCm] = useState(0);

  const title = mode === "wire" ? "Field of a long straight wire" : mode === "loop" ? "Field on the axis of a current loop" : "Field on the axis of a solenoid";

  return (
    <WidgetFrame
      title={title}
      controls={
        <>
          <Segmented
            label="Source"
            value={mode}
            onChange={setMode}
            options={[
              { value: "wire", label: "Straight wire" },
              { value: "loop", label: "Circular loop" },
              { value: "solenoid", label: "Solenoid" },
            ]}
          />
          <Slider label="Current I" value={I} min={0.5} max={20} step={0.5} onChange={setI} format={(v) => `${v.toFixed(1)} A`} />
          {mode === "wire" && (
            <>
              <Segmented
                label="Current"
                value={out}
                onChange={setOut}
                options={[
                  { value: "out", label: "⊙ out of page" },
                  { value: "in", label: "⊗ into page" },
                ]}
              />
              <Slider label="Distance r" value={rCm} min={0.5} max={10} step={0.1} onChange={setRCm} format={(v) => `${v.toFixed(1)} cm`} />
            </>
          )}
          {mode === "loop" && (
            <>
              <Slider label="Loop radius R" value={loopRCm} min={1} max={15} step={0.5} onChange={setLoopRCm} format={(v) => `${v.toFixed(1)} cm`} />
              <Slider label="Axial position x" value={xCm} min={-30} max={30} step={0.5} onChange={setXCm} format={(v) => `${v.toFixed(1)} cm`} />
            </>
          )}
          {mode === "solenoid" && (
            <>
              <Slider label="Turns N" value={N} min={10} max={1000} step={10} onChange={setN} />
              <Slider label="Length L" value={LCm} min={2} max={50} step={1} onChange={setLCm} format={(v) => `${v} cm`} />
              <Slider label="Radius R" value={solRCm} min={0.5} max={10} step={0.5} onChange={setSolRCm} format={(v) => `${v.toFixed(1)} cm`} />
              <Slider
                label="Position x"
                value={Math.max(-LCm, Math.min(LCm, sxCm))}
                min={-LCm}
                max={LCm}
                step={0.5}
                onChange={setSxCm}
                format={(v) => `${v.toFixed(1)} cm`}
              />
            </>
          )}
        </>
      }
      caption={
        mode === "wire" ? (
          <WireCaption I={I} r={rCm / 100} />
        ) : mode === "loop" ? (
          <LoopCaption I={I} R={loopRCm / 100} x={xCm / 100} />
        ) : (
          <SolenoidCaption I={I} N={N} L={LCm / 100} R={solRCm / 100} x={Math.max(-LCm, Math.min(LCm, sxCm)) / 100} />
        )
      }
    >
      {mode === "wire" && <WireView I={I} out={out === "out"} rCm={rCm} />}
      {mode === "loop" && <LoopView I={I} RCm={loopRCm} xCm={xCm} />}
      {mode === "solenoid" && <SolenoidView I={I} N={N} LCm={LCm} RCm={solRCm} xCm={Math.max(-LCm, Math.min(LCm, sxCm))} />}
    </WidgetFrame>
  );
}

// ---------------------------------------------------------------------------
// Wire
// ---------------------------------------------------------------------------

function WireView({ I, out, rCm }: { I: number; out: boolean; rCm: number }) {
  const id = useId().replace(/:/g, "");
  const RMAX = 10; // cm shown in the diagram (radius)
  const scale = 100 / RMAX; // svg units per cm
  // Field lines drawn at equal steps of B, so they crowd together where the field is strong: r_k = 10 cm / k.
  const radii = [1, 1.25, 1.6667, 2.5, 5, 10].map((r) => r * 0.95);
  // Out of page: counterclockwise (seen from the front); into page: clockwise.
  const sgn = out ? 1 : -1;
  const pr = rCm * scale;
  const Bnow = wireField(I, rCm / 100) * 1e6; // µT
  const arrowLen = 12 + 40 * Math.min(1, Bnow / (wireField(20, 0.02) * 1e6));
  // Probe at angle 30 degrees; B is tangent: direction (-sin, cos) for ccw.
  const a = Math.PI / 6;
  const px = pr * Math.cos(a);
  const py = -pr * Math.sin(a); // svg y down
  const tx = -Math.sin(a) * sgn;
  const ty = -Math.cos(a) * sgn;
  const rTop = 10;
  const yTop = wireField(20, 0.01) * 1e6 * 1.05;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <svg viewBox="-110 -110 220 220" className="mx-auto w-full max-w-[280px]" role="img" aria-label={`Wire seen end-on with current ${out ? "out of" : "into"} the page; field circles run ${out ? "counterclockwise" : "clockwise"}`}>
        <defs>
          <marker id={`${id}-a`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={C_FIELD} />
          </marker>
          <marker id={`${id}-b`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={C_ALT} />
          </marker>
        </defs>
        {radii.map((r) => {
          const R = r * scale;
          // A short arc at the top of each circle with an arrowhead showing the circulation.
          const a0 = -Math.PI / 2 + 0.25 * sgn;
          const a1 = -Math.PI / 2 - 0.25 * sgn;
          return (
            <g key={r}>
              <circle cx={0} cy={0} r={R} fill="none" stroke={C_FIELD} strokeOpacity={0.6} strokeWidth={1.2} />
              <path
                d={`M ${R * Math.cos(a0)} ${R * Math.sin(a0)} A ${R} ${R} 0 0 ${sgn > 0 ? 0 : 1} ${R * Math.cos(a1)} ${R * Math.sin(a1)}`}
                fill="none"
                stroke={C_FIELD}
                strokeWidth={1.6}
                markerEnd={`url(#${id}-a)`}
              />
            </g>
          );
        })}
        <circle cx={0} cy={0} r={7} fill="#1a1a1a" stroke={C_INK} strokeWidth={1.5} />
        {out ? (
          <circle cx={0} cy={0} r={2} fill={C_INK} />
        ) : (
          <path d="M -4 -4 L 4 4 M -4 4 L 4 -4" stroke={C_INK} strokeWidth={1.5} />
        )}
        <line x1={0} y1={0} x2={px} y2={py} stroke={C_DIM} strokeDasharray="3 3" />
        <circle cx={px} cy={py} r={3.5} fill={C_ALT} />
        <line x1={px} y1={py} x2={px + tx * arrowLen} y2={py + ty * arrowLen} stroke={C_ALT} strokeWidth={2.2} markerEnd={`url(#${id}-b)`} />
        <text x={px + 6} y={py + 14} fontSize={10} fill={C_ALT}>
          B
        </text>
        <text x={-104} y={104} fontSize={9} fill={C_DIM}>
          circles: equal steps in B
        </text>
      </svg>
      <div>
        <Mafs height={240} viewBox={{ x: [0, rTop], y: [0, yTop], padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false}>
          <Coordinates.Cartesian
            subdivisions={false}
            xAxis={{ lines: 2, labels: (v) => (v === 0 ? "" : `${v}`) }}
            yAxis={{ lines: niceStep(yTop), labels: (v) => (v === 0 ? "" : `${v}`) }}
          />
          <Plot.OfX y={(r) => Math.min(yTop * 1.5, wireField(I, r / 100) * 1e6)} domain={[0.05, rTop]} color={C_FIELD} weight={3} />
          <Line.Segment point1={[rCm, 0]} point2={[rCm, Math.min(yTop, Bnow)]} color={C_DIM} style="dashed" />
          {Bnow <= yTop && <Point x={rCm} y={Bnow} color={C_ALT} />}
        </Mafs>
        <p className="mt-1 text-center text-xs text-muted">B (µT) against r (cm)</p>
      </div>
    </div>
  );
}

function WireCaption({ I, r }: { I: number; r: number }) {
  return (
    <div className="space-y-1">
      <p>
        <Tex tex={`B = \\dfrac{\\mu_0 I}{2\\pi r} = \\dfrac{(4\\pi\\times10^{-7})(${I.toFixed(1)})}{2\\pi(${r.toFixed(3)}\\,\\text{m})} = ${texSI(wireField(I, r), "T")}`} />
      </p>
      <p className="text-muted">
        Right-hand rule: thumb along the current, fingers curl the way the field circles. Flip the current and every circle
        reverses. Move the probe out: doubling r halves B, so the field lines (drawn at equal steps of B) spread apart.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------

function LoopView({ I, RCm, xCm }: { I: number; RCm: number; xCm: number }) {
  const id = useId().replace(/:/g, "");
  const XM = 30;
  const B0 = loopAxisField(I, RCm / 100, 0) * 1e6;
  const top = B0 * 1.2;
  const B = (x: number) => loopAxisField(I, RCm / 100, x / 100) * 1e6;
  const Bd = (x: number) => Math.min(top * 2, dipoleAxisField(I, RCm / 100, x / 100) * 1e6);
  const Bnow = B(xCm);
  // Side view: axis horizontal, loop drawn as a thin ellipse at x = 0.
  const sx = 150 / XM; // svg units per cm
  const ry = Math.min(55, RCm * sx);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <svg viewBox="-160 -70 320 140" className="w-full" role="img" aria-label="Side view of a circular loop with its axis and the probe point">
        <defs>
          <marker id={`${id}-a`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={C_FIELD} />
          </marker>
        </defs>
        <line x1={-155} y1={0} x2={155} y2={0} stroke={C_DIM} strokeDasharray="4 3" />
        <text x={150} y={-5} fontSize={10} fill={C_DIM} textAnchor="end">
          x
        </text>
        <ellipse cx={0} cy={0} rx={Math.max(5, ry * 0.25)} ry={ry} fill="none" stroke={C_INK} strokeWidth={2} />
        {/* current direction: up on the near side */}
        <text x={Math.max(5, ry * 0.25) + 4} y={-ry + 10} fontSize={10} fill={C_INK}>
          I
        </text>
        <text x={4} y={ry + 12} fontSize={9} fill={C_DIM}>
          R
        </text>
        <line x1={xCm * sx} y1={0} x2={xCm * sx + 18 + 26 * Math.min(1, Bnow / B0)} y2={0} stroke={C_FIELD} strokeWidth={2.5} markerEnd={`url(#${id}-a)`} />
        <circle cx={xCm * sx} cy={0} r={4} fill={C_ALT} />
        <text x={xCm * sx} y={-10} fontSize={10} fill={C_ALT} textAnchor="middle">
          P
        </text>
      </svg>
      <div>
        <Mafs height={240} viewBox={{ x: [-XM, XM], y: [0, top], padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false}>
          <Coordinates.Cartesian
            subdivisions={false}
            xAxis={{ lines: 10, labels: (v) => `${v}` }}
            yAxis={{ lines: niceStep(top), labels: (v) => (v === 0 ? "" : `${v}`) }}
          />
          <Plot.OfX y={Bd} domain={[-XM, -0.5]} color={C_DIM} style="dashed" weight={2} />
          <Plot.OfX y={Bd} domain={[0.5, XM]} color={C_DIM} style="dashed" weight={2} />
          <Plot.OfX y={B} domain={[-XM, XM]} color={C_FIELD} weight={3} />
          <Point x={xCm} y={Bnow} color={C_ALT} />
        </Mafs>
        <p className="mt-1 text-center text-xs text-muted">B (µT) against x (cm): exact (solid), dipole (dashed)</p>
      </div>
    </div>
  );
}

function LoopCaption({ I, R, x }: { I: number; R: number; x: number }) {
  const B = loopAxisField(I, R, x);
  const Bd = dipoleAxisField(I, R, x);
  return (
    <div className="space-y-1">
      <p>
        <Tex tex={`B(x) = \\dfrac{\\mu_0 I R^2}{2(R^2 + x^2)^{3/2}} = ${texSI(B, "T")},\\quad B(0) = \\dfrac{\\mu_0 I}{2R} = ${texSI(loopAxisField(I, R, 0), "T")}`} />
      </p>
      <p>
        <Tex
          tex={`\\text{dipole: } \\dfrac{\\mu_0 (I\\pi R^2)}{2\\pi |x|^3} = ${x === 0 ? "\\infty" : texSI(Bd, "T")}${x === 0 ? "" : `,\\quad \\text{exact/dipole} = ${(B / Bd).toFixed(3)}`}`}
        />
      </p>
      <p className="text-muted">
        The field is strongest at the centre and points along the axis (right-hand rule: fingers along the current, thumb
        along B). Move the probe out past a few radii: the exact curve merges with the dipole curve, which falls off like{" "}
        <Tex tex="1/x^3" />.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Solenoid
// ---------------------------------------------------------------------------

function SolenoidView({ I, N, LCm, RCm, xCm }: { I: number; N: number; LCm: number; RCm: number; xCm: number }) {
  const L = LCm / 100;
  const R = RCm / 100;
  const ideal = idealSolenoidField(N, L, I) * 1e3; // mT
  const top = ideal * 1.25;
  const B = (x: number) => solenoidAxisField(N, L, R, I, x / 100) * 1e3;
  const Bnow = B(xCm);
  // Side view: x in [-LCm, LCm] maps to [-150, 150].
  const sx = 150 / LCm;
  const h = Math.min(50, Math.max(6, (RCm / LCm) * 150));
  const turns = Math.min(N, 40);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <svg viewBox="-160 -70 320 140" className="w-full" role="img" aria-label={`Side view of a solenoid with ${N} turns, drawn with ${turns} coils`}>
        <line x1={-155} y1={0} x2={155} y2={0} stroke={C_DIM} strokeDasharray="4 3" />
        <rect x={-75} y={-h} width={150} height={2 * h} fill="color-mix(in oklab, var(--accent) 10%, transparent)" stroke="none" />
        {Array.from({ length: turns }, (_, k) => {
          const x = -75 + (150 * (k + 0.5)) / turns;
          return <ellipse key={k} cx={x} cy={0} rx={Math.min(4, 60 / turns)} ry={h} fill="none" stroke={C_INK} strokeOpacity={0.8} strokeWidth={1.2} />;
        })}
        <text x={-75} y={h + 14} fontSize={10} fill={C_DIM} textAnchor="middle">
          −L/2
        </text>
        <text x={75} y={h + 14} fontSize={10} fill={C_DIM} textAnchor="middle">
          L/2
        </text>
        <circle cx={xCm * sx} cy={0} r={4} fill={C_ALT} />
        <text x={xCm * sx} y={-h - 6} fontSize={10} fill={C_ALT} textAnchor="middle">
          P
        </text>
      </svg>
      <div>
        <Mafs height={240} viewBox={{ x: [-LCm, LCm], y: [0, top], padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false}>
          <Coordinates.Cartesian
            subdivisions={false}
            xAxis={{ lines: niceStep(2 * LCm), labels: (v) => `${v}` }}
            yAxis={{ lines: niceStep(top), labels: (v) => (v === 0 ? "" : `${+v.toPrecision(3)}`) }}
          />
          <Line.Segment point1={[-LCm, ideal]} point2={[LCm, ideal]} color={C_DIM} style="dashed" />
          <Line.Segment point1={[-LCm / 2, 0]} point2={[-LCm / 2, top]} color={C_DIM} opacity={0.4} />
          <Line.Segment point1={[LCm / 2, 0]} point2={[LCm / 2, top]} color={C_DIM} opacity={0.4} />
          <Plot.OfX y={B} domain={[-LCm, LCm]} color={C_FIELD} weight={3} />
          <Point x={xCm} y={Bnow} color={C_ALT} />
        </Mafs>
        <p className="mt-1 text-center text-xs text-muted">B (mT) against x (cm); dashed: μ₀nI</p>
      </div>
    </div>
  );
}

function SolenoidCaption({ I, N, L, R, x }: { I: number; N: number; L: number; R: number; x: number }) {
  const n = turnDensity(N, L);
  const ideal = MU0 * n * I;
  const Bc = solenoidAxisField(N, L, R, I, 0);
  const Be = solenoidAxisField(N, L, R, I, L / 2);
  return (
    <div className="space-y-1">
      <p>
        <Tex tex={`B(x) = \\tfrac{\\mu_0 n I}{2}(\\cos\\theta_1 - \\cos\\theta_2),\\quad n = N/L = ${n.toFixed(0)}\\ \\text{m}^{-1},\\quad \\mu_0 n I = ${texSI(ideal, "T")}`} />
      </p>
      <p>
        <Tex
          tex={`B(x) = ${texSI(solenoidAxisField(N, L, R, I, x), "T")},\\quad B(0)/\\mu_0 n I = ${(Bc / ideal).toFixed(3)},\\quad B_{\\text{end}}/B(0) = ${(Be / Bc).toFixed(3)}`}
        />
      </p>
      <p className="text-muted">
        θ₁ and θ₂ are the angles from the axis to the two end rims seen from P. Make the solenoid long and thin (L ≫ R):
        the field inside flattens to <Tex tex="\mu_0 n I" /> and drops to half at each end. A short, fat coil never reaches
        the ideal value.
      </p>
    </div>
  );
}
