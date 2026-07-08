import { describe, it, expect } from "vitest";
import {
  BODIES,
  AU,
  visualRadius,
  formatDistance,
  getBodyById,
} from "./bodies";

describe("BODIES catalog", () => {
  it("includes the Sun and eight planets", () => {
    const ids = BODIES.map((b) => b.id);
    expect(ids).toEqual([
      "sun",
      "mercury",
      "venus",
      "earth",
      "mars",
      "jupiter",
      "saturn",
      "uranus",
      "neptune",
    ]);
  });

  it("has unique body ids", () => {
    const ids = BODIES.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("places the Sun at the origin", () => {
    const sun = getBodyById("sun");
    expect(sun?.distance).toBe(0);
    expect(sun?.period).toBe(0);
  });

  it("orders planets by increasing heliocentric distance", () => {
    const planets = BODIES.filter((b) => b.id !== "sun");
    for (let i = 1; i < planets.length; i++) {
      expect(planets[i].distance).toBeGreaterThan(planets[i - 1].distance);
    }
  });

  it("gives Earth a 1 AU semi-major axis and ~365 day period", () => {
    const earth = getBodyById("earth");
    expect(earth?.distance).toBe(1);
    expect(earth?.period).toBeCloseTo(365.256, 2);
  });

  it("includes major moons for Earth and Jupiter", () => {
    expect(getBodyById("earth")?.moons?.map((m) => m.id)).toContain("moon");
    expect(getBodyById("jupiter")?.moons?.map((m) => m.id)).toEqual(
      expect.arrayContaining(["io", "europa", "ganymede", "callisto"])
    );
  });
});

describe("visualRadius", () => {
  it("returns a fixed size for the Sun", () => {
    expect(visualRadius(109, true)).toBe(2.4);
  });

  it("clamps tiny bodies to a minimum", () => {
    expect(visualRadius(0.001)).toBe(0.12);
  });

  it("clamps giant radii to a maximum", () => {
    expect(visualRadius(100)).toBe(1.35);
  });

  it("scales Earth-sized bodies between min and max", () => {
    const r = visualRadius(1);
    expect(r).toBeGreaterThan(0.12);
    expect(r).toBeLessThan(1.35);
    expect(r).toBeCloseTo(0.38, 2);
  });
});

describe("formatDistance", () => {
  it("returns an em dash for zero AU (Sun)", () => {
    expect(formatDistance(0)).toBe("—");
  });

  it("formats AU distances to three decimals", () => {
    expect(formatDistance(1)).toBe("1.000 AU");
    expect(formatDistance(5.203)).toBe("5.203 AU");
  });

  it("formats sub-0.01 AU as kilometers", () => {
    const km = formatDistance(0.005);
    expect(km).toMatch(/^\d+ km$/);
    expect(Number(km.split(" ")[0])).toBeCloseTo(0.005 * 149597870.7, 0);
  });
});

describe("AU constant", () => {
  it("maps one astronomical unit to scene units", () => {
    expect(AU).toBe(14);
  });
});
