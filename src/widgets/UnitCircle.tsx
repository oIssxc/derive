import { useState } from "react";
import { Circle, Coordinates, Line, Mafs, Point, Text, Vector } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Slider, WidgetFrame } from "./WidgetFrame";
import { exactTrig, normDeg, quadrant, radianTex, referenceAngle } from "./trig";

/** Unit circle: drag the angle and read (cos, sin), the reference angle, the quadrant and exact values at special angles. */
export default function UnitCircle({ angle = 30 }: { angle?: number }) {
  const [deg, setDeg] = useState(angle);
  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const ex = exactTrig(deg);
  const q = quadrant(deg);
  const ref = referenceAngle(deg);
  const n = (x: number) => (Math.abs(x) < 5e-4 ? "0" : x.toFixed(3));
  const arc = Array.from({ length: 41 }, (_, i) => {
    const u = (t * i) / 40;
    return [0.28 * Math.cos(u), 0.28 * Math.sin(u)] as [number, number];
  });

  return (
    <WidgetFrame
      title="Unit circle"
      controls={<Slider label="θ (degrees)" value={deg} min={-360} max={720} step={5} onChange={setDeg} format={(x) => `${x}°`} />}
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={`\\theta = ${deg}^\\circ = ${radianTex(deg)}\\ \\text{rad}\\quad(\\text{coterminal with } ${normDeg(deg)}^\\circ)`} />
          </p>
          <p>
            {ex ? (
              <Tex tex={`\\cos\\theta = ${ex.cos},\\quad \\sin\\theta = ${ex.sin},\\quad \\tan\\theta = ${ex.tan}`} />
            ) : (
              <Tex tex={`\\cos\\theta \\approx ${n(c)},\\quad \\sin\\theta \\approx ${n(s)},\\quad \\tan\\theta \\approx ${Math.abs(c) < 1e-9 ? "\\text{undefined}" : n(s / c)}`} />
            )}
          </p>
          <p className="text-muted">
            {q === 0 ? "The terminal side lies on an axis." : `Quadrant ${q}, reference angle ${ref}°.`} The point on the circle is (cos θ, sin θ): the
            orange leg is the cosine, the teal leg is the sine.
          </p>
        </div>
      }
    >
      <Mafs height={320} viewBox={{ x: [-1.4, 1.4], y: [-1.25, 1.25] }} preserveAspectRatio="contain" pan={false}>
        <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 0.5, labels: (x) => (Math.abs(x) <= 1 && x !== 0 ? `${x}` : "") }} yAxis={{ lines: 0.5, labels: (y) => (Math.abs(y) <= 1 && y !== 0 ? `${y}` : "") }} />
        <Circle center={[0, 0]} radius={1} color="var(--muted, #888)" fillOpacity={0} />
        {arc.slice(1).map((p, i) => (
          <Line.Segment key={i} point1={arc[i]!} point2={p} color="#F0F0F0" weight={1.5} />
        ))}
        <Line.Segment point1={[0, 0]} point2={[c, 0]} color="#FFB454" weight={3} />
        <Line.Segment point1={[c, 0]} point2={[c, s]} color="#5FF4D0" weight={3} />
        <Vector tip={[c, s]} color="var(--accent)" />
        <Point x={c} y={s} color="var(--accent)" />
        <Text x={c} y={s} attach={s >= 0 ? "n" : "s"} size={14}>
          ({n(c)}, {n(s)})
        </Text>
      </Mafs>
    </WidgetFrame>
  );
}
