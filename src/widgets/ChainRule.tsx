import { useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

/**
 * The chain rule as two stretch factors. A small interval around x is carried by the inner
 * function g onto an interval around u = g(x), stretched by g′(x); the outer function f then
 * stretches it again by f′(u). The total stretch is the product.
 */
type Preset = {
  key: string;
  label: string;
  tex: string;
  gtex: string;
  ftex: string;
  g: (x: number) => number;
  dg: (x: number) => number;
  f: (u: number) => number;
  df: (u: number) => number;
  x: [number, number];
};

const PRESETS: Preset[] = [
  {
    key: "sinsq",
    label: "sin(x²)",
    tex: "\\sin(x^2)",
    gtex: "u = x^2",
    ftex: "y = \\sin u",
    g: (x) => x * x,
    dg: (x) => 2 * x,
    f: Math.sin,
    df: Math.cos,
    x: [-2, 2],
  },
  {
    key: "cube",
    label: "(2x + 1)³",
    tex: "(2x + 1)^3",
    gtex: "u = 2x + 1",
    ftex: "y = u^3",
    g: (x) => 2 * x + 1,
    dg: () => 2,
    f: (u) => u ** 3,
    df: (u) => 3 * u * u,
    x: [-1.5, 1],
  },
  {
    key: "gauss",
    label: "e^(−x²)",
    tex: "e^{-x^2}",
    gtex: "u = -x^2",
    ftex: "y = e^u",
    g: (x) => -x * x,
    dg: (x) => -2 * x,
    f: Math.exp,
    df: Math.exp,
    x: [-2, 2],
  },
  {
    key: "sqrt",
    label: "√(x² + 1)",
    tex: "\\sqrt{x^2 + 1}",
    gtex: "u = x^2 + 1",
    ftex: "y = \\sqrt u",
    g: (x) => x * x + 1,
    dg: (x) => 2 * x,
    f: Math.sqrt,
    df: (u) => 0.5 / Math.sqrt(u),
    x: [-2, 2],
  },
];

const W = 520;
const PAD = 30;

function Axis({
  y,
  lo,
  hi,
  name,
}: {
  y: number;
  lo: number;
  hi: number;
  name: string;
}) {
  return (
    <g>
      <line
        x1={PAD}
        x2={W - PAD}
        y1={y}
        y2={y}
        stroke="currentColor"
        strokeOpacity={0.35}
      />
      <text
        x={8}
        y={y + 4}
        fontSize={13}
        fill="currentColor"
        fontStyle="italic"
      >
        {name}
      </text>
      <text
        x={PAD}
        y={y + 18}
        fontSize={10}
        fill="currentColor"
        fillOpacity={0.6}
      >
        {lo.toFixed(1)}
      </text>
      <text
        x={W - PAD}
        y={y + 18}
        fontSize={10}
        fill="currentColor"
        fillOpacity={0.6}
        textAnchor="end"
      >
        {hi.toFixed(1)}
      </text>
    </g>
  );
}

export default function ChainRule({
  preset: preset0 = "sinsq",
}: {
  preset?: string;
}) {
  const [key, setKey] = useState(
    PRESETS.some((p) => p.key === preset0) ? preset0 : "sinsq",
  );
  const P = PRESETS.find((p) => p.key === key)!;
  const [t, setT] = useState(0.7);
  const [dx, setDx] = useState(0.15);
  const x0 = P.x[0] + t * (P.x[1] - P.x[0]);
  const u0 = P.g(x0);
  const y0 = P.f(u0);
  const gp = P.dg(x0);
  const fp = P.df(u0);

  // Ranges for the three lines, from sampling the presets over their x-range.
  const xs = Array.from(
    { length: 201 },
    (_, i) => P.x[0] + (i / 200) * (P.x[1] - P.x[0]),
  );
  const us = xs.map(P.g);
  const ys = us.map(P.f);
  const range = (a: number[]): [number, number] => {
    const lo = Math.min(...a);
    const hi = Math.max(...a);
    const pad = 0.08 * (hi - lo || 1);
    return [lo - pad, hi + pad];
  };
  const sx = (v: number, r: readonly [number, number]) =>
    PAD + ((v - r[0]) / (r[1] - r[0])) * (W - 2 * PAD);

  const x1 = x0 + dx;
  const u1 = P.g(x1);
  const y1 = P.f(u1);
  type Row = {
    y: number;
    r: readonly [number, number];
    a: number;
    b: number;
    name: string;
    color: string;
  };
  const rows: Row[] = [
    { y: 40, r: P.x, a: x0, b: x1, name: "x", color: "#5FF4D0" },
    { y: 120, r: range(us), a: u0, b: u1, name: "u", color: "#FFD38C" },
    { y: 200, r: range(ys), a: y0, b: y1, name: "y", color: "#F79BD3" },
  ];
  const links = rows
    .slice(0, 2)
    .map((top, i) => ({ top, bot: rows[i + 1] ?? top }));

  return (
    <WidgetFrame
      title="Chain rule: stretch factors multiply"
      controls={
        <>
          <Segmented
            label="y"
            value={key}
            onChange={setKey}
            options={PRESETS.map((p) => ({ value: p.key, label: p.label }))}
          />
          <Slider
            label="x"
            value={t}
            min={0}
            max={1}
            step={0.002}
            onChange={setT}
            format={() => x0.toFixed(2)}
          />
          <Slider
            label="Δx"
            value={dx}
            min={0.01}
            max={0.4}
            step={0.01}
            onChange={setDx}
            format={(v) => v.toFixed(2)}
          />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`y = ${P.tex}:\\quad ${P.gtex},\\ ${P.ftex}`} />
          </p>
          <p>
            <Tex
              tex={`\\frac{\\Delta u}{\\Delta x} = ${((u1 - u0) / dx).toFixed(3)}\\approx g'(x) = ${gp.toFixed(3)},\\qquad \\frac{\\Delta y}{\\Delta u} = ${
                Math.abs(u1 - u0) > 1e-9
                  ? ((y1 - y0) / (u1 - u0)).toFixed(3)
                  : "\\text{—}"
              }\\approx f'(u) = ${fp.toFixed(3)}`}
            />
          </p>
          <p>
            <Tex
              tex={`\\frac{dy}{dx} = f'(g(x))\\,g'(x) = ${fp.toFixed(3)}\\times${gp.toFixed(3)} = ${(fp * gp).toFixed(3)}\\quad\\left(\\tfrac{\\Delta y}{\\Delta x} = ${((y1 - y0) / dx).toFixed(3)}\\right)`}
            />
          </p>
          <p className="opacity-70">
            Shrink Δx and the ratios approach the derivatives.
          </p>
        </div>
      }
    >
      <svg
        viewBox={`0 0 ${W} 230`}
        className="w-full"
        role="img"
        aria-label="Three number lines x, u and y"
      >
        {rows.map((row) => (
          <Axis
            key={row.name}
            y={row.y}
            lo={row.r[0]}
            hi={row.r[1]}
            name={row.name}
          />
        ))}
        {links.map(({ top, bot }) =>
          (["a", "b"] as const).map((k) => (
            <line
              key={top.name + k}
              x1={sx(top[k], top.r)}
              y1={top.y}
              x2={sx(bot[k], bot.r)}
              y2={bot.y}
              stroke={bot.color}
              strokeOpacity={0.45}
              strokeDasharray="4 3"
            />
          )),
        )}
        {rows.map((row) => (
          <g key={row.name}>
            <line
              x1={sx(row.a, row.r)}
              x2={sx(row.b, row.r)}
              y1={row.y}
              y2={row.y}
              stroke={row.color}
              strokeWidth={6}
              strokeLinecap="round"
            />
            <circle cx={sx(row.a, row.r)} cy={row.y} r={4} fill={row.color} />
          </g>
        ))}
        <text x={W - PAD} y={80} fontSize={11} fill="#FFD38C" textAnchor="end">
          × g′(x)
        </text>
        <text x={W - PAD} y={160} fontSize={11} fill="#F79BD3" textAnchor="end">
          × f′(u)
        </text>
      </svg>
    </WidgetFrame>
  );
}
