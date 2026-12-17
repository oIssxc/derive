import { useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { bpskBer, bpskSigma, dbToLinear, histogram, normalPdf, scale, simulateBpsk } from "./engstats";

const W = 400;
const H = 200;
const M = { l: 36, r: 10, t: 10, b: 26 };
const LO = -4;
const HI = 4;
const BINS = 64;
const CW = 400;
const CH = 170;
const CM = { l: 40, r: 10, t: 10, b: 26 };
const LOGMIN = -8;
const PLUS = "#7ED6FF";
const MINUS = "#FFB36B";
const btn = "cursor-pointer rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink";

type NOpt = "1000" | "10000" | "100000" | "1000000";
const NS: { value: NOpt; label: string }[] = [
  { value: "1000", label: "10³" },
  { value: "10000", label: "10⁴" },
  { value: "100000", label: "10⁵" },
  { value: "1000000", label: "10⁶" },
];

const sci = (v: number) => {
  if (v === 0) return "0";
  const e = Math.floor(Math.log10(v));
  return `${(v / 10 ** e).toFixed(2)}\\times 10^{${e}}`;
};

/** BPSK symbols ±1 through Gaussian noise: received histograms, threshold detector, and BER vs Eb/N0. */
export default function NoiseBer() {
  const [db, setDb] = useState(4);
  const [nOpt, setNOpt] = useState<NOpt>("100000");
  const [seed, setSeed] = useState(1);
  const N = Number(nOpt);

  const sim = useMemo(() => simulateBpsk(db, N, seed), [db, N, seed]);
  const sigma = bpskSigma(dbToLinear(db));
  const ber = bpskBer(db);
  const hp = useMemo(() => histogram(sim.plus, LO, HI, BINS), [sim]);
  const hm = useMemo(() => histogram(sim.minus, LO, HI, BINS), [sim]);
  // scale each histogram as a density of all N symbols so the two halves add up to the mixture
  const fp = sim.plus.length / N;
  const fm = sim.minus.length / N;
  const pk = normalPdf(0, 0, sigma) * 0.5;
  const yMax = Math.max(pk, ...hp.density.map((d) => d * fp), ...hm.density.map((d) => d * fm)) * 1.1;

  const sx = scale(LO, HI, M.l, W - M.r);
  const sy = scale(0, yMax, H - M.b, M.t);
  const curve = (mu: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 160; i++) {
      const x = LO + ((HI - LO) * i) / 160;
      pts.push(`${sx(x).toFixed(1)},${sy(0.5 * normalPdf(x, mu, sigma)).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const cx = scale(0, 12, CM.l, CW - CM.r);
  const cy = scale(0, LOGMIN, CM.t, CH - CM.b);
  const berCurve = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const d = (12 * i) / 120;
      pts.push(`${cx(d).toFixed(1)},${cy(Math.max(LOGMIN, Math.log10(bpskBer(d)))).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [cx, cy]);

  const barW = sx(LO + hp.width) - sx(LO);

  return (
    <WidgetFrame
      title="Noise and bit errors in BPSK"
      controls={
        <>
          <Slider label={<>E<sub>b</sub>/N<sub>0</sub></>} value={db} min={0} max={12} step={0.2} onChange={setDb} format={(v) => `${v.toFixed(1)} dB`} />
          <Segmented label="Symbols N" value={nOpt} onChange={setNOpt} options={NS} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-28 shrink-0 text-muted">Noise</span>
            <button type="button" className={btn} onClick={() => setSeed((s) => s + 1)}>
              New sample
            </button>
          </div>
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`\\sigma = \\sqrt{N_0/2} = ${sigma.toFixed(3)},\\qquad P_b = Q\\!\\left(\\sqrt{2E_b/N_0}\\right) = Q(${Math.sqrt(2 * dbToLinear(db)).toFixed(3)}) = ${sci(ber)}`} />
          </p>
          <p className="font-mono text-xs text-ink">
            simulated: {sim.errors.toLocaleString("en-US")} errors in {N.toLocaleString("en-US")} symbols → BER ={" "}
            {sim.errors > 0 ? sim.ber.toExponential(2) : `0 (< ${(1 / N).toExponential(0)})`} · theory {ber.toExponential(2)}
          </p>
          <p className="text-muted">
            Raise E<sub>b</sub>/N<sub>0</sub> and the two humps pull apart; errors are the parts of each hump that spill over the
            threshold at 0. Every 1 dB at the high end cuts the error rate several-fold, and around 9.6 dB it is about one
            error in 100 000. At high SNR a small N sees no errors at all: you need roughly 100/BER symbols for a good estimate.
          </p>
        </div>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Histogram of received samples for transmitted +1 and −1, with decision threshold at 0">
        {hm.density.map((d, i) => {
          const x = LO + i * hm.width;
          const err = x + hm.width / 2 >= 0;
          return (
            <rect key={`m${i}`} x={sx(x)} y={sy(d * fm)} width={barW} height={sy(0) - sy(d * fm)} fill={MINUS} opacity={err ? 0.95 : 0.45} />
          );
        })}
        {hp.density.map((d, i) => {
          const x = LO + i * hp.width;
          const err = x + hp.width / 2 < 0;
          return (
            <rect
              key={`p${i}`}
              x={sx(x)}
              y={sy(d * fp)}
              width={barW}
              height={sy(0) - sy(d * fp)}
              fill={PLUS}
              opacity={err ? 0.95 : 0.45}
              stroke={err ? "#F0F0F0" : "none"}
              strokeWidth={0.4}
            />
          );
        })}
        <polyline points={curve(-1)} fill="none" stroke={MINUS} strokeWidth={1.5} strokeDasharray="4 2" />
        <polyline points={curve(1)} fill="none" stroke={PLUS} strokeWidth={1.5} />
        <line x1={sx(0)} x2={sx(0)} y1={M.t} y2={H - M.b} stroke="#F0F0F0" strokeWidth={1.5} strokeDasharray="3 3" />
        <text x={sx(0) + 3} y={M.t + 9} fontSize={9} fill="#F0F0F0">
          threshold 0
        </text>
        <text x={sx(-1)} y={M.t + 9} textAnchor="middle" fontSize={9} fill={MINUS}>
          sent −1 (dashed)
        </text>
        <text x={sx(1.9)} y={M.t + 22} textAnchor="middle" fontSize={9} fill={PLUS}>
          sent +1 (solid)
        </text>
        <line x1={M.l} x2={W - M.r} y1={sy(0)} y2={sy(0)} stroke="currentColor" className="text-muted" strokeWidth={0.8} />
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((t) => (
          <text key={t} x={sx(t)} y={H - M.b + 12} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
            {t}
          </text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 3} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
          received sample y = ±1 + noise
        </text>
      </svg>
      <svg viewBox={`0 0 ${CW} ${CH}`} className="mt-2 w-full" role="img" aria-label="Bit error rate versus Eb/N0 on a log scale, with the current setting marked">
        {Array.from({ length: -LOGMIN + 1 }, (_, i) => -i).map((e) => (
          <g key={e}>
            <line x1={CM.l} x2={CW - CM.r} y1={cy(e)} y2={cy(e)} stroke="currentColor" className="text-line" strokeWidth={0.5} />
            {e % 2 === 0 && (
              <text x={CM.l - 4} y={cy(e) + 3} textAnchor="end" fontSize={8.5} fill="currentColor" className="text-muted">
                {e === 0 ? "1" : `1e${e}`}
              </text>
            )}
          </g>
        ))}
        {[0, 2, 4, 6, 8, 10, 12].map((d) => (
          <g key={d}>
            <line x1={cx(d)} x2={cx(d)} y1={CM.t} y2={CH - CM.b} stroke="currentColor" className="text-line" strokeWidth={0.5} />
            <text x={cx(d)} y={CH - CM.b + 12} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
              {d}
            </text>
          </g>
        ))}
        <text x={(CM.l + CW - CM.r) / 2} y={CH - 3} textAnchor="middle" fontSize={9} fill="currentColor" className="text-muted">
          Eb/N0 (dB)
        </text>
        <polyline points={berCurve} fill="none" stroke="var(--accent)" strokeWidth={2} />
        <circle cx={cx(db)} cy={cy(Math.max(LOGMIN, Math.log10(ber)))} r={5} fill="var(--accent)" stroke="#F0F0F0" strokeWidth={1.5}>
          <title>Theory</title>
        </circle>
        {sim.errors > 0 && (
          <rect
            x={cx(db) - 4}
            y={cy(Math.max(LOGMIN, Math.log10(sim.ber))) - 4}
            width={8}
            height={8}
            fill="none"
            stroke={PLUS}
            strokeWidth={2}
          >
            <title>Simulated</title>
          </rect>
        )}
        <text x={CW - CM.r - 4} y={CM.t + 10} textAnchor="end" fontSize={9} fill="currentColor" className="text-muted">
          ● theory  ▢ simulated
        </text>
      </svg>
    </WidgetFrame>
  );
}
