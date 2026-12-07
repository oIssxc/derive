import { describe, expect, it } from "vitest";
import { exactTrig, normDeg, quadrant, radianTex, referenceAngle, sinusoidInfo, vectorSum } from "@/widgets/trig";

describe("unit circle numerics", () => {
  it("normalizes angles", () => {
    expect(normDeg(-30)).toBe(330);
    expect(normDeg(720)).toBe(0);
  });
  it("finds quadrant and reference angle", () => {
    expect(quadrant(150)).toBe(2);
    expect(quadrant(270)).toBe(0);
    expect(referenceAngle(210)).toBe(30);
    expect(referenceAngle(315)).toBe(45);
    expect(referenceAngle(-120)).toBe(60);
  });
  it("gives exact values with correct signs", () => {
    expect(exactTrig(150)).toEqual({ cos: "-\\frac{\\sqrt3}{2}", sin: "\\frac12", tan: "-\\frac{\\sqrt3}{3}" });
    expect(exactTrig(225)).toEqual({ cos: "-\\frac{\\sqrt2}{2}", sin: "-\\frac{\\sqrt2}{2}", tan: "1" });
    expect(exactTrig(270)?.tan).toBe("\\text{undefined}");
    expect(exactTrig(180)).toEqual({ cos: "-1", sin: "0", tan: "0" });
    expect(exactTrig(20)).toBeNull();
  });
  it("agrees numerically with Math.cos/sin on all special angles", () => {
    const val = (s: string) => Number(eval(s.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)").replace(/\\frac(\d)(\d)/g, "$1/$2").replace(/\\sqrt(\d)/g, "Math.sqrt($1)")));
    for (let d = 0; d < 360; d += 15) {
      const e = exactTrig(d);
      if (!e) continue;
      expect(val(e.cos)).toBeCloseTo(Math.cos((d * Math.PI) / 180), 12);
      expect(val(e.sin)).toBeCloseTo(Math.sin((d * Math.PI) / 180), 12);
    }
  });
  it("writes radians as multiples of pi", () => {
    expect(radianTex(30)).toBe("\\frac{\\pi}{6}");
    expect(radianTex(180)).toBe("\\pi");
    expect(radianTex(225)).toBe("\\frac{5\\pi}{4}");
  });
});

describe("sinusoid and vector numerics", () => {
  it("reads amplitude, period, shift, midline", () => {
    const s = sinusoidInfo(-3, 2, Math.PI, 1);
    expect(s.amplitude).toBe(3);
    expect(s.period).toBeCloseTo(Math.PI, 12);
    expect(s.shift).toBeCloseTo(Math.PI / 2, 12);
    expect([s.min, s.max]).toEqual([-2, 4]);
  });
  it("adds vectors in polar form", () => {
    const v = vectorSum(3, 0, 4, 90);
    expect(v.mag).toBeCloseTo(5, 12);
    expect(v.ang).toBeCloseTo(53.1301, 3);
  });
});
