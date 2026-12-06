import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Point, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { centroid, regionFor, type RegionId } from "./centroid";

const IDS: RegionId[] = ["lens", "sqrt", "cap", "semicircle", "decay"];

/** A uniform plate between two curves, balanced on its centroid, with the Pappus volume. */
export default function CentroidExplorer({ region: r0 = "sqrt" as RegionId }: { region?: RegionId }) {
  const [id, setId] = useState<RegionId>(r0);
  const [b, setB] = useState(3);
  const r = useMemo(() => regionFor(id, b), [id, b]);
  const c = useMemo(() => centroid(r), [r]);

  const poly = useMemo(() => {
    const top: [number, number][] = [];
    const bot: [number, number][] = [];
    for (let i = 0; i <= 120; i++) {
      const x = r.a + ((r.b - r.a) * i) / 120;
      top.push([x, r.top(x)]);
      bot.push([x, r.bottom(x)]);
    }
    return [...top, ...bot.reverse()];
  }, [r]);

  const pad = (r.b - r.a) * 0.15 + 0.2;
  const ymax = Math.max(...poly.map((p) => p[1])) * 1.15 + 0.2;
  const ymin = -ymax * 0.25;
  const V = 2 * Math.PI * c.ybar * c.A;

  return (
    <WidgetFrame
      title="Centroid: where a plate balances"
      controls={
        <>
          <Segmented label="Region" value={id} onChange={setId} options={IDS.map((v) => ({ value: v, label: regionFor(v).label }))} />
          {id === "decay" && <Slider label="Right end b" value={b} min={0.5} max={6} step={0.1} onChange={setB} format={(x) => x.toFixed(1)} />}
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`${r.tex}:\\quad A \\approx ${c.A.toFixed(4)},\\quad (\\bar x, \\bar y) \\approx (${c.xbar.toFixed(3)},\\ ${c.ybar.toFixed(3)})`} />
          </p>
          <p>
            <Tex tex={`\\text{Pappus: } V_{x\\text{-axis}} = 2\\pi\\bar y A \\approx ${V.toFixed(4)}`} />
          </p>
          <p className="text-muted">
            The dot is the centroid: a thin plate of this shape balances on a pin there. The triangle shows it balancing
            on the line <Tex tex="x = \bar x" />. Spinning the plate around the x-axis sweeps the centroid around a circle of
            length <Tex tex="2\pi\bar y" />, and Pappus says the volume is that distance times the area.
          </p>
        </div>
      }
    >
      <Mafs height={280} viewBox={{ x: [r.a - pad, r.b + pad], y: [ymin, ymax], padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        <Polygon points={poly} color="var(--accent)" fillOpacity={0.3} weight={2} />
        <Line.Segment point1={[c.xbar, ymin]} point2={[c.xbar, ymax]} color="#888" style="dashed" />
        <Polygon
          points={[
            [c.xbar, 0],
            [c.xbar - (r.b - r.a) * 0.04, ymin * 0.8],
            [c.xbar + (r.b - r.a) * 0.04, ymin * 0.8],
          ]}
          color="#FFB36B"
          fillOpacity={0.8}
        />
        <Point x={c.xbar} y={c.ybar} color="#F0F0F0" />
      </Mafs>
    </WidgetFrame>
  );
}
