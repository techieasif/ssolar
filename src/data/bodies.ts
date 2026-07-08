/**
 * Solar system body data.
 * Distances in AU, periods in Earth days, radii relative to Earth.
 * Visual sizes/distances are scaled for a readable simulation.
 */

export const AU = 14; // scene units per AU
export const DAY = 1; // internal time unit = 1 Earth day

export type BodyInfo = Record<string, string>;

export interface MoonData {
  id: string;
  name: string;
  color: number;
  distance: number;
  period: number;
  radius: number;
}

export interface RingsData {
  inner: number;
  outer: number;
  color: number;
  opacity: number;
}

export interface BodyData {
  id: string;
  name: string;
  type: string;
  color: number;
  emissive?: number;
  secondary?: number;
  bands?: boolean;
  rings?: RingsData;
  distance: number;
  period: number;
  radius: number;
  rotationPeriod: number;
  axialTilt: number;
  inclination: number;
  eccentricity: number;
  atmosphere?: number;
  moons?: MoonData[];
  info: BodyInfo;
}

/** Convert real radius (Earth=1) to scene units with legible min sizes */
export function visualRadius(earthRadii: number, isSun = false): number {
  if (isSun) return 2.4;
  // Soft log scale so outer giants stay impressive without swallowing the system
  const base = Math.pow(earthRadii, 0.55) * 0.38;
  return Math.max(0.12, Math.min(base, 1.35));
}

export const BODIES: readonly BodyData[] = [
  {
    id: "sun",
    name: "Sun",
    type: "Star · G2V",
    color: 0xffcc44,
    emissive: 0xffaa22,
    distance: 0,
    period: 0,
    radius: 109,
    rotationPeriod: 25.4,
    axialTilt: 7.25,
    inclination: 0,
    eccentricity: 0,
    info: {
      mass: "1.989 × 10³⁰ kg",
      radius: "696,340 km",
      temp: "5,772 K",
      age: "4.6 Gyr",
    },
  },
  {
    id: "mercury",
    name: "Mercury",
    type: "Terrestrial planet",
    color: 0x9e9e9e,
    distance: 0.387,
    period: 87.97,
    radius: 0.383,
    rotationPeriod: 58.6,
    axialTilt: 0.03,
    inclination: 7.0,
    eccentricity: 0.206,
    info: {
      mass: "3.30 × 10²³ kg",
      radius: "2,440 km",
      day: "176 Earth days",
      year: "88 Earth days",
    },
  },
  {
    id: "venus",
    name: "Venus",
    type: "Terrestrial planet",
    color: 0xe8cda0,
    distance: 0.723,
    period: 224.7,
    radius: 0.949,
    rotationPeriod: -243,
    axialTilt: 177.4,
    inclination: 3.4,
    eccentricity: 0.007,
    atmosphere: 0xffcc88,
    info: {
      mass: "4.87 × 10²⁴ kg",
      radius: "6,052 km",
      day: "243 Earth days",
      year: "225 Earth days",
    },
  },
  {
    id: "earth",
    name: "Earth",
    type: "Terrestrial planet",
    color: 0x3a7bd5,
    secondary: 0x2d8a4e,
    distance: 1.0,
    period: 365.256,
    radius: 1.0,
    rotationPeriod: 1.0,
    axialTilt: 23.44,
    inclination: 0.0,
    eccentricity: 0.017,
    atmosphere: 0x6eb5ff,
    moons: [
      {
        id: "moon",
        name: "Moon",
        color: 0xb0b0b0,
        distance: 0.12,
        period: 27.3,
        radius: 0.07,
      },
    ],
    info: {
      mass: "5.97 × 10²⁴ kg",
      radius: "6,371 km",
      day: "24 hours",
      year: "365.25 days",
    },
  },
  {
    id: "mars",
    name: "Mars",
    type: "Terrestrial planet",
    color: 0xc1440e,
    secondary: 0x8b3a1a,
    distance: 1.524,
    period: 686.98,
    radius: 0.532,
    rotationPeriod: 1.03,
    axialTilt: 25.19,
    inclination: 1.85,
    eccentricity: 0.093,
    info: {
      mass: "6.42 × 10²³ kg",
      radius: "3,390 km",
      day: "24.6 hours",
      year: "687 Earth days",
    },
  },
  {
    id: "jupiter",
    name: "Jupiter",
    type: "Gas giant",
    color: 0xc88b3a,
    secondary: 0xd4a574,
    bands: true,
    distance: 5.203,
    period: 4332.59,
    radius: 11.21,
    rotationPeriod: 0.41,
    axialTilt: 3.13,
    inclination: 1.3,
    eccentricity: 0.048,
    moons: [
      { id: "io", name: "Io", color: 0xf0d060, distance: 0.28, period: 1.77, radius: 0.05 },
      { id: "europa", name: "Europa", color: 0xc8d0e0, distance: 0.36, period: 3.55, radius: 0.045 },
      { id: "ganymede", name: "Ganymede", color: 0x9a8b7a, distance: 0.46, period: 7.15, radius: 0.06 },
      { id: "callisto", name: "Callisto", color: 0x6a6058, distance: 0.58, period: 16.7, radius: 0.055 },
    ],
    info: {
      mass: "1.90 × 10²⁷ kg",
      radius: "69,911 km",
      day: "9.9 hours",
      year: "11.9 Earth years",
    },
  },
  {
    id: "saturn",
    name: "Saturn",
    type: "Gas giant",
    color: 0xe8d5a3,
    secondary: 0xd4c08a,
    bands: true,
    rings: { inner: 1.4, outer: 2.35, color: 0xc9b896, opacity: 0.75 },
    distance: 9.537,
    period: 10759.22,
    radius: 9.45,
    rotationPeriod: 0.45,
    axialTilt: 26.73,
    inclination: 2.49,
    eccentricity: 0.054,
    info: {
      mass: "5.68 × 10²⁶ kg",
      radius: "58,232 km",
      day: "10.7 hours",
      year: "29.5 Earth years",
    },
  },
  {
    id: "uranus",
    name: "Uranus",
    type: "Ice giant",
    color: 0x7de3e0,
    secondary: 0x5bc4c1,
    rings: { inner: 1.3, outer: 1.7, color: 0xa0d0d0, opacity: 0.35 },
    distance: 19.191,
    period: 30688.5,
    radius: 4.01,
    rotationPeriod: -0.72,
    axialTilt: 97.77,
    inclination: 0.77,
    eccentricity: 0.047,
    info: {
      mass: "8.68 × 10²⁵ kg",
      radius: "25,362 km",
      day: "17.2 hours",
      year: "84 Earth years",
    },
  },
  {
    id: "neptune",
    name: "Neptune",
    type: "Ice giant",
    color: 0x3e6bdb,
    secondary: 0x2a4fad,
    distance: 30.069,
    period: 60182,
    radius: 3.88,
    rotationPeriod: 0.67,
    axialTilt: 28.32,
    inclination: 1.77,
    eccentricity: 0.009,
    info: {
      mass: "1.02 × 10²⁶ kg",
      radius: "24,622 km",
      day: "16.1 hours",
      year: "164.8 Earth years",
    },
  },
] as const;

export function formatDistance(au: number): string {
  if (au === 0) return "—";
  if (au < 0.01) return `${(au * 149597870.7).toFixed(0)} km`;
  return `${au.toFixed(3)} AU`;
}

export function getBodyById(id: string): BodyData | undefined {
  return BODIES.find((b) => b.id === id);
}
