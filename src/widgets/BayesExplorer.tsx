import { useMemo, useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { bayes, roundCounts } from "./prob";

/**
 * Bayes' rule with natural frequencies: 1000 cases split by condition and test
 * result, shown as an icon array and a frequency tree, with P(D|+) and P(D|-).
 */
type Preset = "medical" | "defect" | "spam";

const PRESETS: Record<
  Preset,
  {
    label: string;
    prev: number;
    sens: number;
    spec: number;
    /** names: condition present / absent, test positive / negative */
    yes: string;
    no: string;
    pos: string;
    neg: string;
    unit: string;
  }
> = {
  medical: { label: "Rare disease", prev: 0.01, sens: 0.9, spec: 0.91, yes: "disease", no: "healthy", pos: "test +", neg: "test −", unit: "patients" },
  defect: { label: "Chip tester", prev: 0.02, sens: 0.98, spec: 0.95, yes: "defective die", no: "good die", pos: "flagged", neg: "passed", unit: "dies" },
  spam: { label: "Spam filter", prev: 0.4, sens: 0.96, spec: 0.995, yes: "spam", no: "legit mail", pos: "flagged", neg: "to inbox", unit: "emails" },
};

const ACC = "var(--accent)";
const OTHER = "#e8a33d";
const COLS = 40;
const ROWS = 25;
const CELL = 10;

function pct(x: number, d = 1) {
  return `${(100 * x).toFixed(d)}%`;
}
function n1(x: number) {
  return Number.isInteger(Math.round(x * 10) / 10) ? Math.round(x).toString() : x.toFixed(1);
}

export default function BayesExplorer({ preset: preset0 = "medical" }: { preset?: Preset }) {
  const [preset, setPreset] = useState<Preset>(preset0);
  const P0 = PRESETS[preset0];
  const [prev, setPrev] = useState(P0.prev);
  const [sens, setSens] = useState(P0.sens);
  const [spec, setSpec] = useState(P0.spec);
  const P = PRESETS[preset];

  const choose = (p: Preset) => {
    setPreset(p);
    setPrev(PRESETS[p].prev);
    setSens(PRESETS[p].sens);
    setSpec(PRESETS[p].spec);
  };

  const r = bayes(prev, sens, spec, 1000);
  const c = roundCounts(r, 1000);

  // Icon array: condition present = circle, absent = square; tested positive = filled, negative = hollow.
  const icons = useMemo(() => {
    const kinds: ("tp" | "fn" | "fp" | "tn")[] = [];
    for (let i = 0; i < c.tp; i++) kinds.push("tp");
    for (let i = 0; i < c.fn; i++) kinds.push("fn");
    for (let i = 0; i < c.fp; i++) kinds.push("fp");
    for (let i = 0; i < c.tn; i++) kinds.push("tn");
    return kinds.map((k, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const cx = col * CELL + CELL / 2;
      const cy = row * CELL + CELL / 2;
      const key = i;
      if (k === "tp") return <circle key={key} cx={cx} cy={cy} r={3.6} fill={ACC} />;
      if (k === "fn") return <circle key={key} cx={cx} cy={cy} r={3.1} fill="none" stroke={ACC} strokeWidth={1.2} />;
      if (k === "fp") return <rect key={key} x={cx - 3.4} y={cy - 3.4} width={6.8} height={6.8} fill={OTHER} />;
      return <rect key={key} x={cx - 3} y={cy - 3} width={6} height={6} fill="none" stroke="currentColor" strokeOpacity={0.35} strokeWidth={1} />;
    });
  }, [c.tp, c.fn, c.fp, c.tn]);

  const nD = 1000 * prev;
  const nH = 1000 - nD;

  return (
    <WidgetFrame
      title="Bayes with natural frequencies"
      controls={
        <>
          <Segmented
            label="Scenario"
            value={preset}
            onChange={choose}
            options={(Object.keys(PRESETS) as Preset[]).map((p) => ({ value: p, label: PRESETS[p].label }))}
          />
          <Slider label="Prevalence P(D)" value={prev} min={0.001} max={0.6} step={0.001} onChange={setPrev} format={(v) => pct(v)} />
          <Slider label="Sensitivity P(+|D)" value={sens} min={0.5} max={1} step={0.001} onChange={setSens} format={(v) => pct(v)} />
          <Slider label="Specificity P(−|not D)" value={spec} min={0.5} max={1} step={0.001} onChange={setSpec} format={(v) => pct(v)} />
        </>
      }
      caption={
        <>
          Start with the rare-disease preset: even a fairly accurate test gives mostly false alarms, because the few true cases are
          swamped by false positives from the large healthy group. Raise the prevalence and watch P(D|+) climb; raise the specificity
          and watch the orange squares vanish.
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <svg
            viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`}
            className="h-auto w-full text-ink"
            role="img"
            aria-label={`Icon array of 1000 ${P.unit}: ${c.tp} ${P.yes} and ${P.pos}, ${c.fn} ${P.yes} and ${P.neg}, ${c.fp} ${P.no} and ${P.pos}, ${c.tn} ${P.no} and ${P.neg}`}
          >
            {icons}
          </svg>
          <ul className="mt-2 grid grid-cols-1 gap-1 text-xs text-muted sm:grid-cols-2">
            <li className="flex items-center gap-1.5">
              <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="4.5" fill={ACC} /></svg>
              {P.yes}, {P.pos} (true +): <b className="font-mono text-ink">{c.tp}</b>
            </li>
            <li className="flex items-center gap-1.5">
              <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="4" fill="none" stroke={ACC} strokeWidth="1.5" /></svg>
              {P.yes}, {P.neg} (false −): <b className="font-mono text-ink">{c.fn}</b>
            </li>
            <li className="flex items-center gap-1.5">
              <svg width="12" height="12" aria-hidden><rect x="1.5" y="1.5" width="9" height="9" fill={OTHER} /></svg>
              {P.no}, {P.pos} (false +): <b className="font-mono text-ink">{c.fp}</b>
            </li>
            <li className="flex items-center gap-1.5">
              <svg width="12" height="12" aria-hidden className="text-ink"><rect x="2" y="2" width="8" height="8" fill="none" stroke="currentColor" strokeOpacity="0.5" /></svg>
              {P.no}, {P.neg} (true −): <b className="font-mono text-ink">{c.tn}</b>
            </li>
          </ul>
          <p className="mt-1 text-xs text-muted">Circles have the condition, squares do not; filled icons tested positive.</p>
        </div>

        <div className="space-y-3 text-sm">
          <div className="rounded-xl border border-line p-3 font-mono text-xs leading-relaxed text-ink" aria-label="Frequency tree">
            <div>1000 {P.unit}</div>
            <div className="pl-3">
              ├─ {n1(nD)} {P.yes}
              <div className="pl-5">
                ├─ {n1(r.tp)} {P.pos}
                <br />
                └─ {n1(r.fn)} {P.neg}
              </div>
              └─ {n1(nH)} {P.no}
              <div className="pl-5">
                ├─ {n1(r.fp)} {P.pos}
                <br />
                └─ {n1(r.tn)} {P.neg}
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-line p-3">
            <div className="text-xs text-muted">Chance of {P.yes} given {P.pos}</div>
            <Tex tex={`P(D\\mid +) = \\frac{${n1(r.tp)}}{${n1(r.tp)} + ${n1(r.fp)}} = ${pct(r.postPos, 2).replace("%", "\\%")}`} />
          </div>
          <div className="rounded-xl border border-line p-3">
            <div className="text-xs text-muted">Chance of {P.yes} given {P.neg}</div>
            <Tex tex={`P(D\\mid -) = \\frac{${n1(r.fn)}}{${n1(r.fn)} + ${n1(r.tn)}} = ${pct(r.postNeg, 3).replace("%", "\\%")}`} />
          </div>
          <div className="text-xs text-muted">
            Share of all {P.unit} that test positive: <span className="font-mono text-ink">{pct(r.pPos, 2)}</span>
          </div>
        </div>
      </div>
    </WidgetFrame>
  );
}
