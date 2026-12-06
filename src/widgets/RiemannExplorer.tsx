import { useMemo, useState } from "react";
import { Coordinates, Mafs, Plot, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { approximate, reference, type Rule } from "./numeric";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

const FUNCTIONS = {
  gauss: {
    tex: "e^{-x^2}",
    f: (x: number) => Math.exp(-x * x),
    a: 0,
    b: 2,
    y: [-0.2, 1.2] as [number, number],
  },
  sin: {
    tex: "\\sin x",
    f: Math.sin,
    a: 0,
    b: Math.PI,
    y: [-0.3, 1.3] as [number, number],
  },
  recip: {
    tex: "\\tfrac{1}{x}",
    f: (x: number) => 1 / x,
    a: 1,
    b: 3,
    y: [-0.2, 1.2] as [number, number],
  },
  cubic: {
    tex: "x^3 - 3x + 3",
    f: (x: number) => x ** 3 - 3 * x + 3,
    a: -1,
    b: 2,
    y: [-0.5, 6] as [number, number],
  },
  square: {
    tex: "x^2",
    f: (x: number) => x * x,
    a: 0,
    b: 1,
    y: [-0.15, 1.15] as [number, number],
  },
  signed: {
    tex: "x^2 - 1",
    f: (x: number) => x * x - 1,
    a: 0,
    b: 2,
    y: [-1.3, 3.3] as [number, number],
  },
  sqrt: {
    tex: "\\sqrt{1+x^3}",
    f: (x: number) => Math.sqrt(1 + x ** 3),
    a: 0,
    b: 2,
    y: [-0.3, 3.4] as [number, number],
  },
};
type FnKey = keyof typeof FUNCTIONS;
const FN_LABELS: Record<FnKey, string> = {
  gauss: "e^(−x²)",
  sin: "sin x",
  recip: "1/x",
  cubic: "x³−3x+3",
  square: "x²",
  signed: "x² − 1",
  sqrt: "√(1+x³)",
};

const RULES: { value: Rule; label: string }[] = [
  { value: "left", label: "Left" },
  { value: "right", label: "Right" },
  { value: "midpoint", label: "Midpoint" },
  { value: "trapezoid", label: "Trapezoid" },
  { value: "simpson", label: "Simpson" },
];

interface Props {
  fn?: FnKey;
  rule?: Rule;
  n?: number;
}

/** Riemann sums, trapezoid and Simpson's rule with an n slider. */
export default function RiemannExplorer({
  fn: fn0 = "gauss",
  rule: rule0 = "midpoint",
  n: n0 = 4,
}: Props) {
  const [fn, setFn] = useState<FnKey>(fn0);
  const [rule, setRule] = useState<Rule>(rule0);
  const [n, setN] = useState(n0);
  const F = FUNCTIONS[fn];
  const nn = rule === "simpson" && n % 2 ? n + 1 : n;
  const exact = useMemo(() => reference(F.f, F.a, F.b), [F]);
  const approx = approximate(F.f, F.a, F.b, nn, rule);
  const err = approx - exact;
  const h = (F.b - F.a) / nn;

  const shapes = useMemo(() => {
    const out: [number, number][][] = [];
    if (rule === "simpson") {
      for (let i = 0; i < nn; i += 2) {
        const x0 = F.a + i * h;
        const x1 = x0 + h;
        const x2 = x0 + 2 * h;
        const [y0, y1, y2] = [F.f(x0), F.f(x1), F.f(x2)];
        const q = (x: number) =>
          (y0 * (x - x1) * (x - x2)) / ((x0 - x1) * (x0 - x2)) +
          (y1 * (x - x0) * (x - x2)) / ((x1 - x0) * (x1 - x2)) +
          (y2 * (x - x0) * (x - x1)) / ((x2 - x0) * (x2 - x1));
        const pts: [number, number][] = [[x0, 0]];
        for (let k = 0; k <= 24; k++) {
          const x = x0 + (k / 24) * 2 * h;
          pts.push([x, q(x)]);
        }
        pts.push([x2, 0]);
        out.push(pts);
      }
      return out;
    }
    for (let i = 0; i < nn; i++) {
      const x0 = F.a + i * h;
      const x1 = x0 + h;
      if (rule === "trapezoid")
        out.push([
          [x0, 0],
          [x0, F.f(x0)],
          [x1, F.f(x1)],
          [x1, 0],
        ]);
      else {
        const sx = rule === "left" ? x0 : rule === "right" ? x1 : (x0 + x1) / 2;
        const y = F.f(sx);
        out.push([
          [x0, 0],
          [x0, y],
          [x1, y],
          [x1, 0],
        ]);
      }
    }
    return out;
  }, [F, rule, nn, h]);

  return (
    <WidgetFrame
      title="Approximate integration"
      controls={
        <>
          <Segmented
            label="Function"
            value={fn}
            onChange={setFn}
            options={(Object.keys(FUNCTIONS) as FnKey[]).map((k) => ({
              value: k,
              label: FN_LABELS[k],
            }))}
          />
          <Segmented
            label="Rule"
            value={rule}
            onChange={setRule}
            options={RULES}
          />
          <Slider
            label={<span>Subintervals n</span>}
            value={n}
            min={1}
            max={40}
            onChange={setN}
            format={(v) =>
              rule === "simpson" && v % 2 ? `${v + 1} (even)` : String(v)
            }
          />
        </>
      }
      caption={
        <div className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs">
          <span>
            <Tex
              tex={`\\int_{${fmt(F.a)}}^{${fmt(F.b)}} ${F.tex}\\,dx \\approx ${exact.toFixed(6)}`}
            />
          </span>
          <span className="text-[var(--accent)]">
            {RULES.find((r) => r.value === rule)!.label} (n={nn}):{" "}
            {approx.toFixed(6)}
          </span>
          <span className={Math.abs(err) < 1e-4 ? "text-mint" : "text-pink"}>
            error {err >= 0 ? "+" : ""}
            {err.toExponential(2)}
          </span>
        </div>
      }
    >
      <Mafs
        height={300}
        viewBox={{ x: [F.a - 0.3, F.b + 0.3], y: F.y }}
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        {shapes.map((pts, i) => (
          <Polygon
            key={i}
            points={pts}
            color={
              pts.reduce((acc, q) => acc + q[1], 0) < 0
                ? "#F79BD3"
                : "var(--accent)"
            }
            fillOpacity={0.18}
            weight={1.2}
          />
        ))}
        <Plot.OfX y={F.f} color="#F0F0F0" weight={2.5} />
      </Mafs>
    </WidgetFrame>
  );
}

function fmt(v: number): string {
  if (Math.abs(v - Math.PI) < 1e-12) return "\\pi";
  return String(v);
}
