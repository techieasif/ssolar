import { describe, it, expect } from "vitest";
import { keplerPosition, hashPhase, easeInOut, mixColors } from "./math";

describe("keplerPosition", () => {
  it("places circular orbits (e=0) on a circle of radius a", () => {
    const a = 10;
    for (const M of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
      const { x, z } = keplerPosition(a, 0, M);
      const r = Math.hypot(x, z);
      expect(r).toBeCloseTo(a, 10);
    }
  });

  it("puts periapsis at x = a(1-e) when M = 0", () => {
    const a = 5;
    const e = 0.2;
    const { x, z } = keplerPosition(a, e, 0);
    expect(x).toBeCloseTo(a * (1 - e), 8);
    expect(z).toBeCloseTo(0, 8);
  });

  it("puts apoapsis near x = -a(1+e) when M = π", () => {
    const a = 5;
    const e = 0.2;
    const { x, z } = keplerPosition(a, e, Math.PI);
    expect(x).toBeCloseTo(-a * (1 + e), 6);
    expect(z).toBeCloseTo(0, 6);
  });

  it("is continuous over a full orbit", () => {
    const a = 3;
    const e = 0.1;
    const samples = 32;
    let prev = keplerPosition(a, e, 0);
    for (let i = 1; i <= samples; i++) {
      const M = (i / samples) * Math.PI * 2;
      const cur = keplerPosition(a, e, M);
      const step = Math.hypot(cur.x - prev.x, cur.z - prev.z);
      // No discontinuous jumps for small step sizes
      expect(step).toBeLessThan(a);
      prev = cur;
    }
  });
});

describe("hashPhase", () => {
  it("returns a value in [0, 2π)", () => {
    for (const id of ["sun", "earth", "jupiter", "io"]) {
      const p = hashPhase(id);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(Math.PI * 2);
    }
  });

  it("is deterministic for the same id", () => {
    expect(hashPhase("mars")).toBe(hashPhase("mars"));
  });

  it("differs across different ids (usually)", () => {
    expect(hashPhase("earth")).not.toBe(hashPhase("mars"));
  });
});

describe("easeInOut", () => {
  it("starts at 0 and ends at 1", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
  });

  it("is 0.5 at the midpoint", () => {
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 10);
  });

  it("is symmetric around the midpoint", () => {
    expect(easeInOut(0.25)).toBeCloseTo(1 - easeInOut(0.75), 10);
  });
});

describe("mixColors", () => {
  it("returns the first color at t=0", () => {
    expect(mixColors("#ff0000", "#0000ff", 0)).toBe("rgb(255,0,0)");
  });

  it("returns the second color at t=1", () => {
    expect(mixColors("#ff0000", "#0000ff", 1)).toBe("rgb(0,0,255)");
  });

  it("blends at t=0.5", () => {
    expect(mixColors("#000000", "#ffffff", 0.5)).toBe("rgb(128,128,128)");
  });
});
