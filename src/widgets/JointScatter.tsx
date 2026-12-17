import { useMemo, useState } from "react";
import { Dices } from "lucide-react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { bivariateNormal, histogram, mean, normalPdf, sampleCorr, sampleCov, sampleVar, varOfSum } from "./prob";

/**
 * Seeded bivariate-normal samples: scatter with marginal histograms, sample vs
 * true covariance and correlation, and (in "sum" mode) the distribution of X + Y.
 */
type Mode = "correlation" | "sum";

const N = 1000;
const LIM = 6; // axis range [-LIM, LIM] for X and Y
const MAIN = 300;
const MARG = 60;
const GAP = 6;
const SIZE = MAIN + MARG + GAP;
const BINS = 24;
const ACC = "var(--accent)";
const MARK = "#e8a33d";

export default function JointScatter({ mode: mode0 = "correlation" }: { mode?: Mode }) {
  const [mode, setMode] = useState<Mode>(mode0);
  const [rho, setRho] = useState(0.6);
  const [sx, setSx] = useState(1.5);
  const [sy, setSy] = useState(1);
  const [seed, setSeed] = useState(20261);

  const s = useMemo(() => bivariateNormal(N, rho, sx, sy, seed), [rho, sx, sy, seed]);
  const covHat = sampleCov(s.x, s.y);
  const rHat = sampleCorr(s.x, s.y);
  const covTrue = rho * sx * sy;

  const hx = useMemo(() => histogram(s.x, -LIM, LIM, BINS), [s]);
  const hy = useMemo(() => histogram(s.y, -LIM, LIM, BINS), [s]);
  const hMax = Math.max(...hx, ...hy, 1);

  const sums = useMemo(() => s.x.map((v, i) => v + (s.y[i] ?? 0)), [s]);
  const vSumTrue = varOfSum(rho, sx, sy);
  const vSumHat = sampleVar(sums);
  const sumLim = 4 * Math.sqrt(varOfSum(1, sx, sy)); // fixed by the SDs so rho changes are visible
  const SUM_BINS = 36;
  const hs = useMemo(() => histogram(sums, -sumLim, sumLim, SUM_BINS), [sums, sumLim]);

  const P = (v: number) => MARG + GAP + ((v + LIM) / (2 * LIM)) * MAIN; // x pixel in main
  const Q = (v: number) => MARG + GAP + ((LIM - v) / (2 * LIM)) * MAIN; // y pixel in main
  const binW = MAIN / BINS;
  const ticks = [-6, -4, -2, 0, 2, 4, 6];

  // Principal direction of the true covariance (for a guide ellipse at 2 SD).
  const ell = useMemo(() => {
    const a = sx * sx;
    const d = sy * sy;
    const b = covTrue;
    const tr = a + d;
    const det = a * d - b * b;
    const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
    const l1 = tr / 2 + disc;
    const l2 = Math.max(0, tr / 2 - disc);
    const ang = Math.abs(b) < 1e-12 ? (a >= d ? 0 : Math.PI / 2) : Math.atan2(l1 - a, b);
    return { r1: 2 * Math.sqrt(l1), r2: 2 * Math.sqrt(l2), deg: (-ang * 180) / Math.PI };
  }, [sx, sy, covTrue]);
  const pxPerUnit = MAIN / (2 * LIM);

  // Sum histogram geometry
  const SW = 560;
  const SH = 170;
  const sPadL = 10;
  const sPadB = 24;
  const sPlotH = SH - 10 - sPadB;
  const sbw = (SW - 2 * sPadL) / SUM_BINS;
  const width = (2 * sumLim) / SUM_BINS;
  const sdTrue = Math.sqrt(vSumTrue);
  const peak = (N * width) / (sdTrue * Math.sqrt(2 * Math.PI));
  const shMax = Math.max(...hs, peak, 1) * 1.08;
  const SX = (v: number) => sPadL + ((v + sumLim) / (2 * sumLim)) * (SW - 2 * sPadL);
  const SY = (c: number) => 10 + sPlotH * (1 - c / shMax);
  const sumCurve = Array.from({ length: 161 }, (_, i) => {
    const v = -sumLim + (2 * sumLim * i) / 160;
    return `${i === 0 ? "M" : "L"}${SX(v).toFixed(1)},${SY(N * width * normalPdf(v, 0, sdTrue)).toFixed(1)}`;
  }).join(" ");

  return (
    <WidgetFrame
      title="Joint distribution and correlation"
      controls={
        <>
          <Segmented
            label="View"
            value={mode}
            onChange={setMode}
            options={[
              { value: "correlation", label: "Correlation" },
              { value: "sum", label: "Sum X + Y" },
            ]}
          />
          <Slider label="Correlation ρ" value={rho} min={-0.95} max={0.95} step={0.05} onChange={setRho} format={(v) => v.toFixed(2)} />
          <Slider label="SD of X σx (mm)" value={sx} min={0.4} max={2} step={0.05} onChange={setSx} format={(v) => v.toFixed(2)} />
          <Slider label="SD of Y σy (mm)" value={sy} min={0.4} max={2} step={0.05} onChange={setSy} format={(v) => v.toFixed(2)} />
          <button
            type="button"
            onClick={() => setSeed((k) => (Math.imul(k, 1103515245) + 12345) >>> 0)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
          >
            <Dices className="size-3.5" /> New sample
          </button>
        </>
      }
      caption={
        mode === "correlation" ? (
          <>
            Slide ρ and watch the cloud tilt and narrow toward a line; the marginal histograms on the edges do not change, because
            correlation is about how X and Y move together, not about each one alone. Draw new samples to see how much the sample
            correlation wobbles around the true ρ with {N} points.
          </>
        ) : (
          <>
            X and Y are two tolerances (mm) that stack up. With ρ &gt; 0 errors reinforce and X + Y spreads out; with ρ &lt; 0 they
            cancel and the stack is tighter. Compare the sample variance of X + Y with the formula as you move ρ.
          </>
        )
      }
    >
      <div className={mode === "sum" ? "grid gap-4 md:grid-cols-2" : ""}>
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className={`mx-auto h-auto w-full text-ink ${mode === "sum" ? "" : "max-w-[440px]"}`}
          role="img"
          aria-label={`Scatter plot of ${N} samples with correlation ${rho.toFixed(2)}, with marginal histograms of X on top and Y on the left`}
        >
          {/* main frame and grid */}
          <rect x={MARG + GAP} y={MARG + GAP} width={MAIN} height={MAIN} fill="none" stroke="currentColor" strokeOpacity={0.3} />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={P(t)} x2={P(t)} y1={MARG + GAP} y2={SIZE} stroke="currentColor" strokeOpacity={t === 0 ? 0.3 : 0.08} />
              <line x1={MARG + GAP} x2={SIZE} y1={Q(t)} y2={Q(t)} stroke="currentColor" strokeOpacity={t === 0 ? 0.3 : 0.08} />
              {t !== -6 && t !== 6 && (
                <>
                  <text x={P(t)} y={SIZE - 3} textAnchor="middle" fontSize="9" fill="currentColor" fillOpacity={0.6}>
                    {t}
                  </text>
                  <text x={MARG + GAP + 3} y={Q(t) - 2} fontSize="9" fill="currentColor" fillOpacity={0.6}>
                    {t}
                  </text>
                </>
              )}
            </g>
          ))}
          {/* points */}
          <g fill={ACC} fillOpacity={0.45}>
            {s.x.map((x, i) => {
              const y = s.y[i] ?? 0;
              if (Math.abs(x) > LIM || Math.abs(y) > LIM) return null;
              return <circle key={i} cx={P(x)} cy={Q(y)} r={1.6} />;
            })}
          </g>
          {/* 2-SD guide ellipse of the true distribution */}
          <ellipse
            cx={P(0)}
            cy={Q(0)}
            rx={ell.r1 * pxPerUnit}
            ry={ell.r2 * pxPerUnit}
            transform={`rotate(${ell.deg} ${P(0)} ${Q(0)})`}
            fill="none"
            stroke={MARK}
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          {/* top marginal (X) */}
          {hx.map((c, i) => {
            const h = (c / hMax) * MARG;
            return <rect key={`x${i}`} x={MARG + GAP + i * binW + 0.5} y={MARG - h} width={binW - 1} height={h} fill="currentColor" fillOpacity={0.35} />;
          })}
          {/* left marginal (Y): bars grow leftward from the main plot edge */}
          {hy.map((c, i) => {
            const w = (c / hMax) * MARG;
            const y0 = MARG + GAP + MAIN - (i + 1) * binW;
            return <rect key={`y${i}`} x={MARG - w} y={y0 + 0.5} width={w} height={binW - 1} fill="currentColor" fillOpacity={0.35} />;
          })}
          <text x={MARG + GAP + MAIN / 2} y={10} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity={0.7}>
            histogram of X (mm)
          </text>
          <text x={10} y={MARG + GAP + MAIN / 2} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity={0.7} transform={`rotate(-90 10 ${MARG + GAP + MAIN / 2})`}>
            histogram of Y (mm)
          </text>
        </svg>

        {mode === "sum" && (
          <div>
            <svg viewBox={`0 0 ${SW} ${SH}`} className="h-auto w-full text-ink" role="img" aria-label={`Histogram of X + Y with the normal curve of variance ${vSumTrue.toFixed(2)}`}>
              {hs.map((c, i) => (
                <rect key={i} x={sPadL + i * sbw + 0.5} y={SY(c)} width={sbw - 1} height={Math.max(0, SY(0) - SY(c))} fill={ACC} fillOpacity={0.4} />
              ))}
              <path d={sumCurve} fill="none" stroke={MARK} strokeWidth={2} strokeDasharray="6 3" />
              <line x1={sPadL} x2={SW - sPadL} y1={SY(0)} y2={SY(0)} stroke="currentColor" strokeOpacity={0.5} />
              {[-1, -0.5, 0, 0.5, 1].map((f) => (
                <text key={f} x={SX(f * sumLim)} y={SH - 8} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity={0.7}>
                  {(f * sumLim).toFixed(1)}
                </text>
              ))}
            </svg>
            <p className="mt-1 text-xs text-muted">Bars: X + Y for the {N} samples (mm). Dashed curve: normal with the formula variance.</p>
            <div className="mt-2 rounded-xl border border-line p-2.5 text-sm">
              <Tex tex={`\\operatorname{Var}(X+Y) = \\sigma_x^2 + \\sigma_y^2 + 2\\rho\\sigma_x\\sigma_y = ${vSumTrue.toFixed(3)}\\ \\text{mm}^2`} />
              <div className="mt-1">
                <Tex tex={`s^2_{X+Y} = ${vSumHat.toFixed(3)}\\ \\text{mm}^2,\\quad \\overline{X+Y} = ${mean(sums).toFixed(3)}\\ \\text{mm}`} />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        <div className="rounded-xl border border-line p-2.5">
          <div className="text-xs text-muted">Covariance (sample vs true)</div>
          <Tex tex={`s_{XY} = ${covHat.toFixed(3)}\\quad\\text{vs}\\quad \\rho\\sigma_x\\sigma_y = ${covTrue.toFixed(3)}\\ \\text{mm}^2`} />
        </div>
        <div className="rounded-xl border border-line p-2.5">
          <div className="text-xs text-muted">Correlation (sample vs true)</div>
          <Tex tex={`r = \\frac{s_{XY}}{s_X s_Y} = ${rHat.toFixed(3)}\\quad\\text{vs}\\quad \\rho = ${rho.toFixed(2)}`} />
        </div>
      </div>
    </WidgetFrame>
  );
}
