import { useState } from "react";
import { Tex } from "@/components/math/Tex";
import { Segmented, WidgetFrame } from "./WidgetFrame";
import {
  applyRowOp,
  classifySolution,
  echelonStatus,
  fTex,
  nextRowOp,
  parseFrac,
  rowOpTex,
  toFMatrix,
  type FMatrix,
  type RowOp,
} from "./linalg";

const PRESETS: Record<string, { label: string; rows: number[][]; cols: number; vars: string[]; story: string }> = {
  unique: {
    label: "Unique solution",
    rows: [[1, 1, 1, 6], [2, -1, 1, 3], [1, 2, -1, 2]],
    cols: 3,
    vars: ["x", "y", "z"],
    story: "Three planes meeting in a single point.",
  },
  circuit: {
    label: "Circuit (mesh currents)",
    rows: [[6, -2, 10], [-2, 5, 0]],
    cols: 2,
    vars: ["i_1", "i_2"],
    story: "Mesh equations for a two-loop circuit: a 10 V source, 4 Ω and 3 Ω loop resistors and a shared 2 Ω resistor.",
  },
  infinite: {
    label: "Free variable",
    rows: [[1, 2, -1, 1], [2, 4, 0, 6], [-1, -2, 3, 3]],
    cols: 3,
    vars: ["x", "y", "z"],
    story: "The third equation is a combination of the first two, so a line of solutions remains.",
  },
  none: {
    label: "Inconsistent",
    rows: [[1, -1, 2, 3], [2, -2, 5, 4], [3, -3, 7, 1]],
    cols: 3,
    vars: ["x", "y", "z"],
    story: "The equations contradict each other; elimination produces 0 = nonzero.",
  },
};

const btn = "cursor-pointer rounded-lg border border-line px-3 py-1 text-xs text-ink hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40";

function matTex(M: FMatrix, cols: number): string {
  const spec = "c".repeat(cols) + (M[0]!.length > cols ? "|" + "c".repeat(M[0]!.length - cols) : "");
  const body = M.map((r) => r.map(fTex).join(" & ")).join(" \\\\ ");
  return `\\left[\\begin{array}{${spec}} ${body} \\end{array}\\right]`;
}

/** Gauss-Jordan elimination by hand: apply row operations with exact fractions, ask for the next step, and read the solution off the RREF. */
export default function RowReducer({ preset = "unique" }: { preset?: string }) {
  const [key, setKey] = useState(PRESETS[preset] ? preset : "unique");
  const P = PRESETS[key]!;
  const [hist, setHist] = useState<{ M: FMatrix; op?: RowOp }[]>([{ M: toFMatrix(P.rows) }]);
  const [kind, setKind] = useState<"add" | "scale" | "swap">("add");
  const [i, setI] = useState("1");
  const [j, setJ] = useState("0");
  const [cText, setCText] = useState("-2");
  const [msg, setMsg] = useState<string | null>(null);
  const M = hist[hist.length - 1]!.M;
  const m = M.length;
  const status = echelonStatus(M, P.cols);
  const rows = [...Array(m).keys()].map((k) => ({ value: String(k), label: `R${k + 1}` }));

  const reset = (k: string) => {
    setKey(k);
    setHist([{ M: toFMatrix(PRESETS[k]!.rows) }]);
    setMsg(null);
  };
  const push = (op: RowOp) => {
    try {
      setHist([...hist, { M: applyRowOp(M, op), op }]);
      setMsg(null);
    } catch (err) {
      setMsg((err as Error).message);
    }
  };
  const apply = () => {
    const ii = Number(i);
    const jj = Number(j);
    if (kind === "swap") return ii === jj ? setMsg("pick two different rows") : push({ kind: "swap", i: ii, j: jj });
    const c = parseFrac(cText);
    if (!c) return setMsg("type a number like 3, -1/2 or 0.25");
    if (kind === "scale") return push({ kind: "scale", i: ii, c });
    if (ii === jj) return setMsg("add a multiple of a different row");
    push({ kind: "add", i: ii, j: jj, c });
  };
  const suggest = () => {
    const op = nextRowOp(M, P.cols);
    if (op) push(op);
  };

  let verdict = "";
  if (status.reduced) {
    const s = classifySolution(M, P.cols);
    if (s.kind === "none") verdict = "A row reads 0 = nonzero, so the system has no solution.";
    else if (s.kind === "unique") verdict = `Unique solution: ${P.vars.map((v, k) => `${v} = ${fTexPlain(M[k]![P.cols]!)}`).join(", ")}.`;
    else verdict = `Infinitely many solutions: free variable${s.free.length > 1 ? "s" : ""} ${s.free.map((k) => P.vars[k]).join(", ")}; each pivot variable is solved in terms of the free ones.`;
  }

  return (
    <WidgetFrame
      title="Row reducer"
      controls={
        <>
          <Segmented label="System" value={key} onChange={reset} options={Object.entries(PRESETS).map(([v, p]) => ({ value: v, label: p.label }))} />
          <Segmented label="Operation" value={kind} onChange={setKind} options={[{ value: "add", label: "Add multiple" }, { value: "scale", label: "Scale" }, { value: "swap", label: "Swap" }]} />
          <Segmented label={kind === "swap" ? "Swap row" : "Change row"} value={i} onChange={setI} options={rows} />
          {kind !== "scale" && <Segmented label={kind === "swap" ? "with row" : "using row"} value={j} onChange={setJ} options={rows} />}
          {kind !== "swap" && (
            <label className="flex items-center gap-3 text-sm">
              <span className="w-28 shrink-0 text-muted">{kind === "scale" ? "multiply by" : "multiple c"}</span>
              <input
                value={cText}
                onChange={(e) => setCText(e.target.value)}
                className="w-28 rounded-lg border border-line bg-transparent px-2 py-1 font-mono text-xs text-ink"
                aria-label="factor"
              />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={apply}>Apply</button>
            <button type="button" className={btn} onClick={suggest} disabled={status.reduced}>Do the next step for me</button>
            <button type="button" className={btn} onClick={() => setHist(hist.slice(0, -1))} disabled={hist.length < 2}>Undo</button>
            <button type="button" className={btn} onClick={() => reset(key)}>Reset</button>
          </div>
          {msg && <p className="text-xs text-[#FF7A90]">{msg}</p>}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>{P.story}</p>
          <p>
            Status: {status.reduced ? "reduced row echelon form ✓" : status.echelon ? "echelon form ✓ (keep going to reduce)" : "not yet in echelon form"}
          </p>
          {verdict && <p className="text-ink">{verdict}</p>}
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 overflow-x-auto py-2">
        <div data-testid="row-reducer-matrix" className="text-lg">
          <Tex tex={matTex(M, P.cols)} display />
        </div>
        {hist.length > 1 && (
          <ol className="w-full max-w-md space-y-0.5 text-xs text-muted">
            {hist.slice(1).map((h, k) => (
              <li key={k}>
                {k + 1}. <Tex tex={rowOpTex(h.op!)} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </WidgetFrame>
  );
}

function fTexPlain(f: { n: number; d: number }): string {
  return f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`;
}
