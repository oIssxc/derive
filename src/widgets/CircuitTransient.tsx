import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Text } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  ONE_TAU_FRACTION,
  criticalResistance,
  niceStep,
  rcCharge,
  rcChargeCurrent,
  rcDischarge,
  rlCurrent,
  rlInductorVoltage,
  rlcNatural,
  si,
} from "./circuits";

type Mode = "rc-charge" | "rc-discharge" | "rl" | "lc" | "rlc";
type Qty = "v" | "i";

const C_ACC = "var(--accent)";
const C_ALT = "#FFB36B";
const C_DIM = "#9A9A9A";
const C_INK = "#F0F0F0";

/** Pick a display scale (factor, prefix) so that `max` reads between about 1 and 1000. */
function scaleFor(max: number): [number, string] {
  const a = Math.abs(max);
  if (a >= 1) return [1, ""];
  if (a >= 1e-3) return [1e3, "m"];
  if (a >= 1e-6) return [1e6, "µ"];
  return [1e9, "n"];
}

const texSI = (x: number, unit: string) => {
  const [num = "", u = ""] = si(x, unit).split(" ");
  return u.startsWith("µ") ? `${num}\\ \\mu\\text{${u.slice(1)}}` : `${num}\\ \\text{${u}}`;
};

const TITLES: Record<Mode, string> = {
  "rc-charge": "RC circuit: charging",
  "rc-discharge": "RC circuit: discharging",
  rl: "RL circuit: current rise",
  lc: "LC circuit: oscillation",
  rlc: "Series RLC: natural response",
};

/** Transients in RC, RL, LC and series RLC circuits after a switch closes at t = 0. */
export default function CircuitTransient({ mode: mode0 = "rc-charge" }: { mode?: Mode }) {
  const [mode, setMode] = useState<Mode>(mode0);
  const [V0, setV0] = useState(9);
  const [rcRk, setRcRk] = useState(2); // kΩ
  const [rcCu, setRcCu] = useState(100); // µF
  const [rlR, setRlR] = useState(100); // Ω
  const [rlLm, setRlLm] = useState(200); // mH
  const [lcLm, setLcLm] = useState(10); // mH
  const [lcCu, setLcCu] = useState(1); // µF
  const [rlcR, setRlcR] = useState(50); // Ω
  const [qty, setQty] = useState<Qty>(mode0 === "rl" ? "i" : "v");
  const [probe, setProbe] = useState(0.2); // fraction of the window

  const isRC = mode === "rc-charge" || mode === "rc-discharge";
  const R = isRC ? rcRk * 1e3 : mode === "rl" ? rlR : mode === "rlc" ? rlcR : 0;
  const C = isRC ? rcCu * 1e-6 : lcCu * 1e-6;
  const L = mode === "rl" ? rlLm * 1e-3 : lcLm * 1e-3;

  const model = useMemo(() => {
    if (isRC) {
      const tau = R * C;
      const charge = mode === "rc-charge";
      return {
        window: 5 * tau,
        tau,
        v: (t: number) => (charge ? rcCharge(V0, R, C, t) : rcDischarge(V0, R, C, t)),
        // Charging: current flows onto the capacitor; discharging: it flows off (negative).
        i: (t: number) => (charge ? 1 : -1) * rcChargeCurrent(V0, R, C, t),
        vLabel: "v_C",
        vMax: V0,
        iMax: V0 / R,
      };
    }
    if (mode === "rl") {
      const tau = L / R;
      return {
        window: 5 * tau,
        tau,
        v: (t: number) => rlInductorVoltage(V0, R, L, t),
        i: (t: number) => rlCurrent(V0, R, L, t),
        vLabel: "v_L",
        vMax: V0,
        iMax: V0 / R,
      };
    }
    const nat = rlcNatural(V0, mode === "lc" ? 0 : R, L, C);
    const period = (2 * Math.PI) / nat.omega0;
    let window: number;
    if (nat.damping === "undamped") window = 3 * period;
    else if (nat.damping === "underdamped") window = Math.max(2 * period, Math.min(6 * period, 6 / nat.alpha));
    else {
      const slow = nat.alpha - Math.sqrt(Math.max(0, nat.alpha * nat.alpha - nat.omega0 * nat.omega0));
      window = 6 / slow;
    }
    return { window, tau: 0, v: nat.v, i: nat.i, vLabel: "v_C", vMax: V0, iMax: V0 * Math.sqrt(C / L), nat };
  }, [isRC, mode, R, C, L, V0]);

  const nat = "nat" in model ? model.nat : undefined;
  const [tf, tp] = scaleFor(model.window);
  const tUnit = `${tp}s`;
  const X = model.window * tf;
  const [yf, yp] = qty === "v" ? [1, ""] : scaleFor(model.iMax);
  const yUnit = qty === "v" ? "V" : `${yp}A`;
  const yMax = (qty === "v" ? model.vMax : model.iMax) * yf;
  const signed = mode === "lc" || mode === "rlc" || (qty === "i" && mode === "rc-discharge");
  const y0 = signed ? -1.15 * yMax : -0.08 * yMax;
  const y1 = 1.15 * yMax;
  const f = (t: number) => (qty === "v" ? model.v(t / tf) : model.i(t / tf)) * yf;
  const tProbe = probe * model.window;

  // Where to mark tau and 63 %: RC charge (v), RL (i) rise to 63 %; RC discharge and the decaying quantities fall to 37 %.
  const rising = (mode === "rc-charge" && qty === "v") || (mode === "rl" && qty === "i");
  const tauMark = model.tau > 0 ? model.tau * tf : 0;
  const tauLevel = tauMark > 0 ? f(tauMark) : 0;
  const Rc = criticalResistance(L, C);

  const qtyName = qty === "v" ? (mode === "rl" ? "v_L" : "v_C") : "i";

  return (
    <WidgetFrame
      title={TITLES[mode]}
      controls={
        <>
          <Segmented
            label="Circuit"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setQty(m === "rl" ? "i" : "v");
            }}
            options={[
              { value: "rc-charge", label: "RC charge" },
              { value: "rc-discharge", label: "RC discharge" },
              { value: "rl", label: "RL" },
              { value: "lc", label: "LC" },
              { value: "rlc", label: "RLC" },
            ]}
          />
          <Segmented
            label="Plot"
            value={qty}
            onChange={setQty}
            options={[
              { value: "v", label: mode === "rl" ? "Inductor voltage v_L" : "Capacitor voltage v_C" },
              { value: "i", label: "Current i" },
            ]}
          />
          <Slider label="V₀" value={V0} min={1} max={12} step={0.5} onChange={setV0} format={(x) => `${x.toFixed(1)} V`} />
          {isRC && (
            <>
              <Slider label="R" value={rcRk} min={0.1} max={10} step={0.1} onChange={setRcRk} format={(x) => `${x.toFixed(1)} kΩ`} />
              <Slider label="C" value={rcCu} min={1} max={500} step={1} onChange={setRcCu} format={(x) => `${x} µF`} />
            </>
          )}
          {mode === "rl" && (
            <>
              <Slider label="R" value={rlR} min={1} max={1000} step={1} onChange={setRlR} format={(x) => `${x} Ω`} />
              <Slider label="L" value={rlLm} min={1} max={1000} step={1} onChange={setRlLm} format={(x) => `${x} mH`} />
            </>
          )}
          {mode === "rlc" && <Slider label="R" value={rlcR} min={0} max={1000} step={1} onChange={setRlcR} format={(x) => `${x} Ω`} />}
          {(mode === "lc" || mode === "rlc") && (
            <>
              <Slider label="L" value={lcLm} min={1} max={100} step={1} onChange={setLcLm} format={(x) => `${x} mH`} />
              <Slider label="C" value={lcCu} min={0.1} max={10} step={0.1} onChange={setLcCu} format={(x) => `${x.toFixed(1)} µF`} />
            </>
          )}
          <Slider label="Probe time" value={probe} min={0} max={1} step={0.005} onChange={setProbe} format={(x) => si(x * model.window, "s")} />
        </>
      }
      caption={
        <div className="space-y-1">
          {mode === "rc-charge" && (
            <p>
              <Tex tex={`v_C = V_0\\left(1 - e^{-t/RC}\\right),\\quad i = \\tfrac{V_0}{R}e^{-t/RC},\\quad \\tau = RC = ${texSI(model.tau, "s")}`} />
            </p>
          )}
          {mode === "rc-discharge" && (
            <p>
              <Tex tex={`v_C = V_0 e^{-t/RC},\\quad i = -\\tfrac{V_0}{R}e^{-t/RC},\\quad \\tau = RC = ${texSI(model.tau, "s")}`} />
            </p>
          )}
          {mode === "rl" && (
            <p>
              <Tex tex={`i = \\tfrac{V_0}{R}\\left(1 - e^{-Rt/L}\\right),\\quad \\tau = L/R = ${texSI(model.tau, "s")},\\quad i_\\infty = ${texSI(V0 / R, "A")}`} />
            </p>
          )}
          {nat && (
            <p>
              <Tex
                tex={`\\omega_0 = \\tfrac{1}{\\sqrt{LC}} = ${texSI(nat.omega0, "rad/s")},\\quad f_0 = ${texSI(nat.omega0 / (2 * Math.PI), "Hz")},\\quad T = ${texSI((2 * Math.PI) / nat.omega0, "s")}`}
              />
            </p>
          )}
          {nat && mode === "rlc" && (
            <p>
              <Tex
                tex={`\\alpha = \\tfrac{R}{2L} = ${+nat.alpha.toPrecision(3)}\\ \\text{s}^{-1},\\quad 2\\sqrt{L/C} = ${texSI(Rc, "Ω")}\\ \\Rightarrow\\ \\textbf{${nat.damping === "critical" ? "critically damped" : nat.damping}}${nat.damping === "underdamped" ? `,\\ \\omega_d = ${texSI(nat.omegaD, "rad/s")}` : ""}`}
              />
            </p>
          )}
          <p>
            <Tex tex={`\\text{at } t = ${texSI(tProbe, "s")}:\\quad ${model.vLabel} = ${texSI(model.v(tProbe), "V")},\\quad i = ${texSI(model.i(tProbe), "A")}`} />
          </p>
          <p className="text-muted">
            {isRC || mode === "rl"
              ? "After one time constant τ the curve has covered 63% of the way to its final value (the dashed marks); after 5τ it is within 1%. Raise R or C (or L) and watch τ grow."
              : mode === "lc"
                ? "Energy sloshes between the capacitor and the inductor: v_C is largest when i is zero and vice versa. Bigger L or C means slower oscillation."
                : "Slide R past 2√(L/C): below it the voltage rings and dies out (underdamped), at it the return is fastest without overshoot (critical), above it the decay creeps (overdamped)."}
          </p>
        </div>
      }
    >
      <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Schematic mode={mode} />
        <div>
          <Mafs height={250} viewBox={{ x: [0, X], y: [y0, y1], padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false}>
            <Coordinates.Cartesian
              subdivisions={false}
              xAxis={{ lines: niceStep(X, 5), labels: (x) => (x === 0 ? "" : `${+x.toPrecision(3)}`) }}
              yAxis={{ lines: niceStep(y1 - y0, 4), labels: (y) => (y === 0 ? "" : `${+y.toPrecision(3)}`) }}
            />
            {nat && nat.damping === "underdamped" && qty === "v" && (
              <>
                <Plot.OfX y={(t) => V0 * Math.exp((-nat.alpha * t) / tf)} domain={[0, X]} color={C_DIM} style="dashed" weight={1.5} />
                <Plot.OfX y={(t) => -V0 * Math.exp((-nat.alpha * t) / tf)} domain={[0, X]} color={C_DIM} style="dashed" weight={1.5} />
              </>
            )}
            {tauMark > 0 && (
              <>
                <Line.Segment point1={[tauMark, y0]} point2={[tauMark, tauLevel]} color={C_ALT} style="dashed" />
                <Line.Segment point1={[0, tauLevel]} point2={[tauMark, tauLevel]} color={C_ALT} style="dashed" />
                <Point x={tauMark} y={tauLevel} color={C_ALT} />
                <Text x={tauMark} y={tauLevel} attach={rising ? "se" : "ne"} size={12} color={C_ALT}>
                  {`τ, ${rising ? Math.round(ONE_TAU_FRACTION * 100) : Math.round((1 - ONE_TAU_FRACTION) * 100)}%`}
                </Text>
              </>
            )}
            <Plot.OfX y={f} domain={[0, X]} color={C_ACC} weight={3} />
            <Line.Segment point1={[probe * X, y0]} point2={[probe * X, y1]} color={C_DIM} opacity={0.6} />
            <Point x={probe * X} y={f(probe * X)} color={C_INK} />
          </Mafs>
          <p className="mt-1 text-center text-xs text-muted">
            {qtyName} ({yUnit}) against t ({tUnit})
          </p>
        </div>
      </div>
    </WidgetFrame>
  );
}

// ---------------------------------------------------------------------------
// Schematic
// ---------------------------------------------------------------------------

const X1 = 30;
const X2 = 230;
const Y1 = 30;
const Y2 = 150;

/** Horizontal resistor zigzag centred at (cx, y). */
function resistorH(cx: number, y: number) {
  const w = 50;
  const pts: string[] = [`${cx - w / 2},${y}`];
  for (let k = 0; k < 6; k++) pts.push(`${cx - w / 2 + (w * (k + 0.5)) / 6},${y + (k % 2 === 0 ? -8 : 8)}`);
  pts.push(`${cx + w / 2},${y}`);
  return { gap: [cx - w / 2, cx + w / 2] as const, el: <polyline points={pts.join(" ")} fill="none" stroke={C_INK} strokeWidth={2} /> };
}

/** Vertical capacitor centred at (x, cy). */
function capacitorV(x: number, cy: number) {
  return {
    gap: [cy - 5, cy + 5] as const,
    el: (
      <g stroke={C_INK} strokeWidth={2.5}>
        <line x1={x - 16} y1={cy - 5} x2={x + 16} y2={cy - 5} />
        <line x1={x - 16} y1={cy + 5} x2={x + 16} y2={cy + 5} />
      </g>
    ),
  };
}

/** Horizontal capacitor centred at (cx, y). */
function capacitorH(cx: number, y: number) {
  return {
    gap: [cx - 5, cx + 5] as const,
    el: (
      <g stroke={C_INK} strokeWidth={2.5}>
        <line x1={cx - 5} y1={y - 16} x2={cx - 5} y2={y + 16} />
        <line x1={cx + 5} y1={y - 16} x2={cx + 5} y2={y + 16} />
      </g>
    ),
  };
}

/** Vertical inductor (four bumps) centred at (x, cy). */
function inductorV(x: number, cy: number) {
  const h = 48;
  let d = `M ${x} ${cy - h / 2}`;
  for (let k = 0; k < 4; k++) d += ` a 6 6 0 0 1 0 ${h / 4}`;
  return { gap: [cy - h / 2, cy + h / 2] as const, el: <path d={d} fill="none" stroke={C_INK} strokeWidth={2} /> };
}

/** Vertical battery centred at (x, cy), + terminal on top. */
function batteryV(x: number, cy: number) {
  return {
    gap: [cy - 5, cy + 5] as const,
    el: (
      <g stroke={C_INK}>
        <line x1={x - 16} y1={cy - 5} x2={x + 16} y2={cy - 5} strokeWidth={2} />
        <line x1={x - 8} y1={cy + 5} x2={x + 8} y2={cy + 5} strokeWidth={4} />
        <text x={x + 20} y={cy - 2} fontSize={11} fill={C_INK} stroke="none">
          +
        </text>
      </g>
    ),
  };
}

function Schematic({ mode }: { mode: Mode }) {
  const hasSource = mode === "rc-charge" || mode === "rl";
  const hasR = mode !== "lc";
  const right = mode === "rl" || mode === "rlc" ? inductorV(X2, (Y1 + Y2) / 2) : capacitorV(X2, (Y1 + Y2) / 2);
  const bottomC = mode === "rlc" ? capacitorH((X1 + X2) / 2, Y2) : null;
  const left = hasSource ? batteryV(X1, (Y1 + Y2) / 2) : null;
  const R = hasR ? resistorH(150, Y1) : null;
  // Switch on the top wire between x = 60 and 90, closing at t = 0.
  const sw = [60, 92] as const;
  const topSegs: [number, number][] = [
    [X1, sw[0]],
    [sw[1], R ? R.gap[0] : X2],
  ];
  if (R) topSegs.push([R.gap[1], X2]);
  const leftSegs: [number, number][] = left ? [[Y1, left.gap[0]], [left.gap[1], Y2]] : [[Y1, Y2]];
  const rightSegs: [number, number][] = [
    [Y1, right.gap[0]],
    [right.gap[1], Y2],
  ];
  const bottomSegs: [number, number][] = bottomC ? [[X1, bottomC.gap[0]], [bottomC.gap[1], X2]] : [[X1, X2]];
  const labelRight = mode === "rl" || mode === "rlc" ? "L" : "C";
  const desc =
    mode === "rc-charge"
      ? "battery, switch, resistor and capacitor in series"
      : mode === "rc-discharge"
        ? "charged capacitor discharging through a resistor"
        : mode === "rl"
          ? "battery, switch, resistor and inductor in series"
          : mode === "lc"
            ? "charged capacitor connected to an inductor"
            : "charged capacitor discharging through a resistor and an inductor";
  return (
    <svg viewBox="0 0 260 180" className="mx-auto w-full max-w-[300px]" role="img" aria-label={`Schematic: ${desc}; the switch closes at t = 0`}>
      <g stroke={C_ACC} strokeWidth={2}>
        {topSegs.map(([a, b]) => (
          <line key={`t${a}`} x1={a} y1={Y1} x2={b} y2={Y1} />
        ))}
        {leftSegs.map(([a, b]) => (
          <line key={`l${a}`} x1={X1} y1={a} x2={X1} y2={b} />
        ))}
        {rightSegs.map(([a, b]) => (
          <line key={`r${a}`} x1={X2} y1={a} x2={X2} y2={b} />
        ))}
        {bottomSegs.map(([a, b]) => (
          <line key={`b${a}`} x1={a} y1={Y2} x2={b} y2={Y2} />
        ))}
      </g>
      {/* switch: hinged at sw[0], drawn closing */}
      <circle cx={sw[0]} cy={Y1} r={2.5} fill={C_INK} />
      <circle cx={sw[1]} cy={Y1} r={2.5} fill={C_INK} />
      <line x1={sw[0]} y1={Y1} x2={sw[1] - 2} y2={Y1 - 12} stroke={C_INK} strokeWidth={2} />
      <text x={(sw[0] + sw[1]) / 2} y={Y1 - 16} fontSize={10} fill={C_DIM} textAnchor="middle">
        S, t = 0
      </text>
      {left?.el}
      {left && (
        <text x={X1 - 24} y={(Y1 + Y2) / 2 + 4} fontSize={12} fill={C_INK} textAnchor="middle">
          V₀
        </text>
      )}
      {R?.el}
      {R && (
        <text x={150} y={Y1 - 14} fontSize={12} fill={C_INK} textAnchor="middle">
          R
        </text>
      )}
      {right.el}
      <text x={X2 + 22} y={(Y1 + Y2) / 2 + 4} fontSize={12} fill={C_INK}>
        {labelRight}
      </text>
      {bottomC?.el}
      {bottomC && (
        <text x={(X1 + X2) / 2} y={Y2 + 28} fontSize={12} fill={C_INK} textAnchor="middle">
          C
        </text>
      )}
      {!hasSource && (
        <text x={(X1 + X2) / 2} y={(Y1 + Y2) / 2 + 4} fontSize={10} fill={C_DIM} textAnchor="middle">
          C starts charged to V₀
        </text>
      )}
    </svg>
  );
}
