import { describe, it, expect } from "vitest";
import {
  sliderToDaysPerSecond,
  formatSpeed,
  formatSimDate,
  formatPeriod,
  formatScientific,
  capitalize,
  lighten,
  darken,
} from "./format";

describe("sliderToDaysPerSecond", () => {
  it("returns 0 for non-positive slider values", () => {
    expect(sliderToDaysPerSecond(0)).toBe(0);
    expect(sliderToDaysPerSecond(-5)).toBe(0);
  });

  it("increases monotonically with the slider", () => {
    const a = sliderToDaysPerSecond(10);
    const b = sliderToDaysPerSecond(50);
    const c = sliderToDaysPerSecond(100);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });

  it("maps mid-range to roughly 1 day/s order of magnitude", () => {
    // slider 30 ≈ year preset region; formula: 10^(0.3*7.7 - 2.5)
    const dps = sliderToDaysPerSecond(30);
    expect(dps).toBeGreaterThan(0.1);
    expect(dps).toBeLessThan(20);
  });
});

describe("formatSpeed", () => {
  it("labels zero as Paused", () => {
    expect(formatSpeed(0)).toBe("Paused");
  });

  it("labels tiny rates as Realtime", () => {
    expect(formatSpeed(1 / 100000)).toBe("Realtime");
  });

  it("formats day / sec rates", () => {
    expect(formatSpeed(5)).toBe("5.0 day / sec");
  });

  it("formats year / sec rates", () => {
    expect(formatSpeed(400)).toMatch(/yr \/ sec$/);
  });
});

describe("formatSimDate", () => {
  it("uses Jan 1, 2024 as epoch", () => {
    expect(formatSimDate(0)).toBe("Jan 1, 2024");
  });

  it("advances by whole days", () => {
    expect(formatSimDate(1)).toBe("Jan 2, 2024");
  });

  it("handles year rollover", () => {
    expect(formatSimDate(366)).toBe("Jan 1, 2025");
  });
});

describe("formatPeriod", () => {
  it("keeps short periods in days", () => {
    expect(formatPeriod(88)).toBe("88.0 days");
  });

  it("converts long periods to years", () => {
    expect(formatPeriod(4332.59)).toMatch(/years$/);
  });
});

describe("formatScientific", () => {
  it("formats zero", () => {
    expect(formatScientific(0)).toBe("0");
  });

  it("uses fixed decimals for mid values", () => {
    expect(formatScientific(5)).toBe("×5.0");
    expect(formatScientific(42)).toBe("×42");
  });

  it("uses exponential for large values", () => {
    expect(formatScientific(5000)).toMatch(/^×5\.0e\+3$/i);
  });
});

describe("string helpers", () => {
  it("capitalizes the first character", () => {
    expect(capitalize("mass")).toBe("Mass");
  });

  it("lightens a hex color toward white", () => {
    expect(lighten("#000000", 50)).toBe("rgb(127,127,127)");
  });

  it("darkens a hex color toward black", () => {
    expect(darken("#ffffff", 50)).toBe("rgb(127,127,127)");
  });
});
