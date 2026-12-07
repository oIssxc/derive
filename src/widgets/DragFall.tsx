import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point, Text } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { G, linearDrag, quadraticDrag } from "./mechanics";

type Mode = "linear" | "quadratic";

const C_FREE = "#9A9A9A";
const C_LIN = "#5FF4D0";
const C_QUAD = "#FFB36B";

/** Speed of a falling body: no drag vs linear drag vs quadratic drag, with terminal speeds and time constants. */
export default function DragFall({ mode = "linear" }: { mode?: Mode }) {
  const [focus, setFocus] = useState<Mode>(mode);
  const [m, setM] = useState(2);
  const [b, setB] = useState(0.8);
  const [c, setC] = useState(0.05);
  const lin = useMemo(() => linearDrag(m, b), [m, b]);
  const quad = useMemo(() => quadraticDrag(m, c), [m, c]);
  const sel = focus === "linear" ? lin : quad;
  const other = focus === "linear" ? quad : lin;
  const selColor = focus === "linear" ? C_LIN : C_QUAD;

  const tMax = Math.min(60, Math.max(4, 4 * sel.tau));
  const vTop = Math.max(sel.vT, Math.min(other.vT, 2 * sel.vT)) * 1.2;
  const [t, setT] = useState(1);
  const tc = Math.min(t, tMax);
  const vSel = sel.v(tc);

  return (
    <WidgetFrame
      title="Falling with air drag"
      controls={
        <>
          <Segmented
            label="Focus on"
            value={focus}
            onChange={setFocus}
            options={[
              { value: "linear", label: "Linear drag bv" },
              { value: "quadratic", label: "Quadratic drag cv²" },
            ]}
          />
          <Slider label="Mass m" value={m} min={0.1} max={10} step={0.1} onChange={setM} format={(x) => `${x.toFixed(1)} kg`} />
          <Slider label="Linear b" value={b} min={0.05} max={5} step={0.05} onChange={setB} format={(x) => `${x.toFixed(2)} kg/s`} />
          <Slider label="Quadratic c" value={c} min={0.005} max={1} step={0.005} onChange={setC} format={(x) => `${x.toFixed(3)} kg/m`} />
          <Slider label="Time t" value={tc} min={0} max={tMax} step={tMax / 400} onChange={setT} format={(x) => `${x.toFixed(2)} s`} />
        </>
      }
      caption={
        <div className="space-y-1">
          <p className="font-mono text-xs text-ink" style={{ color: C_LIN }}>
            Linear (solid): v_T = mg/b = {lin.vT.toFixed(2)} m/s · τ = m/b = {lin.tau.toFixed(2)} s · v({tc.toFixed(2)} s) ={" "}
            {lin.v(tc).toFixed(2)} m/s
          </p>
          <p className="font-mono text-xs text-ink" style={{ color: C_QUAD }}>
            Quadratic (dashed): v_T = √(mg/c) = {quad.vT.toFixed(2)} m/s · τ = v_T/g = {quad.tau.toFixed(2)} s · v({tc.toFixed(2)} s) ={" "}
            {quad.v(tc).toFixed(2)} m/s
          </p>
          <p className="font-mono text-xs text-ink">
            No drag (thin grey dashed): v = g t = {(G * tc).toFixed(2)} m/s · selected curve reaches {((100 * vSel) / sel.vT).toFixed(1)}% of v_T
          </p>
          <p>
            <Tex
              tex={
                focus === "linear"
                  ? "m\\dot v = mg - bv \\;\\Rightarrow\\; v = v_T\\bigl(1 - e^{-t/\\tau}\\bigr),\\quad v(\\tau) = (1 - e^{-1})v_T \\approx 0.632\\,v_T"
                  : "m\\dot v = mg - cv^2 \\;\\Rightarrow\\; v = v_T\\tanh\\!\\left(\\frac{g t}{v_T}\\right),\\quad v(\\tau) = \\tanh(1)\\,v_T \\approx 0.762\\,v_T"
              }
            />
          </p>
          <p>
            All three start with slope g. Drag grows with speed until it balances the weight, so each drag curve levels off at its
            terminal speed (horizontal line). Double the mass: linear v_T doubles, but quadratic v_T only grows by √2.
          </p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ x: [0, tMax], y: [0, vTop], padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false}>
        <Coordinates.Cartesian
          subdivisions={false}
          xAxis={{ lines: niceStep(tMax), labels: (n) => (n === 0 ? "" : `${n}`) }}
          yAxis={{ lines: niceStep(vTop), labels: (n) => (n === 0 ? "" : `${n}`) }}
        />
        <Plot.OfX y={(s) => G * s} color={C_FREE} weight={1.2} style="dashed" />
        <Plot.OfX y={lin.v} color={C_LIN} weight={focus === "linear" ? 3 : 1.5} opacity={focus === "linear" ? 1 : 0.55} />
        <Plot.OfX y={quad.v} color={C_QUAD} weight={focus === "quadratic" ? 3 : 1.5} opacity={focus === "quadratic" ? 1 : 0.55} style="dashed" />
        <Line.Segment point1={[0, sel.vT]} point2={[tMax, sel.vT]} color={selColor} style="dashed" weight={1.5} />
        <Text x={tMax} y={sel.vT} attach="nw" size={12} color={selColor}>
          {`v_T = ${sel.vT.toFixed(1)} m/s`}
        </Text>
        {sel.tau < tMax && (
          <>
            <Line.Segment point1={[sel.tau, 0]} point2={[sel.tau, sel.v(sel.tau)]} color={selColor} style="dashed" weight={1} />
            <Point x={sel.tau} y={sel.v(sel.tau)} color={selColor} />
            <Text x={sel.tau} y={0} attach="ne" size={12} color={selColor}>
              τ
            </Text>
          </>
        )}
        <Line.Segment point1={[tc, 0]} point2={[tc, vTop]} color="#D0D0D0" weight={1} opacity={0.5} />
        <Point x={tc} y={vSel} color="#F0F0F0" />
      </Mafs>
    </WidgetFrame>
  );
}

function niceStep(span: number): number {
  const raw = span / 6;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
}
