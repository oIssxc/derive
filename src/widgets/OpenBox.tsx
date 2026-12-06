import { useState } from "react";
import { Coordinates, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";

/**
 * Optimization: cut squares of side x from the corners of a square sheet (side s) and fold up
 * the sides. V(x) = x(s − 2x)², maximized at x = s/6.
 */
export default function OpenBox({ side = 12 }: { side?: number }) {
  const s = side;
  const [x, setX] = useState(1);
  const V = (t: number) => t * (s - 2 * t) ** 2;
  const best = s / 6;
  const vmax = V(best);
  const scale = 200 / s;
  const cut = x * scale;
  const W = s * scale;

  return (
    <WidgetFrame
      title="Optimization: the open box"
      controls={
        <Slider
          label="Cut size x"
          value={x}
          min={0.05}
          max={s / 2 - 0.05}
          step={0.01}
          onChange={setX}
          format={(v) => v.toFixed(2)}
        />
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex
              tex={`V(x) = x(${s} - 2x)^2,\\qquad V'(x) = (${s} - 2x)(${s} - 6x)`}
            />
          </p>
          <p>
            <Tex tex={`V(${x.toFixed(2)}) = ${V(x).toFixed(2)}`} /> · the
            maximum is{" "}
            <Tex tex={`V(${best.toFixed(2)}) = ${vmax.toFixed(2)}`} /> at{" "}
            <Tex tex={`x = \\tfrac{${s}}{6}`} />.
          </p>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <svg
          viewBox="-10 -10 220 220"
          className="w-full"
          role="img"
          aria-label="Square sheet with corners cut"
        >
          <rect
            x={0}
            y={0}
            width={W}
            height={W}
            fill="#FFD38C"
            fillOpacity={0.12}
            stroke="#FFD38C"
          />
          {[
            [0, 0],
            [W - cut, 0],
            [0, W - cut],
            [W - cut, W - cut],
          ].map(([cx, cy]) => (
            <rect
              key={`${cx}-${cy}`}
              x={cx}
              y={cy}
              width={cut}
              height={cut}
              fill="#F79BD3"
              fillOpacity={0.55}
            />
          ))}
          <rect
            x={cut}
            y={cut}
            width={W - 2 * cut}
            height={W - 2 * cut}
            fill="none"
            stroke="#5FF4D0"
            strokeDasharray="5 4"
          />
          <text
            x={cut / 2}
            y={cut + 14}
            fontSize={11}
            fill="currentColor"
            textAnchor="middle"
          >
            x
          </text>
        </svg>
        <Mafs
          height={220}
          viewBox={{ x: [0, s / 2], y: [0, vmax * 1.15], padding: 0 }}
          preserveAspectRatio={false}
          pan={false}
        >
          <Coordinates.Cartesian
            subdivisions={false}
            xAxis={{ lines: 1 }}
            yAxis={{ lines: Math.pow(10, Math.floor(Math.log10(vmax))) }}
          />
          <Plot.OfX y={V} domain={[0, s / 2]} color="#F0F0F0" weight={2.4} />
          <Point x={best} y={vmax} color="#FFD38C" />
          <Point x={x} y={V(x)} color="#5FF4D0" />
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
