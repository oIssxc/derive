import { useState } from "react";
import { Coordinates, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { quadraticInfo } from "./quadratic";

const fmt = (x: number) => (Math.abs(x) < 5e-3 ? "0" : x.toFixed(2));
const signed = (x: number) => (x < 0 ? `- ${fmt(-x)}` : `+ ${fmt(x)}`);

/** y = ax^2 + bx + c with sliders: vertex, discriminant and roots (real or complex) update live. */
export default function QuadraticExplorer({ a: a0 = 1, b: b0 = -2, c: c0 = -3 }: { a?: number; b?: number; c?: number }) {
  const [a, setA] = useState(a0);
  const [b, setB] = useState(b0);
  const [c, setC] = useState(c0);
  const aa = Math.abs(a) < 0.05 ? (a < 0 ? -0.05 : 0.05) : a;
  const q = quadraticInfo(aa, b, c);
  const [h, k] = q.vertex;
  const rootsTex =
    q.roots.length === 2
      ? `x = ${fmt(q.roots[0]!)},\\ ${fmt(q.roots[1]!)}`
      : q.roots.length === 1
        ? `x = ${fmt(q.roots[0]!)}\\ \\text{(double root)}`
        : `x = ${fmt(h)} \\pm ${fmt(q.complex[0]![1])}i\\ \\text{(no real roots)}`;
  const kind = q.disc > 0 ? "two real roots: the graph crosses the axis twice" : q.disc === 0 ? "one repeated root: the vertex touches the axis" : "no real roots: the graph misses the axis";

  return (
    <WidgetFrame
      title="Quadratic explorer"
      controls={
        <>
          <Slider label="a" value={a} min={-3} max={3} step={0.1} onChange={setA} format={(x) => x.toFixed(1)} />
          <Slider label="b" value={b} min={-6} max={6} step={0.1} onChange={setB} format={(x) => x.toFixed(1)} />
          <Slider label="c" value={c} min={-6} max={6} step={0.1} onChange={setC} format={(x) => x.toFixed(1)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`y = ${fmt(aa)}x^2 ${signed(b)}x ${signed(c)} = ${fmt(aa)}(x ${signed(-h)})^2 ${signed(k)}`} />
          </p>
          <p>
            <Tex tex={`\\Delta = b^2 - 4ac = ${fmt(q.disc)}\\quad\\Rightarrow\\quad ${rootsTex}`} />
          </p>
          <p className="text-muted">
            {kind}. The vertex (white) sits at <Tex tex={`x = -\\frac{b}{2a} = ${fmt(h)}`} />, halfway between the roots.
          </p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ x: [-6, 6], y: [-8, 8] }} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        <Plot.OfX y={(x) => aa * x * x + b * x + c} color="var(--accent)" weight={2.5} />
        {q.roots.map((r) => (
          <Point key={r} x={r} y={0} color="#5FF4D0" />
        ))}
        <Point x={h} y={k} color="#F0F0F0" />
      </Mafs>
    </WidgetFrame>
  );
}
