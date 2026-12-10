import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Coordinates, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  K,
  diskField,
  diskFieldNumeric,
  elementField,
  fmtSI,
  infiniteLineField,
  infinitePlaneField,
  pointField,
  ringField,
  ringFieldNumeric,
  ringNearField,
  rodField,
  rodFieldNumeric,
} from "./em";

type Mode = "rod" | "ring" | "disk";
type P2 = [number, number];
type V3 = [number, number, number];

const C_DIST = "var(--accent)";
const C_POINT = "#FFB36B";
const C_NEAR = "#F79BD3";
const C_A = "#5FF4D0";
const C_B = "#FFD38C";
const MUTED = "#9A9A9A";
const NC = 1e-9;
const CM = 0.01;

/** Closed-form axial field (N/C) at x cm for charge Q nC and size a cm (rod length L, or radius R). */
function fieldOf(mode: Mode, Q: number, a: number, x: number): number {
  if (mode === "rod") return rodField(Q * NC, a * CM, x * CM);
  if (mode === "ring") return ringField(Q * NC, a * CM, x * CM);
  return diskField(Q * NC, a * CM, x * CM);
}

function numericOf(mode: Mode, Q: number, a: number, x: number): number {
  if (mode === "rod") return rodFieldNumeric(Q * NC, a * CM, x * CM, 400)[0];
  if (mode === "ring") return ringFieldNumeric(Q * NC, a * CM, x * CM, 200)[0];
  return diskFieldNumeric(Q * NC, a * CM, x * CM, 400);
}

function nearOf(mode: Mode, Q: number, a: number, x: number): number {
  if (mode === "rod") return infiniteLineField((Q * NC) / (a * CM), x * CM);
  if (mode === "ring") return ringNearField(Q * NC, a * CM, x * CM);
  return infinitePlaneField((Q * NC) / (Math.PI * (a * CM) ** 2));
}

const NEAR_LABEL: Record<Mode, string> = {
  rod: "infinite line 2kλ/x",
  ring: "near centre kQx/R³",
  disk: "infinite plane σ/2ε₀",
};

const TEX: Record<Mode, string> = {
  rod: "E = \\int_{-L/2}^{L/2} \\frac{k\\lambda\\,x\\,dy}{(x^2+y^2)^{3/2}} = \\frac{k\\lambda L}{x\\sqrt{x^2+(L/2)^2}}",
  ring: "E = \\oint \\frac{k\\,dq\\;x}{(x^2+R^2)^{3/2}} = \\frac{kQx}{(x^2+R^2)^{3/2}}",
  disk: "E = \\int_0^R \\frac{k\\,\\sigma\\,2\\pi s\\,ds\\;x}{(x^2+s^2)^{3/2}} = 2\\pi k\\sigma\\left(1-\\frac{x}{\\sqrt{x^2+R^2}}\\right)",
};

const X_LOG: P2 = [-1, 2]; // 0.1 cm .. 100 cm
const Y_LOG: P2 = [0, 8.3];
const lg = (v: number) => (v > 0 ? Math.log10(v) : -10);

function Arrow({ from, vec, color, label, dashed = false, width = 2.5 }: { from: P2; vec: P2; color: string; label?: string; dashed?: boolean; width?: number }) {
  const len = Math.hypot(vec[0], vec[1]);
  if (len < 2) return null;
  const ux = vec[0] / len;
  const uy = vec[1] / len;
  const tip: P2 = [from[0] + vec[0], from[1] + vec[1]];
  const hl = Math.min(9, len * 0.5);
  const base: P2 = [tip[0] - ux * hl, tip[1] - uy * hl];
  return (
    <g>
      <line x1={from[0]} y1={from[1]} x2={base[0]} y2={base[1]} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "5 3" : undefined} />
      <polygon points={`${tip[0]},${tip[1]} ${base[0] - uy * 4.5},${base[1] + ux * 4.5} ${base[0] + uy * 4.5},${base[1] - ux * 4.5}`} fill={color} />
      {label && (
        <text x={tip[0] + ux * 12} y={tip[1] + uy * 12} fill={color} fontSize={12} fontWeight={600} textAnchor="middle" dominantBaseline="middle">
          {label}
        </text>
      )}
    </g>
  );
}

/** Side/oblique diagram: the distribution, a dq element and its mirror, their dE at the field point P and the sum. */
function Diagram({ mode, a, x, s, phi, onDrag }: { mode: Mode; a: number; x: number; s: number; phi: number; onDrag: (pt: P2, proj: (p: V3) => P2) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const W = 400;
  const H = 230;
  const ox = 70;
  const oy = 115;
  const half = mode === "rod" ? a / 2 : a;
  const scale = Math.min(90 / half, 300 / Math.max(x, 1e-6));
  // oblique projection of 3D (x along the axis, y up, z toward the viewer)
  const proj = ([X, Y, Z]: V3): P2 => [ox + scale * (X - 0.4 * Z), oy - scale * (Y - 0.3 * Z)];
  const Pt = proj([x, 0, 0]);

  // element and its mirror (3D positions, metres-free: cm)
  let e1: V3;
  let e2: V3;
  if (mode === "rod") {
    e1 = [0, s * half, 0];
    e2 = [0, -s * half, 0];
  } else {
    const rr = mode === "ring" ? a : s * a;
    e1 = [0, rr * Math.cos(phi), rr * Math.sin(phi)];
    e2 = [0, -rr * Math.cos(phi), -rr * Math.sin(phi)];
  }
  const d1 = elementField(1, x, e1[1], e1[2]);
  const d2 = elementField(1, x, e2[1], e2[2]);
  const ref = 1 / (x * x); // dE of an element at the centre (largest possible)
  const L = 70;
  const toScreen = (v: V3): P2 => {
    const q = proj([v[0], v[1], v[2]]);
    const o = proj([0, 0, 0]);
    return [((q[0] - o[0]) / scale) * (L / ref), ((q[1] - o[1]) / scale) * (L / ref)];
  };
  const v1 = toScreen(d1.map((c) => c / K) as V3);
  const v2 = toScreen(d2.map((c) => c / K) as V3);
  const sum: P2 = [v1[0] + v2[0], v1[1] + v2[1]];
  const E1 = proj(e1);
  const E2 = proj(e2);

  const ringPath = (r: number) => {
    let d = "";
    for (let i = 0; i <= 72; i++) {
      const t = (2 * Math.PI * i) / 72;
      const p = proj([0, r * Math.cos(t), r * Math.sin(t)]);
      d += `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    }
    return d;
  };

  const toSvg = (e: RPointerEvent<SVGSVGElement>): P2 | null => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM?.();
    if (!svg || !m) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const r = pt.matrixTransform(m.inverse());
    return [r.x, r.y];
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className="mx-auto block h-auto w-full max-w-[560px] touch-none select-none"
      role="img"
      aria-label={`Charge element dq and its mirror image; their dE vectors at the field point add along the axis and cancel sideways`}
      onPointerMove={(e) => {
        if (!dragging.current) return;
        const p = toSvg(e);
        if (p) onDrag(p, proj);
      }}
      onPointerUp={() => (dragging.current = false)}
      onPointerLeave={() => (dragging.current = false)}
    >
      {/* axis */}
      <line x1={10} y1={oy} x2={W - 10} y2={oy} stroke={MUTED} strokeWidth={1} strokeDasharray="4 4" />
      {mode === "rod" && (
        <line x1={ox} y1={proj([0, half, 0])[1]} x2={ox} y2={proj([0, -half, 0])[1]} stroke={C_DIST} strokeWidth={6} strokeLinecap="round" opacity={0.8} />
      )}
      {mode === "ring" && <path d={ringPath(a)} fill="none" stroke={C_DIST} strokeWidth={4} opacity={0.8} />}
      {mode === "disk" && (
        <>
          <path d={ringPath(a)} fill="color-mix(in oklab, var(--accent) 22%, transparent)" stroke={C_DIST} strokeWidth={2} />
          <path d={ringPath(s * a)} fill="none" stroke={C_B} strokeWidth={1} strokeDasharray="3 3" />
        </>
      )}
      {/* lines from elements to P */}
      <line x1={E1[0]} y1={E1[1]} x2={Pt[0]} y2={Pt[1]} stroke={C_A} strokeWidth={1} strokeDasharray="3 3" />
      <line x1={E2[0]} y1={E2[1]} x2={Pt[0]} y2={Pt[1]} stroke={C_B} strokeWidth={1} strokeDasharray="3 3" />
      <Arrow from={Pt} vec={v1} color={C_A} label="dE" />
      <Arrow from={Pt} vec={v2} color={C_B} label="dE′" />
      <Arrow from={Pt} vec={sum} color="#F0F0F0" label="sum" dashed width={3} />
      <circle cx={Pt[0]} cy={Pt[1]} r={4} fill="#F0F0F0" />
      <text x={Pt[0]} y={Pt[1] + 20} fill="#F0F0F0" fontSize={12} textAnchor="middle">
        P
      </text>
      <circle cx={E2[0]} cy={E2[1]} r={6} fill={C_B} stroke="#111" />
      <text x={E2[0] - 12} y={E2[1] + 4} fill={C_B} fontSize={11} textAnchor="end">
        dq′
      </text>
      <circle
        cx={E1[0]}
        cy={E1[1]}
        r={9}
        fill={C_A}
        stroke="#111"
        className="cursor-grab"
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.ownerSVGElement?.setPointerCapture?.(e.pointerId);
        }}
      />
      <text x={E1[0] - 14} y={E1[1] + 4} fill={C_A} fontSize={11} textAnchor="end">
        dq (drag)
      </text>
      <text x={10} y={H - 8} fill={MUTED} fontSize={10}>
        {scale * half < 89 ? "diagram zoomed out to fit P" : `field point at x = ${x.toFixed(1)} cm`}
      </text>
    </svg>
  );
}

/** Axial field of a finite rod, ring or disk, compared with the point charge and the infinite line/plane. */
export default function LineChargeField({ mode = "rod" }: { mode?: Mode }) {
  const [m, setM] = useState<Mode>(mode);
  const [Q, setQ] = useState(5);
  const [size, setSize] = useState<Record<Mode, number>>({ rod: 20, ring: 10, disk: 10 });
  const [x, setX] = useState(5);
  const [s, setS] = useState(0.6);
  const [phi, setPhi] = useState(1.1);
  const a = size[m];

  const E = fieldOf(m, Q, a, x);
  const En = numericOf(m, Q, a, x);
  const Ep = pointField(Q * NC, x * CM);
  const Enear = nearOf(m, Q, a, x);
  const sizeLabel = m === "rod" ? "Rod length L" : m === "ring" ? "Ring radius R" : "Disk radius R";

  const onDrag = ([px, py]: P2, proj: (p: [number, number, number]) => P2) => {
    if (m === "rod") {
      const top = proj([0, a / 2, 0])[1];
      const bot = proj([0, -a / 2, 0])[1];
      setS(Math.max(-1, Math.min(1, 1 - (2 * (py - top)) / (bot - top))));
      return;
    }
    const r = m === "ring" ? a : Math.max(0.05, Math.abs(s)) * a;
    let best = phi;
    let bd = Infinity;
    for (let i = 0; i < 120; i++) {
      const t = (2 * Math.PI * i) / 120;
      const q = proj([0, r * Math.cos(t), r * Math.sin(t)]);
      const d = (q[0] - px) ** 2 + (q[1] - py) ** 2;
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    setPhi(best);
  };

  return (
    <WidgetFrame
      title="Field of a charged rod, ring and disk"
      controls={
        <>
          <Segmented
            label="Distribution"
            value={m}
            onChange={setM}
            options={[
              { value: "rod", label: "Rod (bisector)" },
              { value: "ring", label: "Ring (axis)" },
              { value: "disk", label: "Disk (axis)" },
            ]}
          />
          <Slider label="Total charge Q" value={Q} min={1} max={10} step={0.5} onChange={setQ} format={(v) => `${v} nC`} />
          <Slider label={sizeLabel} value={a} min={m === "rod" ? 2 : 1} max={m === "rod" ? 40 : 20} step={0.5} onChange={(v) => setSize((o) => ({ ...o, [m]: v }))} format={(v) => `${v} cm`} />
          <Slider label="Field point x" value={x} min={0.2} max={60} step={0.1} onChange={setX} format={(v) => `${v.toFixed(1)} cm`} />
          {m === "rod" ? (
            <Slider label="Element y" value={s} min={-1} max={1} step={0.01} onChange={setS} format={(v) => `${((v * a) / 2).toFixed(1)} cm`} />
          ) : (
            <>
              <Slider label="Element angle φ" value={phi} min={0} max={2 * Math.PI} step={0.01} onChange={setPhi} format={(v) => `${((v * 180) / Math.PI).toFixed(0)}°`} />
              {m === "disk" && <Slider label="Element radius s" value={Math.max(0.05, Math.abs(s))} min={0.05} max={1} step={0.01} onChange={setS} format={(v) => `${(v * a).toFixed(1)} cm`} />}
            </>
          )}
        </>
      }
      caption="Drag the dq element: its mirror partner dq′ always cancels the sideways part of dE, so only the axial parts add up. On the log–log plot, slide x far out and the curve merges with the point-charge line kQ/x²; close in it follows the infinite line (rod) or infinite plane (disk)."
    >
      <Diagram mode={m} a={a} x={x} s={m === "rod" ? s : Math.max(0.05, Math.abs(s))} phi={phi} onDrag={onDrag} />
      <Mafs height={260} viewBox={{ x: X_LOG, y: Y_LOG }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian
          subdivisions={false}
          xAxis={{ lines: 1, labels: (u) => (Number.isInteger(u) ? `${10 ** u} cm` : "") }}
          yAxis={{ lines: 1, labels: (u) => (Number.isInteger(u) && u > 0 ? `1e${u}` : "") }}
        />
        <Plot.OfX y={(u) => lg(pointField(Q * NC, 10 ** u * CM))} color={C_POINT} style="dashed" />
        <Plot.OfX y={(u) => lg(nearOf(m, Q, a, 10 ** u))} color={C_NEAR} style="dashed" weight={1.5} />
        <Plot.OfX y={(u) => lg(fieldOf(m, Q, a, 10 ** u))} color={C_DIST} weight={3} />
        <Point x={Math.log10(x)} y={lg(E)} color="#F0F0F0" />
      </Mafs>
      <p className="mt-1 text-xs text-muted">
        log–log: <span style={{ color: C_DIST }}>━ {m}</span> · <span style={{ color: C_POINT }}>╌ point charge kQ/x²</span> ·{" "}
        <span style={{ color: C_NEAR }}>╌ {NEAR_LABEL[m]}</span> · vertical axis E in N/C
      </p>
      <p className="mt-2 font-mono text-xs text-ink">
        x = {x.toFixed(1)} cm · E = {fmtSI(E, "N/C")} (Simpson: {fmtSI(En, "N/C")}) · point charge {fmtSI(Ep, "N/C")} · {NEAR_LABEL[m]} {fmtSI(Enear, "N/C")} · E/E_point ={" "}
        {(E / Ep).toFixed(3)}
      </p>
      <p className="text-sm">
        <Tex tex={TEX[m]} />
      </p>
    </WidgetFrame>
  );
}
