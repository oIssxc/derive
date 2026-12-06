import { useMemo, useState } from "react";
import { Coordinates, Line, Mafs, Point, Polygon } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { PLATES, centerOfPressure, centroidForce, plateForce, type PlateShape } from "./hydro";

/**
 * A vertical plate under water, cut into horizontal strips shaded by
 * pressure. Shows the strip integral, the centroid shortcut and the
 * center of pressure.
 */
export default function SubmergedPlate({ shape: shape0 = "rectangle" as PlateShape }: { shape?: PlateShape }) {
  const [shape, setShape] = useState<PlateShape>(shape0);
  const [d, setD] = useState(0);
  const [n, setN] = useState(8);
  const p = PLATES[shape];
  const F = plateForce(p, d);
  const Fc = centroidForce(p, d);
  const hcp = centerOfPressure(p, d);
  const maxDepth = 3 + p.H;

  const strips = useMemo(() => {
    const out: { pts: [number, number][]; depth: number }[] = [];
    for (let i = 0; i < n; i++) {
      const h0 = (i * p.H) / n;
      const h1 = ((i + 1) * p.H) / n;
      const w = p.w((h0 + h1) / 2);
      out.push({
        pts: [
          [-w / 2, -(d + h0)],
          [w / 2, -(d + h0)],
          [w / 2, -(d + h1)],
          [-w / 2, -(d + h1)],
        ],
        depth: d + (h0 + h1) / 2,
      });
    }
    return out;
  }, [p, d, n]);

  const outline = useMemo(() => {
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= 80; i++) {
      const h = (i * p.H) / 80;
      const w = p.w(h);
      left.push([-w / 2, -(d + h)]);
      right.push([w / 2, -(d + h)]);
    }
    return [...right, ...left.reverse()];
  }, [p, d]);

  const fmt = (x: number) => Math.round(x).toLocaleString("en-US").replace(/,/g, "{,}");

  return (
    <WidgetFrame
      title="Fluid force on a submerged plate"
      controls={
        <>
          <Segmented
            label="Plate"
            value={shape}
            onChange={setShape}
            options={(Object.keys(PLATES) as PlateShape[]).map((s) => ({ value: s, label: PLATES[s].label }))}
          />
          <Slider label="Top edge depth" value={d} min={0} max={3} step={0.1} onChange={setD} format={(x) => `${x.toFixed(1)} m`} />
          <Slider label="Strips" value={n} min={2} max={40} step={1} onChange={setN} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`F = \\int_0^{${p.H}} 9800\\,(${d.toFixed(1)} + h)\\,(${p.tex})\\,dh \\approx ${fmt(F)}\\ \\text{N}`}
            />
          </p>
          <p>
            <Tex tex={`\\rho g\\,\\bar h\\,A = 9800\\,(${(d + p.centroid).toFixed(3)})\\,(${p.area.toFixed(3)}) \\approx ${fmt(Fc)}\\ \\text{N}`} />
          </p>
          <p className="text-muted">
            Darker strips are deeper and feel more pressure. The white dot is the centroid; the orange dot is the
            center of pressure (depth {hcp.toFixed(3)} m), where a single force would have the same turning effect. It
            always sits below the centroid, and the gap shrinks as the plate sinks deeper.
          </p>
        </div>
      }
    >
      <Mafs height={300} viewBox={{ x: [-3, 3], y: [-(maxDepth + 0.3), 0.6], padding: 0 }} preserveAspectRatio={false} pan={false}>
        <Polygon points={[[-3, 0], [3, 0], [3, -(maxDepth + 1)], [-3, -(maxDepth + 1)]]} color="#3B82F6" fillOpacity={0.08} strokeOpacity={0} />
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: 1, labels: (y) => (y < 0 ? `${-y} m` : "") }} />
        <Line.Segment point1={[-3, 0]} point2={[3, 0]} color="#7ED6FF" weight={2} />
        {strips.map((s, i) => (
          <Polygon key={i} points={s.pts} color="var(--accent)" fillOpacity={0.1 + (0.75 * s.depth) / maxDepth} strokeOpacity={0.35} weight={1} />
        ))}
        <Polygon points={outline} color="#F0F0F0" fillOpacity={0} weight={2} />
        <Point x={0} y={-(d + p.centroid)} color="#F0F0F0" />
        <Point x={0} y={-hcp} color="#FFB36B" />
      </Mafs>
    </WidgetFrame>
  );
}
