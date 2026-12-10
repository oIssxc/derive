import { useEffect, useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { E_CHARGE, M_ELECTRON, M_PROTON, cyclotron, fmtSI, pushParticle, selectorSpeed, type FieldsAt, type Particle } from "./em";

type Mode = "cyclotron" | "selector";
type P2 = [number, number];

const C_POS = "#FF8A8A";
const C_NEG = "#7FB2FF";
const C_V = "#5FF4D0";
const C_F = "#F79BD3";
const C_FAST = "#FFB36B";
const C_SLOW = "#B9A3FF";
const MUTED = "#9A9A9A";
const btnClass = "cursor-pointer rounded-lg border border-line px-3 py-1 text-xs text-ink hover:border-[var(--accent)]";
const svgClass = "mx-auto block h-auto w-full max-w-[520px]";

function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function Arrow({ from, vec, color, label }: { from: P2; vec: P2; color: string; label?: string }) {
  const len = Math.hypot(vec[0], vec[1]);
  if (len < 2) return null;
  const ux = vec[0] / len;
  const uy = vec[1] / len;
  const tip: P2 = [from[0] + vec[0], from[1] + vec[1]];
  const hl = Math.min(9, len * 0.5);
  const base: P2 = [tip[0] - ux * hl, tip[1] - uy * hl];
  return (
    <g>
      <line x1={from[0]} y1={from[1]} x2={base[0]} y2={base[1]} stroke={color} strokeWidth={2.5} />
      <polygon points={`${tip[0]},${tip[1]} ${base[0] - uy * 4.5},${base[1] + ux * 4.5} ${base[0] + uy * 4.5},${base[1] - ux * 4.5}`} fill={color} />
      {label && (
        <text x={tip[0] + ux * 12} y={tip[1] + uy * 12} fill={color} fontSize={12} fontWeight={600} textAnchor="middle" dominantBaseline="middle">
          {label}
        </text>
      )}
    </g>
  );
}

/** ⊗ symbols for B into the page. */
function BGrid({ x0, y0, x1, y1, step }: { x0: number; y0: number; x1: number; y1: number; step: number }) {
  const out = [];
  for (let x = x0 + step / 2; x < x1; x += step)
    for (let y = y0 + step / 2; y < y1; y += step)
      out.push(
        <g key={`${x},${y}`} opacity={0.35}>
          <circle cx={x} cy={y} r={4.5} fill="none" stroke={MUTED} strokeWidth={1} />
          <path d={`M${x - 3},${y - 3}L${x + 3},${y + 3}M${x - 3},${y + 3}L${x + 3},${y - 3}`} stroke={MUTED} strokeWidth={1} />
        </g>,
      );
  return <g>{out}</g>;
}

/* ---------------------------------------------------------------- cyclotron */

type Species = "electron" | "proton";
const SPECIES: Record<Species, { m: number; q: number; name: string; anti: string; B: [number, number, number]; Bunit: number; BunitName: string; view: number; slow: number }> = {
  // B slider in mT for the electron, in T for the proton; view = half-width in m; slow = sim seconds per real second
  electron: { m: M_ELECTRON, q: -E_CHARGE, name: "electron", anti: "positron", B: [1, 5, 2], Bunit: 1e-3, BunitName: "mT", view: 0.13, slow: 1e-8 },
  proton: { m: M_PROTON, q: E_CHARGE, name: "proton", anti: "antiproton", B: [0.5, 2, 1], Bunit: 1, BunitName: "T", view: 0.46, slow: 5e-8 },
};

function Cyclotron() {
  const [sp, setSp] = useState<Species>("proton");
  const [flip, setFlip] = useState<"no" | "yes">("no");
  const [v6, setV6] = useState(5); // ×10⁶ m/s
  const [Bs, setBs] = useState<Record<Species, number>>({ electron: SPECIES.electron.B[2], proton: SPECIES.proton.B[2] });
  const [t, setT] = useState(0); // simulated seconds
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const S = SPECIES[sp];
  const q = flip === "yes" ? -S.q : S.q;
  const B = Bs[sp] * S.Bunit;
  const v = v6 * 1e6;
  const c = cyclotron(q, S.m, v, B);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setT((x) => x + dt * S.slow);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, S.slow]);

  const W = 400;
  const H = 380;
  const o: P2 = [W / 2, H / 2];
  const k = (H / 2 - 10) / S.view; // px per metre
  const centre: P2 = [o[0], o[1] - c.sense * c.r * k]; // + charge curves up (CCW), − charge down (CW)
  const th = -c.sense * (Math.PI / 2) + c.sense * c.omega * t;
  const pos: P2 = [centre[0] + c.r * k * Math.cos(th), centre[1] - c.r * k * Math.sin(th)];
  const vdir: P2 = [-c.sense * Math.sin(th), -c.sense * Math.cos(th)]; // screen coordinates
  const fdir: P2 = [(centre[0] - pos[0]) / (c.r * k), (centre[1] - pos[1]) / (c.r * k)];
  const laps = (c.omega * t) / (2 * Math.PI);
  const name = flip === "yes" ? S.anti : S.name;
  const scaleCm = S.view > 0.2 ? 10 : 2;

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className={svgClass} role="img" aria-label={`${name} circling ${c.sense > 0 ? "counterclockwise" : "clockwise"} with radius ${fmtSI(c.r, "m")} and period ${fmtSI(c.T, "s")}`}>
        <BGrid x0={0} y0={0} x1={W} y1={H} step={40} />
        <text x={8} y={16} fill={MUTED} fontSize={11}>
          B ⊗ into the page
        </text>
        <circle cx={centre[0]} cy={centre[1]} r={c.r * k} fill="none" stroke={q > 0 ? C_POS : C_NEG} strokeWidth={1.5} strokeDasharray="5 4" />
        <circle cx={centre[0]} cy={centre[1]} r={2.5} fill={MUTED} />
        <line x1={centre[0]} y1={centre[1]} x2={pos[0]} y2={pos[1]} stroke={MUTED} strokeWidth={1} />
        <circle cx={o[0]} cy={o[1]} r={3} fill="none" stroke="#F0F0F0" />
        <text x={o[0] + 6} y={o[1] + 14} fill={MUTED} fontSize={10}>
          start, v → +x
        </text>
        <Arrow from={pos} vec={[vdir[0] * 45, vdir[1] * 45]} color={C_V} label="v" />
        <Arrow from={pos} vec={[fdir[0] * 35, fdir[1] * 35]} color={C_F} label="F" />
        <circle cx={pos[0]} cy={pos[1]} r={9} fill={q > 0 ? C_POS : C_NEG} stroke="#111" />
        <text x={pos[0]} y={pos[1] + 1} fill="#111" fontSize={13} fontWeight={700} textAnchor="middle" dominantBaseline="middle">
          {q > 0 ? "+" : "−"}
        </text>
        <line x1={W - 20 - scaleCm * 0.01 * k} y1={H - 14} x2={W - 20} y2={H - 14} stroke="#F0F0F0" strokeWidth={2} />
        <text x={W - 20 - (scaleCm * 0.01 * k) / 2} y={H - 20} fill="#F0F0F0" fontSize={10} textAnchor="middle">
          {scaleCm} cm
        </text>
        <text x={8} y={H - 10} fill={MUTED} fontSize={10}>
          slow motion: 1 s on screen = {fmtSI(S.slow, "s")}
        </text>
      </svg>
      <p className="font-mono text-xs text-ink">
        {name}: q = {q > 0 ? "+" : "−"}e, m = {S.m.toExponential(3)} kg · r = mv/(|q|B) = {fmtSI(c.r, "m")} · T = 2πm/(|q|B) = {fmtSI(c.T, "s")} · f ={" "}
        {fmtSI(1 / c.T, "Hz")} · laps {laps.toFixed(2)} · t = {fmtSI(t, "s")}
      </p>
      <div className="mt-2 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btnClass} onClick={() => setPlaying((x) => !x)} aria-pressed={playing}>
            {playing ? "Pause" : "Play"}
          </button>
          <button type="button" className={btnClass} onClick={() => setT(0)}>
            Reset
          </button>
        </div>
        <Segmented
          label="Particle"
          value={sp}
          onChange={(s) => {
            setSp(s);
            setT(0);
          }}
          options={[
            { value: "electron", label: "Electron" },
            { value: "proton", label: "Proton" },
          ]}
        />
        <Segmented
          label="Sign of q"
          value={flip}
          onChange={setFlip}
          options={[
            { value: "no", label: sp === "electron" ? "−e (electron)" : "+e (proton)" },
            { value: "yes", label: sp === "electron" ? "+e (positron)" : "−e (antiproton)" },
          ]}
        />
        <Slider label="Speed v" value={v6} min={1} max={10} step={0.1} onChange={setV6} format={(x) => `${x.toFixed(1)}×10⁶ m/s`} />
        <Slider
          label="Field B"
          value={Bs[sp]}
          min={S.B[0]}
          max={S.B[1]}
          step={S.B[1] > 3 ? 0.1 : 0.05}
          onChange={(x) => setBs((o) => ({ ...o, [sp]: x }))}
          format={(x) => `${x.toFixed(2)} ${S.BunitName}`}
        />
      </div>
      <p className="mt-2 text-sm">
        <Tex tex="|q|vB = \frac{mv^2}{r}\ \Rightarrow\ r = \frac{mv}{|q|B},\qquad T = \frac{2\pi r}{v} = \frac{2\pi m}{|q|B}" />
      </p>
    </>
  );
}

/* ---------------------------------------------------------------- selector */

const PLATE_L = 0.1; // m
const DRIFT = 0.05; // m
const HALF_GAP = 0.015; // m

function selectorPath(q: number, m: number, v: number, E: number, B: number): { pts: Particle[]; fate: "slit" | "plate" | "miss" } {
  const fields = (x: number): FieldsAt => (x >= 0 && x <= PLATE_L ? { Ex: 0, Ey: -E, Bz: -B } : { Ex: 0, Ey: 0, Bz: 0 });
  const N = 600;
  const dt = (PLATE_L + DRIFT) / v / N;
  const pts = pushParticle({ x: 0, y: 0, vx: v, vy: 0 }, q / m, (x) => fields(x), dt, 4 * N, (p) => p.x >= PLATE_L + DRIFT || (p.x <= PLATE_L && Math.abs(p.y) >= HALF_GAP) || p.x < -0.01);
  const end = pts[pts.length - 1]!;
  if (end.x <= PLATE_L && Math.abs(end.y) >= HALF_GAP) return { pts, fate: "plate" };
  return { pts, fate: Math.abs(end.y) < 0.002 ? "slit" : "miss" };
}

function Selector() {
  const [Ek, setEk] = useState(100); // kV/m
  const [B, setB] = useState(0.1); // T
  const [v6, setV6] = useState(1.2); // ×10⁶ m/s
  const [sign, setSign] = useState<"+" | "-">("+");
  const E = Ek * 1e3;
  const v0 = selectorSpeed(E, B);
  const q = sign === "+" ? E_CHARGE : -E_CHARGE;
  const v = v6 * 1e6;

  const paths = useMemo(
    () => ({
      user: selectorPath(q, M_PROTON, v, E, B),
      slow: selectorPath(q, M_PROTON, 0.85 * v0, E, B),
      fast: selectorPath(q, M_PROTON, 1.15 * v0, E, B),
      match: selectorPath(q, M_PROTON, v0, E, B),
    }),
    [q, v, E, B, v0],
  );

  const W = 400;
  const H = 240;
  const x0 = 30;
  const kx = (W - 50) / (PLATE_L + DRIFT);
  const ky = 80 / HALF_GAP;
  const cy = H / 2;
  const X = (x: number) => x0 + x * kx;
  const Y = (y: number) => cy - y * ky;
  const pathD = (pts: Particle[]) => pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1).map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)},${Y(Math.max(-0.03, Math.min(0.03, p.y))).toFixed(1)}`).join("");
  const fateText = { slit: "goes straight through the slit", plate: "hits a plate", miss: "misses the slit" }[paths.user.fate];
  const FE = Math.abs(q) * E;
  const FB = Math.abs(q) * v * B;

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className={svgClass} role="img" aria-label={`Velocity selector: the particle at ${v6.toFixed(2)}×10⁶ m/s ${fateText}; the selected speed is E/B = ${`${(v0 / 1e6).toFixed(2)}×10⁶ m/s`}`}>
        <BGrid x0={X(0)} y0={Y(HALF_GAP)} x1={X(PLATE_L)} y1={Y(-HALF_GAP)} step={32} />
        <rect x={X(0)} y={Y(HALF_GAP) - 8} width={PLATE_L * kx} height={8} fill={C_POS} opacity={0.7} />
        <rect x={X(0)} y={Y(-HALF_GAP)} width={PLATE_L * kx} height={8} fill={C_NEG} opacity={0.7} />
        <text x={X(0) + 4} y={Y(HALF_GAP) - 12} fill={C_POS} fontSize={11}>
          + plate (E points down ↓, B ⊗ into page)
        </text>
        <text x={X(0) + 4} y={Y(-HALF_GAP) + 22} fill={C_NEG} fontSize={11}>
          − plate
        </text>
        {/* slit */}
        <line x1={X(PLATE_L + DRIFT)} y1={Y(0.03)} x2={X(PLATE_L + DRIFT)} y2={Y(0.002)} stroke="#D0D0D0" strokeWidth={4} />
        <line x1={X(PLATE_L + DRIFT)} y1={Y(-0.002)} x2={X(PLATE_L + DRIFT)} y2={Y(-0.03)} stroke="#D0D0D0" strokeWidth={4} />
        <text x={X(PLATE_L + DRIFT) - 4} y={Y(0.03) + 4} fill={MUTED} fontSize={10} textAnchor="end">
          slit
        </text>
        <path d={pathD(paths.match.pts)} fill="none" stroke={MUTED} strokeWidth={1.2} strokeDasharray="2 3" />
        <path d={pathD(paths.fast.pts)} fill="none" stroke={C_FAST} strokeWidth={1.5} strokeDasharray="6 4" />
        <path d={pathD(paths.slow.pts)} fill="none" stroke={C_SLOW} strokeWidth={1.5} strokeDasharray="6 4" />
        <path d={pathD(paths.user.pts)} fill="none" stroke="#F0F0F0" strokeWidth={2.5} />
        <circle cx={X(0)} cy={Y(0)} r={6} fill={q > 0 ? C_POS : C_NEG} stroke="#111" />
        <text x={X(0)} y={Y(0) + 1} fill="#111" fontSize={10} fontWeight={700} textAnchor="middle" dominantBaseline="middle">
          {sign === "+" ? "+" : "−"}
        </text>
      </svg>
      <p className="text-xs text-muted">
        <span className="text-ink">━ your particle</span> · <span style={{ color: C_FAST }}>╌ faster (1.15 E/B)</span> ·{" "}
        <span style={{ color: C_SLOW }}>╌ slower (0.85 E/B)</span> · <span>┈ exactly E/B</span> · vertical scale exaggerated
      </p>
      <p className="font-mono text-xs text-ink">
        selected speed E/B = {`${(v0 / 1e6).toFixed(2)}×10⁶ m/s`} · your v = {`${(v / 1e6).toFixed(2)}×10⁶ m/s`} · qE = {fmtSI(FE, "N")} · qvB = {fmtSI(FB, "N")} · your particle {fateText}
      </p>
      <div className="mt-2 space-y-3">
        <Segmented
          label="Charge"
          value={sign}
          onChange={setSign}
          options={[
            { value: "+", label: "+e (proton)" },
            { value: "-", label: "−e (antiproton)" },
          ]}
        />
        <Slider label="Speed v" value={v6} min={0.2} max={4} step={0.01} onChange={setV6} format={(x) => `${x.toFixed(2)}×10⁶ m/s`} />
        <Slider label="Field E" value={Ek} min={20} max={300} step={5} onChange={setEk} format={(x) => `${x} kV/m`} />
        <Slider label="Field B" value={B} min={0.05} max={0.5} step={0.01} onChange={setB} format={(x) => `${x.toFixed(2)} T`} />
        <button type="button" className={btnClass} onClick={() => setV6(Math.round((v0 / 1e6) * 100) / 100)}>
          Set v = E/B
        </button>
      </div>
      <p className="mt-2 text-sm">
        <Tex tex="qE = qvB\ \Rightarrow\ v = \frac{E}{B}\quad(\text{independent of } q \text{ and } m)" />
      </p>
    </>
  );
}

/** A charge in a uniform magnetic field (cyclotron motion) and a crossed-field velocity selector. */
export default function ChargedParticle({ mode = "cyclotron" }: { mode?: Mode }) {
  const [m, setM] = useState<Mode>(mode);
  return (
    <WidgetFrame
      title="Charged particle in a magnetic field"
      controls={
        <Segmented
          label="Scenario"
          value={m}
          onChange={setM}
          options={[
            { value: "cyclotron", label: "Circular motion" },
            { value: "selector", label: "Velocity selector" },
          ]}
        />
      }
      caption={
        m === "cyclotron"
          ? "Change the speed while it plays: the circle grows or shrinks but each lap takes the same time, because T = 2πm/(|q|B) has no v in it. Flip the sign of q and the particle turns the other way."
          : "Only particles with v = E/B feel zero net force and fly straight through the slit. Faster ones are bent by the magnetic force, slower ones by the electric force. Flip the charge: the same speed still gets through."
      }
    >
      <div className="space-y-1">{m === "cyclotron" ? <Cyclotron /> : <Selector />}</div>
    </WidgetFrame>
  );
}
