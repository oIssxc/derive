import { useState } from "react";
import { Coordinates, Line, Mafs, Plot, Point } from "mafs";
import { Tex } from "@/components/math/Tex";
import { Segmented, Slider, WidgetFrame } from "./WidgetFrame";
import {
  type BodeKind,
  bandwidth,
  bodeAt,
  isSecondOrder,
  magAsymptote,
  phaseAsymptote,
  phaseBreaks,
  resonantPeak,
} from "./bode";

const X_MIN = -2;
const X_MAX = 2;
const DB_MIN = -60;
const DB_MAX = 30;

const TF: Record<BodeKind, string> = {
  lp1: "H(s) = \\dfrac{\\omega_c}{s + \\omega_c}",
  hp1: "H(s) = \\dfrac{s}{s + \\omega_c}",
  lp2: "H(s) = \\dfrac{\\omega_c^2}{s^2 + (\\omega_c/Q)s + \\omega_c^2}",
  hp2: "H(s) = \\dfrac{s^2}{s^2 + (\\omega_c/Q)s + \\omega_c^2}",
  bp2: "H(s) = \\dfrac{(\\omega_c/Q)s}{s^2 + (\\omega_c/Q)s + \\omega_c^2}",
};

const clampDb = (v: number) => Math.max(DB_MIN - 5, Math.min(DB_MAX + 5, v));
const fmt = (v: number) => (Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));

/**
 * Bode plot of a standard first- or second-order section: dB magnitude and phase against log10 ω,
 * with the straight-line asymptotes dashed. Sliders set the corner frequency ωc and (second order) Q.
 */
export default function BodeExplorer({
  kind: kind0 = "lp1",
  wc: wc0 = 1,
  Q: Q0 = 0.707,
}: {
  kind?: BodeKind;
  wc?: number;
  Q?: number;
}) {
  const [kind, setKind] = useState<BodeKind>(kind0);
  const [lwc, setLwc] = useState(Math.log10(wc0));
  const [lq, setLq] = useState(Math.log10(Q0));
  const [probe, setProbe] = useState(Math.log10(wc0));
  const wc = 10 ** lwc;
  const Q = 10 ** lq;
  const second = isSecondOrder(kind);

  const dbAt = (x: number) => clampDb(bodeAt(kind, wc, Q, 10 ** x).db);
  const phAt = (x: number) => bodeAt(kind, wc, Q, 10 ** x).phase;

  // Asymptote breakpoints in log-frequency (magnitude bends only at wc; phase at its two breaks).
  const xc = lwc;
  const magPts: [number, number][] = [X_MIN, Math.min(Math.max(xc, X_MIN), X_MAX), X_MAX].map((x) => [
    x,
    clampDb(magAsymptote(kind, wc, Q, x)),
  ]);
  const [pb1, pb2] = phaseBreaks(kind, wc, Q);
  const phPts: [number, number][] = [X_MIN, Math.max(X_MIN, Math.min(pb1, X_MAX)), Math.max(X_MIN, Math.min(pb2, X_MAX)), X_MAX].map(
    (x) => [x, phaseAsymptote(kind, wc, Q, x)],
  );

  const p = bodeAt(kind, wc, Q, 10 ** probe);
  const peak = resonantPeak(Q);

  return (
    <WidgetFrame
      title="Bode explorer"
      controls={
        <>
          <Segmented
            label="Section"
            value={kind}
            onChange={setKind}
            options={[
              { value: "lp1", label: "1st LP" },
              { value: "hp1", label: "1st HP" },
              { value: "lp2", label: "2nd LP" },
              { value: "hp2", label: "2nd HP" },
              { value: "bp2", label: "2nd BP" },
            ]}
          />
          <Slider label={<Tex tex="\omega_c" />} value={lwc} min={-1} max={1} step={0.01} onChange={setLwc} format={(v) => fmt(10 ** v)} />
          {second && <Slider label={<Tex tex="Q" />} value={lq} min={-0.7} max={1} step={0.01} onChange={setLq} format={(v) => fmt(10 ** v)} />}
          <Slider label={<Tex tex="\text{probe } \omega" />} value={probe} min={X_MIN} max={X_MAX} step={0.01} onChange={setProbe} format={(v) => fmt(10 ** v)} />
        </>
      }
      caption={
        <div className="space-y-1 text-sm">
          <p>
            <Tex tex={TF[kind]} />
            <span className="ml-3">
              <Tex tex={`\\omega_c = ${fmt(wc)}${second ? `,\\ Q = ${fmt(Q)},\\ \\zeta = ${fmt(1 / (2 * Q))}` : ""}`} />
            </span>
          </p>
          <p>
            <Tex
              tex={`\\text{at } \\omega = ${fmt(10 ** probe)}:\\quad \\lvert H\\rvert = ${p.mag.toFixed(3)} = ${p.db.toFixed(1)}\\ \\text{dB},\\quad \\angle H = ${p.phase.toFixed(1)}^\\circ`}
            />
          </p>
          {(kind === "lp2" || kind === "hp2") && (
            <p>
              {peak.exists ? (
                <Tex tex={`\\text{resonant peak } ${peak.db.toFixed(1)}\\ \\text{dB};\\ \\text{at } \\omega_c \\text{ the gain is } Q = ${(20 * Math.log10(Q)).toFixed(1)}\\ \\text{dB}`} />
              ) : (
                <span>No resonant peak: Q is at most 1/√2 (Q = 0.707 is the maximally flat Butterworth case).</span>
              )}
            </p>
          )}
          {kind === "bp2" && <Tex tex={`\\text{3 dB bandwidth } \\omega_c/Q = ${fmt(bandwidth(wc, Q))}\\ \\text{rad/s}`} />}
          <p className="text-muted">
            Horizontal axis: <Tex tex="\log_{10}\omega" /> (−2 to 2 means 0.01 to 100 rad/s). Solid: exact. Dashed: straight-line
            asymptotes, with slopes of ±20 dB/decade per order. The first-order phase asymptote bends a decade either side of
            the corner; for second order it is drawn between <Tex tex="10^{\pm\zeta}\omega_c" />. Raise Q and watch the exact
            curve pull away from the asymptotes near the corner.
          </p>
        </div>
      }
    >
      <div className="grid gap-3">
        <Mafs height={220} viewBox={{ x: [X_MIN, X_MAX], y: [DB_MIN, DB_MAX], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: 20 }} />
          <Line.Segment point1={[X_MIN, -3]} point2={[X_MAX, -3]} color="#9A9A9A" opacity={0.35} style="dashed" weight={1} />
          {magPts.slice(1).map((pt, i) => (
            <Line.Segment key={i} point1={magPts[i] ?? pt} point2={pt} color="#FFD38C" style="dashed" weight={2} />
          ))}
          <Plot.OfX y={dbAt} domain={[X_MIN, X_MAX]} color="var(--accent)" weight={3} minSamplingDepth={10} />
          <Line.Segment point1={[probe, DB_MIN]} point2={[probe, DB_MAX]} color="#9A9A9A" opacity={0.5} weight={1} />
          <Point x={probe} y={clampDb(p.db)} color="var(--accent)" />
        </Mafs>
        <Mafs height={180} viewBox={{ x: [X_MIN, X_MAX], y: [-200, 200], padding: 0 }} preserveAspectRatio={false} pan={false}>
          <Coordinates.Cartesian subdivisions={false} xAxis={{ lines: 1 }} yAxis={{ lines: 45 }} />
          {phPts.slice(1).map((pt, i) => (
            <Line.Segment key={i} point1={phPts[i] ?? pt} point2={pt} color="#FFD38C" style="dashed" weight={2} />
          ))}
          <Plot.OfX y={phAt} domain={[X_MIN, X_MAX]} color="#5FF4D0" weight={3} minSamplingDepth={10} />
          <Line.Segment point1={[probe, -200]} point2={[probe, 200]} color="#9A9A9A" opacity={0.5} weight={1} />
          <Point x={probe} y={p.phase} color="#5FF4D0" />
        </Mafs>
      </div>
    </WidgetFrame>
  );
}
