import { useState } from "react";
import { Circle, Coordinates, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import { circleIntegrals, diskIntegral, divCurl, type Field } from "./multivar";

type Preset = { key: string; label: string; F: Field; tex: string };
const PRESETS: Preset[] = [
  { key: "rotation", label: "Rotation", F: (x, y) => [-y, x], tex: "\\langle -y,\\ x \\rangle" },
  { key: "source", label: "Source", F: (x, y) => [x, y], tex: "\\langle x,\\ y \\rangle" },
  { key: "shear", label: "Shear", F: (_x, y) => [y, 0], tex: "\\langle y,\\ 0 \\rangle" },
  { key: "gradient", label: "Gradient of xy", F: (x, y) => [y, x], tex: "\\nabla(xy) = \\langle y,\\ x \\rangle" },
  { key: "wire", label: "Wire (B field)", F: (x, y) => { const r2 = Math.max(x * x + y * y, 0.04); return [-y / r2, x / r2]; }, tex: "\\frac{\\langle -y,\\ x \\rangle}{x^2 + y^2}" },
];

/** A 2D vector field with a movable circle: divergence and curl at the center, circulation and flux around the circle (Green's theorem). */
export default function VectorField2D({ preset = "rotation" }: { preset?: string }) {
  const [key, setKey] = useState(PRESETS.some((p) => p.key === preset) ? preset : "rotation");
  const P = PRESETS.find((p) => p.key === key)!;
  const [cx, setCx] = useState(1);
  const [cy, setCy] = useState(0.5);
  const [r, setR] = useState(1);
  const { div, curl } = divCurl(P.F, cx, cy);
  const { circulation, flux } = circleIntegrals(P.F, cx, cy, r);
  const enclosesWire = key === "wire" && Math.hypot(cx, cy) < r;
  const curlInt = diskIntegral((x, y) => divCurl(P.F, x, y).curl, cx, cy, r, 60, 120);
  const divInt = diskIntegral((x, y) => divCurl(P.F, x, y).div, cx, cy, r, 60, 120);
  const f = (v: number) => (Math.abs(v) < 5e-3 ? "0" : v.toFixed(2));

  return (
    <WidgetFrame
      title="Vector field"
      controls={
        <>
          <Segmented label="Field" value={key} onChange={setKey} options={PRESETS.map((p) => ({ value: p.key, label: p.label }))} />
          <Slider label="center x" value={cx} min={-3} max={3} step={0.1} onChange={setCx} format={f} />
          <Slider label="center y" value={cy} min={-3} max={3} step={0.1} onChange={setCy} format={f} />
          <Slider label="radius" value={r} min={0.2} max={2.5} step={0.05} onChange={setR} format={f} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`\\mathbf F = ${P.tex},\\quad \\text{at the center: div} = ${f(div)},\\ \\text{curl} = ${f(curl)}`} />
          </p>
          <p>
            <Tex tex={`\\oint_C \\mathbf F\\cdot d\\mathbf r = ${f(circulation)}\\quad\\text{vs}\\quad \\iint_D \\text{curl}\\,dA = ${f(curlInt)}`} />
          </p>
          <p>
            <Tex tex={`\\oint_C \\mathbf F\\cdot \\mathbf n\\,ds = ${f(flux)}\\quad\\text{vs}\\quad \\iint_D \\text{div}\\,dA = ${f(divInt)}`} />
          </p>
          <p className="text-muted">
            {enclosesWire
              ? "The circle encloses the wire, where the field blows up: circulation is 2π no matter the radius, but the curl is 0 everywhere else. Green's theorem needs F smooth on the whole disk."
              : "Green's theorem: the circulation equals the total curl inside, and the outward flux equals the total divergence inside."}
          </p>
        </div>
      }
    >
      <Mafs height={320} viewBox={{ x: [-3.5, 3.5], y: [-3.5, 3.5] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ labels: (x) => (Math.abs(x) <= 3 ? `${x}` : "") }} />
        <Plot.VectorField
          xy={([x, y]) => {
            const [u, v] = P.F(x, y);
            const m = Math.hypot(u, v);
            const s = m > 0 ? Math.min(0.5, 0.3 + 0.08 * m) / m : 0;
            return [u * s, v * s];
          }}
          step={0.7}
          color="var(--accent)"
        />
        <Circle center={[cx, cy]} radius={r} color="#FFD38C" fillOpacity={0.08} />
        <Point x={cx} y={cy} color="#FFD38C" />
      </Mafs>
    </WidgetFrame>
  );
}
