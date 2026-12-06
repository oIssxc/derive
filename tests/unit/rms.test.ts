import { describe, expect, it } from "vitest";
import { exactRms, stats, waveform, type Wave } from "@/widgets/rms";

describe("RMS numerics", () => {
  const waves: Wave[] = ["sine", "square", "triangle", "sawtooth", "halfwave", "fullwave", "pwm"];
  it("numerical RMS matches the exact value for every waveform", () => {
    for (const w of waves) expect(stats(waveform(w)).rms).toBeCloseTo(exactRms(w), 4);
    for (const d of [0.1, 0.25, 0.8]) expect(stats(waveform("pwm", d)).rms).toBeCloseTo(Math.sqrt(d), 3);
  });
  it("averages: zero for symmetric AC, 2/π for full-wave, 1/π for half-wave", () => {
    expect(stats(waveform("sine")).avg).toBeCloseTo(0, 6);
    expect(stats(waveform("fullwave")).avg).toBeCloseTo(2 / Math.PI, 5);
    expect(stats(waveform("halfwave")).avg).toBeCloseTo(1 / Math.PI, 5);
  });
});
