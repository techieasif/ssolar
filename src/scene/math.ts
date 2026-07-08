/**
 * Pure orbital math helpers (no Three.js dependency).
 */

export interface KeplerPosition {
  x: number;
  z: number;
}

/**
 * Solve Kepler's equation for eccentric anomaly and return planar position.
 * a = semi-major axis, e = eccentricity, M = mean anomaly (radians).
 */
export function keplerPosition(a: number, e: number, M: number): KeplerPosition {
  let E = M;
  for (let i = 0; i < 6; i++) {
    E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  const x = a * (Math.cos(E) - e);
  const z = a * Math.sqrt(1 - e * e) * Math.sin(E);
  return { x, z };
}

/** Stable pseudo-random phase in [0, 2π) derived from a string id. */
export function hashPhase(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return (((h >>> 0) % 1000) / 1000) * Math.PI * 2;
}

/** Smoothstep ease used for camera animations. */
export function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Mix two #rrggbb colors by t ∈ [0,1].
 * Returns an rgb() CSS string.
 */
export function mixColors(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255;
  const ag = (pa >> 8) & 255;
  const ab = pa & 255;
  const br = (pb >> 16) & 255;
  const bg = (pb >> 8) & 255;
  const bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}
