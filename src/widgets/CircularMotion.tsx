import { useEffect, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { G, bankedCurve, bankedForces, loop, uniformCircle } from "./mechanics";

type Mode = "uniform" | "banked" | "loop";
type P = [number, number];

const C_V = "#5FF4D0";
const C_A = "#F79BD3";
const C_W = "#F79BD3";
const C_N = "#5FF4D0";
const C_F = "#FFB36B";
const MUTED = "#9A9A9A";

function Arrow({ from, vec, color, label, dashed = false }: { from: P; vec: P; color: string; label?: string; dashed?: boolean }) {
  const len = Math.hypot(vec[0], vec[1]);
  if (len < 2) return null;
  const ux = vec[0] / len;
  const uy = vec[1] / len;
  const tip: P = [from[0] + vec[0], from[1] + vec[1]];
  const hl = Math.min(10, len * 0.5);
  const base: P = [tip[0] - ux * hl, tip[1] - uy * hl];
  const head = `${tip[0]},${tip[1]} ${base[0] - uy * 5},${base[1] + ux * 5} ${base[0] + uy * 5},${base[1] - ux * 5}`;
  return (
    <g>
      <line x1={from[0]} y1={from[1]} x2={base[0]} y2={base[1]} stroke={color} strokeWidth={3} strokeDasharray={dashed ? "6 4" : undefined} />
      <polygon points={head} fill={color} />
      {label && (
        <text x={tip[0] + ux * 13} y={tip[1] + uy * 13} fill={color} fontSize={14} fontWeight={600} textAnchor="middle" dominantBaseline="middle">
          {label}
        </text>
      )}
    </g>
  );
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

const svgClass = "mx-auto block h-auto w-full max-w-[560px]";
const btnClass = "cursor-pointer rounded-lg border border-line px-3 py-1 text-xs text-ink hover:border-[var(--accent)]";

/* ---------------------------------------------------------------- uniform */

function Uniform() {
  const [r, setR] = useState(2);
  const [v, setV] = useState(4);
  const [phi, setPhi] = useState(0.6);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const u = uniformCircle(r, v);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setPhi((p) => (p + u.omega * dt) % (2 * Math.PI));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, u.omega]);

  const c: P = [200, 165];
  const R = 26 * r; // 26 px per metre (r ≤ 5 m)
  const p: P = [c[0] + R * Math.cos(phi), c[1] - R * Math.sin(phi)];
  const vScale = 8; // px per m/s
  const aScale = Math.min(4, R / Math.max(u.ac, 1e-9)); // px per m/s², capped so the arrow stays inside the circle
  return (
    <>
      <svg viewBox="0 0 400 330" className={svgClass} role="img" aria-label={`Object moving on a circle of radius ${r} m at ${v} m/s`}>
        <circle cx={c[0]} cy={c[1]} r={R} fill="none" stroke={MUTED} strokeWidth={1.5} strokeDasharray="5 4" />
        <circle cx={c[0]} cy={c[1]} r={3} fill={MUTED} />
        <line x1={c[0]} y1={c[1]} x2={p[0]} y2={p[1]} stroke={MUTED} strokeWidth={1} />
        <text x={(c[0] + p[0]) / 2 + 6} y={(c[1] + p[1]) / 2} fill={MUTED} fontSize={12}>
          r
        </text>
        <Arrow from={p} vec={[-Math.sin(phi) * v * vScale, -Math.cos(phi) * v * vScale]} color={C_V} label="v" />
        <Arrow from={p} vec={[(c[0] - p[0]) * (u.ac * aScale) / R, (c[1] - p[1]) * (u.ac * aScale) / R]} color={C_A} label="a_c" dashed />
        <circle cx={p[0]} cy={p[1]} r={8} fill="#F0F0F0" />
      </svg>
      <p className="font-mono text-xs text-ink">
        a_c = v²/r = {u.ac.toFixed(2)} m/s² · period T = 2πr/v = {u.period.toFixed(2)} s · ω = v/r = {u.omega.toFixed(2)} rad/s
      </p>
      <div className="mt-2 space-y-3">
        <div className="flex items-center gap-3">
          <button type="button" className={btnClass} onClick={() => setPlaying((q) => !q)} aria-pressed={playing}>
            {playing ? "Pause" : "Play"}
          </button>
        </div>
        <Slider label="Radius r" value={r} min={0.5} max={5} step={0.1} onChange={setR} format={(x) => `${x.toFixed(1)} m`} />
        <Slider label="Speed v" value={v} min={0.5} max={10} step={0.1} onChange={setV} format={(x) => `${x.toFixed(1)} m/s`} />
      </div>
      <p className="mt-2 text-sm text-muted">
        The velocity (solid) is tangent to the circle; the acceleration (dashed) points at the centre. Double v and a_c quadruples;
        double r and it halves. The speed never changes, only the direction does.
      </p>
    </>
  );
}

/* ---------------------------------------------------------------- banked */

const CAR_M = 1200;
const V_BAR = 60;

function Banked() {
  const [bank, setBank] = useState(20);
  const [r, setR] = useState(60);
  const [mu, setMu] = useState(0.3);
  const [v, setV] = useState(15);
  const b = bankedCurve(r, bank, mu);
  const F = bankedForces(r, bank, v, CAR_M, mu);
  const W = CAR_M * G;
  const th = (bank * Math.PI) / 180;

  const o: P = [70, 220];
  const L = 250;
  const u: P = [Math.cos(th), -Math.sin(th)]; // up the bank (outward)
  const n: P = [-Math.sin(th), -Math.cos(th)]; // out of the road
  const half = 16;
  const c: P = [o[0] + 0.5 * L * u[0] + half * n[0], o[1] + 0.5 * L * u[1] + half * n[1]];
  const s = 90 / Math.max(W, F.N, Math.abs(F.f));
  const X = (sp: number) => 30 + (Math.min(sp, V_BAR) / V_BAR) * 340;
  const vMaxTxt = Number.isFinite(b.vMax) ? `${b.vMax.toFixed(1)} m/s` : "∞ (friction alone holds it)";
  const status = F.holds
    ? `holds the curve (needs ${Math.abs(F.f).toFixed(0)} N of friction ${F.f > 0 ? "down" : "up"} the bank, of ${(mu * F.N).toFixed(0)} N available)`
    : v > b.design
      ? "is too fast: it slides up and out of the curve"
      : "is too slow: it slides down the bank";

  return (
    <>
      <svg viewBox="0 0 400 375" className={svgClass} role="img" aria-label={`Car on a curve banked at ${bank} degrees; it ${status}`}>
        <text x={20} y={22} fill={MUTED} fontSize={12}>
          ← centre of the curve
        </text>
        <polygon points={`${o[0]},${o[1]} ${o[0] + L * u[0]},${o[1]} ${o[0] + L * u[0]},${o[1] + L * u[1]}`} fill="color-mix(in oklab, var(--accent) 10%, transparent)" stroke={MUTED} strokeWidth={1.5} />
        <text x={o[0] + 50} y={o[1] - 8} fill="#D0D0D0" fontSize={13}>
          θ
        </text>
        <g transform={`translate(${c[0]} ${c[1]}) rotate(${-bank})`}>
          <rect x={-28} y={-half} width={56} height={2 * half} rx={6} fill="#3a3a3a" stroke="#D0D0D0" strokeWidth={1.5} />
        </g>
        <Arrow from={c} vec={[0, W * s]} color={C_W} label="mg" />
        <Arrow from={c} vec={[n[0] * F.N * s, n[1] * F.N * s]} color={C_N} label="N" />
        <Arrow from={c} vec={[-u[0] * F.f * s, -u[1] * F.f * s]} color={C_F} label="f" dashed />
        {/* speed bar */}
        <line x1={X(0)} y1={335} x2={X(V_BAR)} y2={335} stroke={MUTED} strokeWidth={6} strokeLinecap="round" />
        <line x1={X(b.vMin)} y1={335} x2={X(Number.isFinite(b.vMax) ? b.vMax : V_BAR)} y2={335} stroke={C_N} strokeWidth={6} />
        <line x1={X(b.design)} y1={325} x2={X(b.design)} y2={345} stroke="#F0F0F0" strokeWidth={2} />
        <text x={X(b.design)} y={321} fill="#F0F0F0" fontSize={11} textAnchor="middle">
          design
        </text>
        <polygon points={`${X(v)},${345} ${X(v) - 6},${357} ${X(v) + 6},${357}`} fill={F.holds ? C_N : C_F} />
        <text x={X(v)} y={371} fill="#F0F0F0" fontSize={11} textAnchor="middle">
          v
        </text>
        <text x={X(0)} y={321} fill={MUTED} fontSize={10} textAnchor="middle">
          0
        </text>
        <text x={X(V_BAR)} y={321} fill={MUTED} fontSize={10} textAnchor="middle">
          {V_BAR} m/s
        </text>
      </svg>
      <p className="font-mono text-xs text-ink">
        v_min = {b.vMin.toFixed(1)} m/s · v_max = {vMaxTxt} · design speed (no friction) = {b.design.toFixed(1)} m/s
      </p>
      <p className="text-sm font-semibold text-ink">
        At {v.toFixed(1)} m/s the {CAR_M} kg car {status}.
      </p>
      <p>
        <Tex tex="v_{\text{design}} = \sqrt{r g \tan\theta},\quad v_{\max/\min} = \sqrt{\dfrac{r g(\sin\theta \pm \mu_s\cos\theta)}{\cos\theta \mp \mu_s\sin\theta}}" />
      </p>
      <div className="mt-2 space-y-3">
        <Slider label="Bank angle θ" value={bank} min={0} max={60} step={0.5} onChange={setBank} format={(x) => `${x.toFixed(1)}°`} />
        <Slider label="Radius r" value={r} min={10} max={200} step={1} onChange={setR} format={(x) => `${x.toFixed(0)} m`} />
        <Slider label="μs" value={mu} min={0} max={1} step={0.01} onChange={setMu} format={(x) => x.toFixed(2)} />
        <Slider label="Car speed v" value={v} min={0} max={V_BAR} step={0.5} onChange={setV} format={(x) => `${x.toFixed(1)} m/s`} />
      </div>
      <p className="mt-2 text-sm text-muted">
        The highlighted band on the speed bar is v_min..v_max. Set μs = 0: the band shrinks to the design speed, where the bank
        alone supplies the centripetal force. Above it friction points down the bank, below it up the bank.
      </p>
    </>
  );
}

/* ---------------------------------------------------------------- loop */

function Loop() {
  const [r, setR] = useState(8);
  const [vTop, setVTop] = useState(10);
  const [m, setM] = useState(60);
  const res = loop(r, vTop, m);
  const W = m * G;
  const c: P = [200, 160];
  const R = 110;
  const topP: P = [c[0], c[1] - R + 14];
  const botP: P = [c[0], c[1] + R - 14];
  const s = 80 / Math.max(res.Nbottom, W);
  const contact = res.Ntop >= 0;
  const V_MAX = 25;
  const X = (sp: number) => 30 + (Math.min(sp, V_MAX) / V_MAX) * 340;
  return (
    <>
      <svg viewBox="0 0 400 330" className={svgClass} role="img" aria-label={`Vertical loop of radius ${r} m; speed at the top ${vTop} m/s`}>
        <circle cx={c[0]} cy={c[1]} r={R} fill="none" stroke={MUTED} strokeWidth={3} />
        <circle cx={topP[0]} cy={topP[1]} r={10} fill={contact ? "#F0F0F0" : "none"} stroke="#F0F0F0" strokeWidth={2} strokeDasharray={contact ? undefined : "3 3"} />
        <circle cx={botP[0]} cy={botP[1]} r={10} fill="#F0F0F0" />
        <Arrow from={[topP[0] - 22, topP[1]]} vec={[0, W * s]} color={C_W} label="mg" />
        {contact && <Arrow from={[topP[0] + 22, topP[1]]} vec={[0, res.Ntop * s]} color={C_N} label="N" />}
        <Arrow from={[botP[0] - 22, botP[1]]} vec={[0, W * s]} color={C_W} label="mg" />
        <Arrow from={[botP[0] + 22, botP[1]]} vec={[0, -res.Nbottom * s]} color={C_N} label="N" />
        <text x={topP[0] + 40} y={topP[1] - 22} fill="#F0F0F0" fontSize={12}>
          top: {vTop.toFixed(1)} m/s
        </text>
        <text x={botP[0] + 40} y={botP[1] + 26} fill="#F0F0F0" fontSize={12}>
          bottom: {res.vBottom.toFixed(1)} m/s
        </text>
        {!contact && (
          <text x={c[0]} y={c[1]} fill={C_F} fontSize={13} textAnchor="middle">
            too slow: leaves the track
          </text>
        )}
        {/* speed-at-top bar with the √(gr) marker */}
        <line x1={X(0)} y1={300} x2={X(V_MAX)} y2={300} stroke={MUTED} strokeWidth={6} strokeLinecap="round" />
        <line x1={X(res.vMinTop)} y1={300} x2={X(V_MAX)} y2={300} stroke={C_N} strokeWidth={6} />
        <line x1={X(res.vMinTop)} y1={288} x2={X(res.vMinTop)} y2={312} stroke="#F0F0F0" strokeWidth={2} />
        <text x={X(res.vMinTop)} y={284} fill="#F0F0F0" fontSize={11} textAnchor="middle">
          √(gr)
        </text>
        <polygon points={`${X(vTop)},${306} ${X(vTop) - 6},${318} ${X(vTop) + 6},${318}`} fill={contact ? C_N : C_F} />
      </svg>
      <p className="font-mono text-xs text-ink">
        N_top = m(v_t²/r − g) = {res.Ntop.toFixed(0)} N{contact ? "" : " (negative: no contact)"} · N_bottom = m(v_b²/r + g) ={" "}
        {res.Nbottom.toFixed(0)} N · minimum top speed √(gr) = {res.vMinTop.toFixed(2)} m/s
      </p>
      <p>
        <Tex tex="v_b^2 = v_t^2 + 4gr,\qquad N_{\text{bottom}} - N_{\text{top}} = 6mg" />
      </p>
      <div className="mt-2 space-y-3">
        <Slider label="Loop radius r" value={r} min={2} max={20} step={0.5} onChange={setR} format={(x) => `${x.toFixed(1)} m`} />
        <Slider label="Speed at top" value={vTop} min={0} max={V_MAX} step={0.1} onChange={setVTop} format={(x) => `${x.toFixed(1)} m/s`} />
        <Slider label="Mass m" value={m} min={20} max={120} step={1} onChange={setM} format={(x) => `${x.toFixed(0)} kg`} />
      </div>
      <p className="mt-2 text-sm text-muted">
        Lower the top speed toward the √(gr) marker: the normal force at the top shrinks to zero and gravity alone provides the
        centripetal force. Below it the rider leaves the track. The bottom always pushes 6mg harder than the top.
      </p>
    </>
  );
}

/** Uniform circular motion, a banked curve, and a vertical loop. */
export default function CircularMotion({ mode = "uniform" }: { mode?: Mode }) {
  const [m, setM] = useState<Mode>(mode);
  return (
    <WidgetFrame
      title="Circular motion"
      controls={
        <Segmented
          label="Scenario"
          value={m}
          onChange={setM}
          options={[
            { value: "uniform", label: "Uniform" },
            { value: "banked", label: "Banked curve" },
            { value: "loop", label: "Vertical loop" },
          ]}
        />
      }
      caption="Pick a scenario. In every case the net force points toward the centre and has size mv²/r; what changes is which forces supply it."
    >
      <div className="space-y-1">
        {m === "uniform" && <Uniform />}
        {m === "banked" && <Banked />}
        {m === "loop" && <Loop />}
      </div>
    </WidgetFrame>
  );
}
