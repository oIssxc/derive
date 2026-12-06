import { useState } from "react";
import { Coordinates, Mafs, Plot, Polygon, Text } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";

/**
 * Geometric picture of integration by parts: along a curve (u(t), v(t)),
 * the area "under" (∫ v du) plus the area "beside" (∫ u dv) fills the
 * rectangle difference u·v. Here u = t, v = t² + 0.5 for 0.5 ≤ t ≤ T.
 */
export default function IbpPicture() {
  const [T, setT] = useState(1.6);
  const t0 = 0.6;
  const u = (t: number) => t;
  const v = (t: number) => 0.4 * t * t + 0.4;
  const samples = (n = 40) =>
    Array.from({ length: n + 1 }, (_, i) => t0 + ((T - t0) * i) / n);
  const curve = samples().map((t) => [u(t), v(t)] as [number, number]);
  const under: [number, number][] = [[u(t0), 0], ...curve, [u(T), 0]];
  const beside: [number, number][] = [[0, v(t0)], ...curve, [0, v(T)]];
  const vdu = (T * T * T - t0 * t0 * t0) * (0.4 / 3) + 0.4 * (T - t0);
  const udv = 0.8 * ((T * T * T - t0 * t0 * t0) / 3);
  const uvT = u(T) * v(T);
  const uv0 = u(t0) * v(t0);

  return (
    <WidgetFrame
      title="Integration by parts as area"
      controls={
        <Slider
          label="End point"
          value={T}
          min={0.9}
          max={2.2}
          step={0.01}
          onChange={setT}
          format={(x) => x.toFixed(2)}
        />
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            The violet area is <Tex tex="\int v\,du" />, the mint area is{" "}
            <Tex tex="\int u\,dv" />. Together they fill the big rectangle minus
            the small one:
          </p>
          <Tex
            display
            tex={`\\underbrace{${udv.toFixed(3)}}_{\\int u\\,dv} + \\underbrace{${vdu.toFixed(3)}}_{\\int v\\,du} = \\underbrace{${uvT.toFixed(3)} - ${uv0.toFixed(3)}}_{uv\\,\\big|} `}
          />
          <p>
            Rearranged, that is the formula{" "}
            <Tex tex="\int u\,dv = uv - \int v\,du" />: one area is a rectangle
            minus the other.
          </p>
        </div>
      }
    >
      <Mafs
        height={280}
        viewBox={{ x: [-0.2, 2.5], y: [-0.2, 2.6] }}
        preserveAspectRatio="contain"
        pan={false}
      >
        <Coordinates.Cartesian subdivisions={false} />
        <Polygon points={under} color="#D38CFF" fillOpacity={0.25} weight={0} />
        <Polygon
          points={beside}
          color="#5FF4D0"
          fillOpacity={0.25}
          weight={0}
        />
        <Plot.Parametric
          t={[t0, T]}
          xy={(t) => [u(t), v(t)]}
          color="#F0F0F0"
          weight={2.5}
        />
        <Text x={2.35} y={-0.12} size={14} color="#AAAAAA">
          u
        </Text>
        <Text x={-0.12} y={2.45} size={14} color="#AAAAAA">
          v
        </Text>
      </Mafs>
    </WidgetFrame>
  );
}
