import { useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { histogram, meanSd, mulberry32, niceTicks, normalPdf, population, sampleMeans, type PopulationKind } from "./sampling";

const btn =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-ink hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50";
const svgClass = "mx-auto block h-auto w-full max-w-[600px]";
const W = 600;
const PAD = { l: 44, r: 14, t: 12, b: 30 };
const MAX_MEANS = 50000;
const KINDS: { value: PopulationKind; label: string }[] = [
  { value: "uniform", label: "Uniform" },
  { value: "exponential", label: "Exponential" },
  { value: "bimodal", label: "Bimodal" },
  { value: "bernoulli", label: "Bernoulli" },
];

const fmt = (x: number, d = 3) => (Number.isFinite(x) ? (Math.abs(x) < 0.5 * 10 ** -d ? (0).toFixed(d) : x.toFixed(d)) : "–");
const tickLabel = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

function XAxis({ lo, hi, sx, y, label }: { lo: number; hi: number; sx: (x: number) => number; y: number; label: string }) {
  return (
    <g fontSize={12} fill="currentColor" className="text-muted">
      <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="currentColor" opacity={0.5} />
      {niceTicks(lo, hi, 6).map((v) => (
        <g key={v}>
          <line x1={sx(v)} x2={sx(v)} y1={y} y2={y + 4} stroke="currentColor" opacity={0.5} />
          <text x={sx(v)} y={y + 16} textAnchor="middle">
            {tickLabel(v)}
          </text>
        </g>
      ))}
      <text x={W - PAD.r} y={y - 4} textAnchor="end" fontSize={11}>
        {label}
      </text>
    </g>
  );
}

/** Central limit theorem: draw many sample means of size n from a skewed or lumpy population and watch their histogram become N(μ, σ²/n). */
export default function CltSimulator({ population: initial = "exponential" }: { population?: PopulationKind }) {
  const [kind, setKind] = useState<PopulationKind>(KINDS.some((k) => k.value === initial) ? initial : "exponential");
  const [n, setN] = useState(5);
  const [means, setMeans] = useState<number[]>([]);
  const [draws, setDraws] = useState(0);
  const [seed, setSeed] = useState(1);
  const pop = population(kind);
  const se = pop.sigma / Math.sqrt(n);

  const draw = (count: number) => {
    const k = Math.min(count, MAX_MEANS - means.length);
    if (k <= 0) return;
    const fresh = sampleMeans(pop, n, k, mulberry32(seed * 100003 + draws * 7919 + 17));
    setMeans([...means, ...fresh]);
    setDraws(draws + 1);
  };
  const clear = () => {
    setMeans([]);
    setDraws(0);
    setSeed(seed + 1);
  };

  // Histogram domain: for the 0/1 population the mean takes values k/n, so use one bin per value.
  const lo = pop.discrete ? -0.5 / n : pop.lo;
  const hi = pop.discrete ? 1 + 0.5 / n : pop.hi;
  const bins = pop.discrete ? n + 1 : 40;
  const hist = useMemo(() => histogram(means.filter((m) => m >= lo && m <= hi), lo, hi, bins), [means, lo, hi, bins]);
  const stats = meanSd(means);
  const peak = 1 / (se * Math.sqrt(2 * Math.PI));
  const ymax = 1.1 * Math.max(peak, ...hist.map((b) => b.density * (means.length ? 1 : 0)));

  // main plot
  const H = 240;
  const sx = (x: number) => PAD.l + ((x - lo) / (hi - lo)) * (W - PAD.l - PAD.r);
  const sy = (y: number) => H - PAD.b - (y / ymax) * (H - PAD.t - PAD.b);
  const curve: string[] = [];
  for (let i = 0; i <= 200; i++) {
    const x = lo + ((hi - lo) * i) / 200;
    curve.push(`${sx(x).toFixed(1)},${sy(normalPdf(x, pop.mu, se)).toFixed(1)}`);
  }

  // population plot
  const PH = 120;
  const plo = pop.discrete ? -0.5 : pop.lo;
  const phi = pop.discrete ? 1.5 : pop.hi;
  const psx = (x: number) => PAD.l + ((x - plo) / (phi - plo)) * (W - PAD.l - PAD.r);
  const pmax = pop.discrete ? 1 : 1.15 * Math.max(...Array.from({ length: 201 }, (_, i) => pop.pdf(pop.lo + ((pop.hi - pop.lo) * i) / 200)));
  const psy = (y: number) => PH - PAD.b - (y / pmax) * (PH - PAD.t - PAD.b);
  const popPath: string[] = [];
  if (!pop.discrete) {
    popPath.push(`${psx(pop.lo)},${psy(0)}`);
    for (let i = 0; i <= 200; i++) {
      const x = pop.lo + ((pop.hi - pop.lo) * i) / 200;
      popPath.push(`${psx(x).toFixed(1)},${psy(pop.pdf(x)).toFixed(1)}`);
    }
    popPath.push(`${psx(pop.hi)},${psy(0)}`);
  }
  const unit = pop.unit ? ` ${pop.unit}` : "";

  return (
    <WidgetFrame
      title="Central limit theorem"
      controls={
        <>
          <Segmented
            label="Population"
            value={kind}
            onChange={(k) => {
              setKind(k);
              clear();
            }}
            options={KINDS}
          />
          <Slider
            label="sample size n"
            value={n}
            min={1}
            max={50}
            onChange={(v) => {
              setN(v);
              clear();
            }}
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">draw means</span>
            {[1, 100, 1000].map((k) => (
              <button key={k} type="button" className={btn} onClick={() => draw(k)} disabled={means.length >= MAX_MEANS}>
                +{k}
              </button>
            ))}
            <button type="button" className={btn} onClick={clear}>
              Clear (new sample)
            </button>
          </div>
        </>
      }
      caption={
        <div className="space-y-1">
          <p>
            Pick a population and a sample size, then draw sample means. Even for the skewed exponential or the two-humped mixture, the histogram of{" "}
            <Tex tex="\bar X" /> settles onto the dashed curve <Tex tex="N(\mu,\sigma^2/n)" />, and it narrows like <Tex tex="1/\sqrt n" />.
          </p>
        </div>
      }
    >
      <div className="space-y-2">
        <svg viewBox={`0 0 ${W} ${PH}`} className={svgClass} role="img" aria-label={`Population: ${pop.label}, mean ${fmt(pop.mu, 2)}, standard deviation ${fmt(pop.sigma, 2)}`}>
          <text x={PAD.l} y={PAD.t + 4} fontSize={12} fill="currentColor" className="text-muted">
            Population: {pop.label} (one observation)
          </text>
          {pop.discrete ? (
            [0, 1].map((x) => (
              <g key={x}>
                <rect x={psx(x) - 18} width={36} y={psy(pop.pdf(x))} height={psy(0) - psy(pop.pdf(x))} fill="#9ca3af" opacity={0.6} />
                <text x={psx(x)} y={psy(pop.pdf(x)) - 4} fontSize={11} textAnchor="middle" fill="currentColor">
                  {pop.pdf(x).toFixed(1)}
                </text>
              </g>
            ))
          ) : (
            <polygon points={popPath.join(" ")} fill="#9ca3af" fillOpacity={0.35} stroke="#9ca3af" strokeWidth={1.5} />
          )}
          <line x1={psx(pop.mu)} x2={psx(pop.mu)} y1={PAD.t + 8} y2={psy(0)} stroke="var(--accent)" strokeDasharray="3 3" />
          <text x={psx(pop.mu) + 4} y={PAD.t + 20} fontSize={11} fill="var(--accent)">
            μ
          </text>
          <XAxis lo={plo} hi={phi} sx={psx} y={psy(0)} label={`${pop.quantity}${unit ? ` (${pop.unit})` : ""}`} />
        </svg>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={svgClass}
          role="img"
          aria-label={`Histogram of ${means.length} sample means of size ${n}, with the normal curve N(mu, sigma squared over n) overlaid`}
        >
          {hist.map((b, i) =>
            b.count > 0 ? (
              <rect
                key={i}
                x={sx(b.x0) + 0.5}
                width={Math.max(0.5, sx(b.x1) - sx(b.x0) - 1)}
                y={sy(b.density)}
                height={sy(0) - sy(b.density)}
                fill="var(--accent)"
                fillOpacity={0.45}
              />
            ) : null,
          )}
          <polyline points={curve.join(" ")} fill="none" stroke="#FFB36B" strokeWidth={2.5} strokeDasharray="7 4" />
          <line x1={sx(pop.mu)} x2={sx(pop.mu)} y1={PAD.t} y2={sy(0)} stroke="currentColor" opacity={0.4} />
          <text x={PAD.l + 4} y={PAD.t + 6} fontSize={12} fill="currentColor" className="text-muted">
            Sample means x̄ (bars) · N(μ, σ²/n) (dashed)
          </text>
          {means.length === 0 && (
            <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={13} fill="currentColor" className="text-muted">
              Press +100 to draw sample means
            </text>
          )}
          <XAxis lo={lo} hi={hi} sx={sx} y={sy(0)} label={`sample mean${unit ? ` (${pop.unit})` : ""}`} />
        </svg>

        <div className="grid grid-cols-1 gap-x-6 gap-y-1 px-1 font-mono text-xs text-ink sm:grid-cols-3">
          <span>means drawn: {means.length}</span>
          <span>
            mean of x̄: {fmt(stats.mean)}
            {unit} vs μ = {fmt(pop.mu)}
            {unit}
          </span>
          <span>
            SD of x̄: {fmt(stats.sd)}
            {unit} vs σ/√n = {fmt(se)}
            {unit}
          </span>
        </div>
      </div>
    </WidgetFrame>
  );
}
