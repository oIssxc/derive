import { useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { conicR } from "./curves";

/** r = ed / (1 + e cos θ): one equation for every conic, with the focus at the origin and directrix x = d. */
export default function ConicExplorer() {
  const [e, setE] = useState(0.6);
  const [d, setD] = useState(2);
  const r = conicR(e, d);
  const kind = e < 1e-9 ? "circle" : e < 1 ? "ellipse" : Math.abs(e - 1) < 1e-9 ? "parabola" : "hyperbola";
  // Plot only where r > 0 (one branch for a hyperbola).
  const lim = e >= 1 ? Math.acos(-1 / e) - 0.02 : Math.PI;
  const a = e < 1 ? (e * d) / (1 - e * e) : NaN;

  return (
    <WidgetFrame
      title="Conics from eccentricity"
      controls={
        <>
          <Slider label="Eccentricity e" value={e} min={0.05} max={2} step={0.05} onChange={setE} format={(x) => x.toFixed(2)} />
          <Slider label="Directrix d" value={d} min={0.5} max={4} step={0.1} onChange={setD} format={(x) => x.toFixed(1)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`r = \\frac{ed}{1 + e\\cos\\theta} = \\frac{${(e * d).toFixed(2)}}{1 + ${e.toFixed(2)}\\cos\\theta}\\quad\\Rightarrow\\quad \\text{${kind}}${e < 1 ? `,\\ a = ${a.toFixed(2)}` : ""}`} />
          </p>
          <p className="text-muted">
            Every point on the curve is <Tex tex="e" /> times as far from the focus (white dot, at the origin) as from the directrix
            (dashed line <Tex tex="x = d" />). <Tex tex="e < 1" /> gives an ellipse (a planet or satellite orbit, with the Sun or Earth at
            the focus), <Tex tex="e = 1" /> a parabola (the shape of a dish antenna, which sends rays from the focus out parallel), and{" "}
            <Tex tex="e > 1" /> a hyperbola (a spacecraft flying past a planet).
          </p>
        </div>
      }
    >
      <Mafs height={320} viewBox={{ x: [-9, 5], y: [-5, 5] }} pan={false}>
        <Coordinates.Cartesian subdivisions={false} />
        <Plot.Parametric xy={(t) => [r(t) * Math.cos(t), r(t) * Math.sin(t)]} domain={[-lim, lim]} color="var(--accent)" weight={2.5} />
        <Line.ThroughPoints point1={[d, 0]} point2={[d, 1]} color="#888" style="dashed" />
        <Point x={0} y={0} color="#F0F0F0" />
      </Mafs>
    </WidgetFrame>
  );
}
