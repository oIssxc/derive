/** Periodic waveforms (period 1, peak 1) and their average / RMS values, for the RmsExplorer widget. */
import { approximate } from "./numeric";

export type Wave = "sine" | "square" | "triangle" | "sawtooth" | "halfwave" | "fullwave" | "pwm";

const frac = (t: number) => t - Math.floor(t);

export function waveform(w: Wave, duty = 0.5): (t: number) => number {
  switch (w) {
    case "sine":
      return (t) => Math.sin(2 * Math.PI * t);
    case "square":
      return (t) => (frac(t) < 0.5 ? 1 : -1);
    case "triangle":
      return (t) => {
        const u = frac(t);
        return u < 0.25 ? 4 * u : u < 0.75 ? 2 - 4 * u : 4 * u - 4;
      };
    case "sawtooth":
      return (t) => 2 * frac(t) - 1;
    case "halfwave":
      return (t) => Math.max(0, Math.sin(2 * Math.PI * t));
    case "fullwave":
      return (t) => Math.abs(Math.sin(2 * Math.PI * t));
    case "pwm":
      return (t) => (frac(t) < duty ? 1 : 0);
  }
}

/** Exact RMS for peak 1, from the integrals in the lesson. */
export function exactRms(w: Wave, duty = 0.5): number {
  switch (w) {
    case "sine":
    case "fullwave":
      return Math.SQRT1_2;
    case "square":
      return 1;
    case "triangle":
    case "sawtooth":
      return 1 / Math.sqrt(3);
    case "halfwave":
      return 0.5;
    case "pwm":
      return Math.sqrt(duty);
  }
}

/** Average value and RMS over one period by numerical integration. Uses many midpoints so jumps are handled. */
export function stats(f: (t: number) => number, n = 4000) {
  const avg = approximate(f, 0, 1, n, "midpoint");
  const ms = approximate((t) => f(t) ** 2, 0, 1, n, "midpoint");
  return { avg, ms, rms: Math.sqrt(ms) };
}
