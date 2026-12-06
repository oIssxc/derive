import { useState } from "react";
import { Coordinates, Mafs, Plot, Line, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

type Kind = "type1" | "type2";

/**
 * ∫ 1/x^p over [1, t] (type 1, t → ∞) or [t, 1] (type 2, t → 0⁺).
 * The finite area converges exactly when p > 1 (type 1) or p < 1 (type 2).
 */
export default function ImproperExplorer({
  kind: kind0 = "type1" as Kind,
  p: p0 = 2,
}: {
  kind?: Kind;
  p?: number;
}) {
  const [kind, setKind] = useState<Kind>(kind0);
  const [p, setP] = useState(p0);
  const [logT, setLogT] = useState(kind0 === "type1" ? 1 : -1);
  const f = (x: number) => Math.pow(x, -p);
  const t =
    kind === "type1"
      ? Math.pow(10, Math.max(0.01, logT))
      : Math.pow(10, Math.min(-0.01, logT));
  const area = kind === "type1" ? integral(p, 1, t) : integral(p, t, 1);
  const converges = kind === "type1" ? p > 1 : p < 1;
  const limit = converges
    ? kind === "type1"
      ? 1 / (p - 1)
      : 1 / (1 - p)
    : Infinity;
  const lo = kind === "type1" ? 1 : t;
  const hi = kind === "type1" ? t : 1;

  return (
    <WidgetFrame
      title="Improper integrals"
      controls={
        <>
          <Segmented
            label="Type"
            value={kind}
            onChange={(k) => {
              setKind(k);
              setLogT(k === "type1" ? 1 : -1);
            }}
            options={[
              { value: "type1", label: "Infinite interval" },
              { value: "type2", label: "Infinite integrand" },
            ]}
          />
          <Slider
            label="Power p"
            value={p}
            min={0.2}
            max={3}
            step={0.05}
            onChange={setP}
            format={(v) => v.toFixed(2)}
          />
          {kind === "type1" ? (
            <Slider
              label="Upper limit t"
              value={logT}
              min={0.05}
              max={4}
              step={0.05}
              onChange={setLogT}
              format={() => t.toFixed(t < 100 ? 2 : 0)}
            />
          ) : (
            <Slider
              label="Lower limit t"
              value={-logT}
              min={0.05}
              max={4}
              step={0.05}
              onChange={(v) => setLogT(-v)}
              format={() => t.toExponential(1)}
            />
          )}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <Tex
            tex={`\\int_{${kind === "type1" ? "1" : fmtT(t)}}^{${kind === "type1" ? fmtT(t) : "1"}} \\frac{dx}{x^{${p.toFixed(2)}}} = ${area.toFixed(4)}`}
          />
          <p className={converges ? "text-mint" : "text-pink"}>
            {converges ? (
              <>
                Converges: the area approaches{" "}
                <Tex
                  tex={`\\tfrac{1}{${kind === "type1" ? "p-1" : "1-p"}} = ${limit.toFixed(4)}`}
                />{" "}
                as <Tex tex={kind === "type1" ? "t\\to\\infty" : "t\\to 0^+"} />
                .
              </>
            ) : (
              <>
                Diverges: the area grows without bound as{" "}
                <Tex tex={kind === "type1" ? "t\\to\\infty" : "t\\to 0^+"} />.
                Drag t and watch it keep climbing.
              </>
            )}
          </p>
        </div>
      }
    >
      <Mafs
        height={280}
        viewBox={
          kind === "type1"
            ? { x: [0, 12], y: [-0.2, 1.6] }
            : { x: [-0.1, 1.6], y: [-0.5, 12] }
        }
        preserveAspectRatio={false}
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        <Polygon
          points={areaPolygon(
            f,
            lo,
            Math.min(hi, kind === "type1" ? 12 : 1),
            40,
          )}
          color="var(--accent)"
          fillOpacity={0.22}
          strokeOpacity={0}
        />
        <Plot.OfX
          y={(x) => (x > 0 ? f(x) : NaN)}
          color="#F0F0F0"
          weight={2.5}
        />
        {kind === "type1" && t <= 12 && (
          <Line.Segment
            point1={[t, 0]}
            point2={[t, f(t)]}
            color="var(--accent)"
          />
        )}
      </Mafs>
    </WidgetFrame>
  );
}

/** Closed polygon under y = min(f(x), cap) on [a, b], sampled densely (log-spaced near a small a). */
function areaPolygon(
  f: (x: number) => number,
  a: number,
  b: number,
  cap: number,
): [number, number][] {
  const n = 160;
  const pts: [number, number][] = [[a, 0]];
  const logScale = a > 0 && b / a > 20;
  for (let i = 0; i <= n; i++) {
    const x = logScale ? a * Math.pow(b / a, i / n) : a + ((b - a) * i) / n;
    pts.push([x, Math.min(f(x), cap)]);
  }
  pts.push([b, 0]);
  return pts;
}

function integral(p: number, a: number, b: number): number {
  if (Math.abs(p - 1) < 1e-9) return Math.log(b) - Math.log(a);
  return (Math.pow(b, 1 - p) - Math.pow(a, 1 - p)) / (1 - p);
}

function fmtT(t: number): string {
  return t >= 1
    ? t.toFixed(t < 100 ? 1 : 0)
    : t.toExponential(1).replace("e", "\\times10^{") + "}";
}
