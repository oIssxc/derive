import { useState } from "react";
import { Coordinates, Mafs, Polygon, Text, Line } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";

type Form = "a2-x2" | "a2+x2" | "x2-a2";

const FORMS: Record<
  Form,
  {
    label: string;
    sub: string;
    identity: string;
    radical: string;
    range: string;
  }
> = {
  "a2-x2": {
    label: "√(a² − x²)",
    sub: "x = a\\sin\\theta",
    identity: "1-\\sin^2\\theta = \\cos^2\\theta",
    radical: "\\sqrt{a^2-x^2} = a\\cos\\theta",
    range: "-\\tfrac{\\pi}{2}\\le\\theta\\le\\tfrac{\\pi}{2}",
  },
  "a2+x2": {
    label: "√(a² + x²)",
    sub: "x = a\\tan\\theta",
    identity: "1+\\tan^2\\theta = \\sec^2\\theta",
    radical: "\\sqrt{a^2+x^2} = a\\sec\\theta",
    range: "-\\tfrac{\\pi}{2}<\\theta<\\tfrac{\\pi}{2}",
  },
  "x2-a2": {
    label: "√(x² − a²)",
    sub: "x = a\\sec\\theta",
    identity: "\\sec^2\\theta-1 = \\tan^2\\theta",
    radical: "\\sqrt{x^2-a^2} = a\\tan\\theta",
    range: "0\\le\\theta<\\tfrac{\\pi}{2}",
  },
};

/** The reference triangle behind each trig substitution, with θ adjustable. */
export default function TrigSubTriangle({
  form: form0 = "a2-x2" as Form,
}: {
  form?: Form;
}) {
  const [form, setForm] = useState<Form>(form0);
  const [deg, setDeg] = useState(35);
  const a = 2;
  const th = (deg * Math.PI) / 180;
  // Triangle with angle θ at the origin.
  let adj: number,
    opp: number,
    hyp: number,
    labels: { opp: string; adj: string; hyp: string };
  if (form === "a2-x2") {
    hyp = a;
    opp = a * Math.sin(th);
    adj = a * Math.cos(th);
    labels = { opp: "x", adj: "√(a²−x²)", hyp: "a" };
  } else if (form === "a2+x2") {
    adj = a;
    opp = a * Math.tan(th);
    hyp = a / Math.cos(th);
    labels = { opp: "x", adj: "a", hyp: "√(a²+x²)" };
  } else {
    adj = a;
    hyp = a / Math.cos(th);
    opp = a * Math.tan(th);
    labels = { opp: "√(x²−a²)", adj: "a", hyp: "x" };
  }
  const F = FORMS[form];
  const x =
    form === "a2-x2"
      ? a * Math.sin(th)
      : form === "a2+x2"
        ? a * Math.tan(th)
        : a / Math.cos(th);
  const S = Math.max(adj, opp) + 0.8;

  return (
    <WidgetFrame
      title="Trig substitution triangle"
      controls={
        <>
          <Segmented
            label="Radical"
            value={form}
            onChange={setForm}
            options={(Object.keys(FORMS) as Form[]).map((k) => ({
              value: k,
              label: FORMS[k].label,
            }))}
          />
          <Slider
            label="θ (degrees)"
            value={deg}
            min={5}
            max={75}
            onChange={setDeg}
            format={(v) => `${v}°`}
          />
        </>
      }
      caption={
        <div className="grid gap-1 text-sm sm:grid-cols-2">
          <span>
            Substitute <Tex tex={F.sub} />, <Tex tex={F.range} />
          </span>
          <span>
            Identity <Tex tex={F.identity} />
          </span>
          <span>
            So <Tex tex={F.radical} />
          </span>
          <span className="font-mono text-xs text-faint">
            a = 2, θ = {deg}°, x = {x.toFixed(3)}
          </span>
        </div>
      }
    >
      <Mafs
        height={260}
        viewBox={{ x: [-0.5, S + 0.5], y: [-0.6, S] }}
        preserveAspectRatio="contain"
        pan={false}
      >
        <Coordinates.Cartesian
          subdivisions={false}
          xAxis={{ lines: 1, labels: false }}
          yAxis={{ lines: 1, labels: false }}
        />
        <Polygon
          points={[
            [0, 0],
            [adj, 0],
            [adj, opp],
          ]}
          color="var(--accent)"
          fillOpacity={0.12}
          weight={2.5}
        />
        <Line.Segment
          point1={[adj - 0.18, 0]}
          point2={[adj - 0.18, 0.18]}
          color="#888"
          weight={1}
        />
        <Line.Segment
          point1={[adj - 0.18, 0.18]}
          point2={[adj, 0.18]}
          color="#888"
          weight={1}
        />
        <Text x={adj / 2} y={-0.25} color="#F0F0F0" size={15}>
          {labels.adj}
        </Text>
        <Text x={adj + 0.25} y={opp / 2} attach="e" color="#F0F0F0" size={15}>
          {labels.opp}
        </Text>
        <Text
          x={adj / 2 - 0.25}
          y={opp / 2 + 0.25}
          attach="nw"
          color="var(--accent)"
          size={15}
        >
          {labels.hyp}
        </Text>
        <Text x={0.55} y={0.18} color="#FFD38C" size={15}>
          θ
        </Text>
      </Mafs>
      <p className="sr-only">Hypotenuse {hyp.toFixed(2)}</p>
    </WidgetFrame>
  );
}
