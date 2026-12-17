import { useId, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { niceTicks, normalPdf, zTestPower } from "./sampling";

const MU0 = 100; // MPa
const W = 600;
const H = 270;
const PAD = { l: 16, r: 16, t: 26, b: 34 };
const ALPHA_C = "#FF5C7A";
const BETA_C = "#FFB36B";

const f = (x: number, d = 3) => (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d));

/** Power of a z test: the null and alternative sampling distributions of x̄, the rejection region, and the α, β and power areas. */
export default function PowerExplorer() {
  const [alpha, setAlpha] = useState(0.05);
  const [delta, setDelta] = useState(3);
  const [sigma, setSigma] = useState(8);
  const [n, setN] = useState(16);
  const [sided, setSided] = useState<"one" | "two">("one");
  const hatch = `beta-hatch-${useId().replace(/:/g, "")}`;
  const r = zTestPower({ alpha, delta, sigma, n, sided });
  const mu1 = MU0 + delta;
  const cu = MU0 + r.zCrit * r.se; // upper critical value of x̄
  const cl = MU0 - r.zCrit * r.se; // lower (two-sided only)

  const lo = Math.min(MU0, mu1) - 4 * r.se;
  const hi = Math.max(MU0, mu1) + 4 * r.se;
  const peak = normalPdf(0, 0, r.se);
  const sx = (x: number) => PAD.l + ((x - lo) / (hi - lo)) * (W - PAD.l - PAD.r);
  const sy = (y: number) => H - PAD.b - (y / (1.12 * peak)) * (H - PAD.t - PAD.b);
  const curve = (m: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 240; i++) {
      const x = lo + ((hi - lo) * i) / 240;
      pts.push(`${sx(x).toFixed(1)},${sy(normalPdf(x, m, r.se)).toFixed(1)}`);
    }
    return pts.join(" ");
  };
  const area = (m: number, a: number, b: number) => {
    const A = Math.max(lo, a), B = Math.min(hi, b);
    if (B <= A) return "";
    const pts = [`${sx(A).toFixed(1)},${sy(0).toFixed(1)}`];
    for (let i = 0; i <= 120; i++) {
      const x = A + ((B - A) * i) / 120;
      pts.push(`${sx(x).toFixed(1)},${sy(normalPdf(x, m, r.se)).toFixed(1)}`);
    }
    pts.push(`${sx(B).toFixed(1)},${sy(0).toFixed(1)}`);
    return pts.join(" ");
  };
  const accLo = sided === "two" ? cl : -Infinity;
  const rejections: [number, number][] = sided === "two" ? [[-Infinity, cl], [cu, Infinity]] : [[cu, Infinity]];
  const crits = sided === "two" ? [cl, cu] : [cu];

  const powerTex =
    sided === "one"
      ? `1-\\beta = 1-\\Phi\\!\\left(z_{\\alpha}-\\tfrac{\\delta}{\\sigma/\\sqrt n}\\right) = 1-\\Phi(${f(r.zCrit)} ${r.d < 0 ? "+" : "-"} ${f(Math.abs(r.d), 2)}) = ${f(r.power)}`
      : `1-\\beta = 1-\\Phi\\!\\left(z_{\\alpha/2}-\\tfrac{\\delta}{\\sigma/\\sqrt n}\\right)+\\Phi\\!\\left(-z_{\\alpha/2}-\\tfrac{\\delta}{\\sigma/\\sqrt n}\\right) = ${f(r.power)}`;
  const critTex =
    sided === "one"
      ? `\\bar x_c = \\mu_0 + z_{\\alpha}\\,\\sigma/\\sqrt n = ${f(cu, 2)}\\ \\text{MPa}`
      : `\\bar x_c = \\mu_0 \\pm z_{\\alpha/2}\\,\\sigma/\\sqrt n = ${f(cl, 2)},\\ ${f(cu, 2)}\\ \\text{MPa}`;

  return (
    <WidgetFrame
      title="Power of a test"
      controls={
        <>
          <Segmented
            label="Alternative"
            value={sided}
            onChange={setSided}
            options={[
              { value: "one", label: "One-sided (μ > μ₀)" },
              { value: "two", label: "Two-sided (μ ≠ μ₀)" },
            ]}
          />
          <Slider label="α" value={alpha} min={0.01} max={0.2} step={0.01} onChange={setAlpha} format={(v) => v.toFixed(2)} />
          <Slider label="true effect δ" value={delta} min={-5} max={15} step={0.5} onChange={setDelta} format={(v) => `${v.toFixed(1)} MPa`} />
          <Slider label="σ" value={sigma} min={1} max={20} step={0.5} onChange={setSigma} format={(v) => `${v.toFixed(1)} MPa`} />
          <Slider label="sample size n" value={n} min={1} max={100} onChange={setN} />
        </>
      }
      caption={
        <div className="space-y-1">
          <p>
            Testing <Tex tex={`H_0:\\ \\mu = ${MU0}`} /> MPa (mean tensile strength) when the truth is <Tex tex="\mu_0 + \delta" />. Grow n or δ, or shrink σ,
            and the curves separate, so β shrinks and power grows. Lowering α moves the critical value outward and costs power. A two-sided test splits α
            between both tails.
          </p>
        </div>
      }
    >
      <div className="space-y-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mx-auto block h-auto w-full max-w-[600px]"
          role="img"
          aria-label={`Null and alternative sampling distributions of the sample mean; alpha ${f(alpha, 2)}, beta ${f(r.beta)}, power ${f(r.power)}`}
        >
          <defs>
            <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" stroke={BETA_C} strokeWidth="2.5" />
            </pattern>
          </defs>
          {rejections.map(([a, b], i) => (
            <polygon key={`p${i}`} points={area(mu1, a, b)} fill="var(--accent)" fillOpacity={0.18} />
          ))}
          <polygon points={area(mu1, accLo, cu)} fill={`url(#${hatch})`} fillOpacity={0.7} />
          {rejections.map(([a, b], i) => (
            <polygon key={`a${i}`} points={area(MU0, a, b)} fill={ALPHA_C} fillOpacity={0.6} />
          ))}
          <polyline points={curve(MU0)} fill="none" stroke="#9ca3af" strokeWidth={2} strokeDasharray="6 4" />
          <polyline points={curve(mu1)} fill="none" stroke="var(--accent)" strokeWidth={2.5} />
          {crits.map((c, i) => (
            <g key={i}>
              <line x1={sx(c)} x2={sx(c)} y1={PAD.t - 6} y2={sy(0)} stroke="currentColor" strokeOpacity={0.7} strokeDasharray="2 3" />
              <text x={sx(c)} y={PAD.t - 10} textAnchor="middle" fontSize={11} fill="currentColor">
                x̄c = {f(c, 2)}
              </text>
            </g>
          ))}
          <text x={sx(MU0)} y={sy(peak) - 6} textAnchor="middle" fontSize={12} fill="#9ca3af">
            H₀ (dashed)
          </text>
          <text x={sx(mu1)} y={sy(peak) + 14} textAnchor="middle" fontSize={12} fill="var(--accent)">
            H₁ true (solid)
          </text>
          <g fontSize={12} fill="currentColor" className="text-muted">
            <line x1={PAD.l} x2={W - PAD.r} y1={sy(0)} y2={sy(0)} stroke="currentColor" opacity={0.5} />
            {niceTicks(lo, hi, 7).map((v) => (
              <g key={v}>
                <line x1={sx(v)} x2={sx(v)} y1={sy(0)} y2={sy(0) + 4} stroke="currentColor" opacity={0.5} />
                <text x={sx(v)} y={sy(0) + 16} textAnchor="middle">
                  {Number.isInteger(v) ? v : v.toFixed(1)}
                </text>
              </g>
            ))}
            <text x={W - PAD.r} y={H - 3} textAnchor="end" fontSize={11}>
              sample mean x̄ (MPa)
            </text>
          </g>
        </svg>
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted">
          <span>
            <span className="mr-1 inline-block size-3 align-middle" style={{ background: ALPHA_C, opacity: 0.6 }} /> solid red: α (reject H₀ though it is true)
          </span>
          <span>
            <span className="mr-1 inline-block size-3 align-middle" style={{ background: `repeating-linear-gradient(45deg, ${BETA_C} 0 2px, transparent 2px 5px)` }} />{" "}
            hatched: β (miss the real effect)
          </span>
          <span>
            <span className="mr-1 inline-block size-3 align-middle" style={{ background: "var(--accent)", opacity: 0.3 }} /> light: power
          </span>
        </div>
        <div className="space-y-1 px-1 text-sm text-ink">
          <div className="grid grid-cols-1 gap-x-6 gap-y-1 font-mono text-xs sm:grid-cols-3">
            <span>σ/√n = {f(r.se)} MPa</span>
            <span>
              δ/(σ/√n) = {f(r.d, 2)}, z<sub>crit</sub> = {f(r.zCrit)}
            </span>
            <span>
              β = {f(r.beta)}, power = {f(r.power)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <Tex tex={critTex} />
          </div>
          <div className="overflow-x-auto">
            <Tex tex={powerTex} />
          </div>
        </div>
      </div>
    </WidgetFrame>
  );
}
