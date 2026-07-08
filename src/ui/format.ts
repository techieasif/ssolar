/**
 * Pure formatting helpers for the HUD / simulation clock.
 */

/** Map slider 0–100 to time scale (Earth days per second). */
export function sliderToDaysPerSecond(slider: number): number {
  if (slider <= 0) return 0;
  const t = slider / 100;
  return Math.pow(10, t * 7.7 - 2.5); // ~0.003 .. ~50118 days/s
}

export function formatSpeed(daysPerSec: number): string {
  if (daysPerSec === 0) return "Paused";
  if (daysPerSec < 1 / 86400) return "Realtime";
  if (daysPerSec < 1 / 3600) {
    const s = daysPerSec * 86400;
    return `${s.toFixed(1)}× realtime`;
  }
  if (daysPerSec < 1) {
    const hours = daysPerSec * 24;
    if (hours < 1) return `${(hours * 60).toFixed(1)} min / sec`;
    return `${hours.toFixed(1)} hr / sec`;
  }
  if (daysPerSec < 30) return `${daysPerSec.toFixed(1)} day / sec`;
  if (daysPerSec < 365) return `${(daysPerSec / 7).toFixed(1)} wk / sec`;
  if (daysPerSec < 3650) return `${(daysPerSec / 365.25).toFixed(1)} yr / sec`;
  if (daysPerSec < 36525) return `${(daysPerSec / 365.25).toFixed(0)} yr / sec`;
  return `${(daysPerSec / 365.25 / 100).toFixed(1)} c / sec`;
}

/** Simulated calendar date from epoch Jan 1, 2024 UTC. */
export function formatSimDate(simDays: number): string {
  const epoch = new Date(Date.UTC(2024, 0, 1));
  const ms = simDays * 86400000;
  const d = new Date(epoch.getTime() + ms);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatPeriod(days: number): string {
  if (days < 400) return `${days.toFixed(1)} days`;
  return `${(days / 365.25).toFixed(2)} years`;
}

export function formatScientific(n: number): string {
  if (n === 0) return "0";
  if (n >= 1000) return `×${n.toExponential(1)}`;
  if (n >= 10) return `×${n.toFixed(0)}`;
  if (n >= 1) return `×${n.toFixed(1)}`;
  return `×${n.toExponential(1)}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function lighten(hex: string, pct: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  r = Math.min(255, r + (255 - r) * (pct / 100));
  g = Math.min(255, g + (255 - g) * (pct / 100));
  b = Math.min(255, b + (255 - b) * (pct / 100));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function darken(hex: string, pct: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  r = r * (1 - pct / 100);
  g = g * (1 - pct / 100);
  b = b * (1 - pct / 100);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
