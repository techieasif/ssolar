import { BODIES, formatDistance } from "../data/bodies";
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

export interface HUDCallbacks {
  onTimeScale?: (daysPerSecond: number) => void;
  onResetTime?: () => void;
  onSelect?: (id: string | null) => void;
  onFocus?: (id: string) => void;
  onHome?: () => void;
  onToggleOrbits?: (v: boolean) => void;
  onToggleLabels?: (v: boolean) => void;
  onToggleAsteroids?: (v: boolean) => void;
  onToggleBloom?: (v: boolean) => void;
}

export interface HUDController {
  selectBody(id: string, focus?: boolean): void;
  clearSelection(): void;
  updateDate(simDays: number): void;
  updateFps(fps: number): void;
  hideLoading(): void;
  readonly selectedId: string | null;
}

function requireEl<T extends Element>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as unknown as T;
}

export function initHUD(callbacks: HUDCallbacks): HUDController {
  const els = {
    bodyList: requireEl<HTMLUListElement>("body-list"),
    bodyCount: requireEl<HTMLElement>("body-count"),
    infoPanel: requireEl<HTMLElement>("info-panel"),
    infoName: requireEl<HTMLElement>("info-name"),
    infoType: requireEl<HTMLElement>("info-type"),
    infoSwatch: requireEl<HTMLElement>("info-swatch"),
    infoGrid: requireEl<HTMLElement>("info-grid"),
    closeInfo: requireEl<HTMLButtonElement>("close-info"),
    focusBody: requireEl<HTMLButtonElement>("focus-body"),
    timeScale: requireEl<HTMLInputElement>("time-scale"),
    timeScaleLabel: requireEl<HTMLElement>("time-scale-label"),
    speedDisplay: requireEl<HTMLElement>("speed-display"),
    simDate: requireEl<HTMLElement>("sim-date"),
    fpsValue: requireEl<HTMLElement>("fps-value"),
    btnPlay: requireEl<HTMLButtonElement>("btn-play"),
    iconPlay: requireEl<HTMLElement>("icon-play"),
    iconPause: requireEl<HTMLElement>("icon-pause"),
    btnResetTime: requireEl<HTMLButtonElement>("btn-reset-time"),
    btnHome: requireEl<HTMLButtonElement>("btn-home"),
    toggleOrbits: requireEl<HTMLInputElement>("toggle-orbits"),
    toggleLabels: requireEl<HTMLInputElement>("toggle-labels"),
    toggleAsteroids: requireEl<HTMLInputElement>("toggle-asteroids"),
    toggleBloom: requireEl<HTMLInputElement>("toggle-bloom"),
    presets: document.querySelectorAll<HTMLButtonElement>(".preset"),
    loading: requireEl<HTMLElement>("loading"),
  };

  let selectedId: string | null = null;
  let paused = false;
  let lastSlider = Number(els.timeScale.value);

  els.bodyCount.textContent = String(BODIES.length);
  for (const b of BODIES) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.className = "body-item";
    btn.dataset.id = b.id;
    btn.type = "button";

    const dot = document.createElement("span");
    dot.className = "body-dot";
    const hex = `#${b.color.toString(16).padStart(6, "0")}`;
    dot.style.background = hex;
    dot.style.color = hex;

    const meta = document.createElement("div");
    meta.className = "body-meta";
    meta.innerHTML = `
      <span class="body-name">${b.name}</span>
      <span class="body-dist">${b.distance === 0 ? "Center" : formatDistance(b.distance)}</span>
    `;

    btn.append(dot, meta);
    btn.addEventListener("click", () => selectBody(b.id, true));
    li.appendChild(btn);
    els.bodyList.appendChild(li);
  }

  function selectBody(id: string, focus = false): void {
    selectedId = id;
    const data = BODIES.find((b) => b.id === id);
    if (!data) return;

    els.bodyList.querySelectorAll<HTMLElement>(".body-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.id === id);
    });

    els.infoPanel.classList.remove("hidden");
    els.infoName.textContent = data.name;
    els.infoType.textContent = data.type;
    const hex = `#${data.color.toString(16).padStart(6, "0")}`;
    if (data.id === "sun") {
      els.infoSwatch.style.background =
        "radial-gradient(circle at 35% 30%, #fff6d0 0%, #ffb84a 40%, #ff6b1a 100%)";
      els.infoSwatch.style.boxShadow = "0 0 20px rgba(255, 180, 40, 0.5)";
    } else {
      els.infoSwatch.style.background = `radial-gradient(circle at 35% 30%, ${lighten(hex, 40)} 0%, ${hex} 55%, ${darken(hex, 30)} 100%)`;
      els.infoSwatch.style.boxShadow = `0 0 16px ${hex}66`;
    }

    const rows: [string, string][] = [];
    if (data.distance > 0) {
      rows.push(["Distance", formatDistance(data.distance)]);
      rows.push(["Orbital period", formatPeriod(data.period)]);
      if (data.eccentricity != null) {
        rows.push(["Eccentricity", data.eccentricity.toFixed(3)]);
      }
      if (data.inclination != null) {
        rows.push(["Inclination", `${data.inclination.toFixed(2)}°`]);
      }
    }
    if (data.info) {
      for (const [k, v] of Object.entries(data.info)) {
        rows.push([capitalize(k), v]);
      }
    }

    els.infoGrid.innerHTML = rows
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
      .join("");

    callbacks.onSelect?.(id);
    if (focus) callbacks.onFocus?.(id);
  }

  function clearSelection(): void {
    selectedId = null;
    els.infoPanel.classList.add("hidden");
    els.bodyList.querySelectorAll(".body-item").forEach((el) => {
      el.classList.remove("active");
    });
    callbacks.onSelect?.(null);
  }

  function applySlider(val: string | number, fromPreset = false): void {
    lastSlider = Number(val);
    els.timeScale.value = String(lastSlider);
    els.timeScale.style.setProperty("--pct", `${lastSlider}%`);
    const dps = paused ? 0 : sliderToDaysPerSecond(lastSlider);
    els.timeScaleLabel.textContent = formatScientific(sliderToDaysPerSecond(lastSlider));
    els.speedDisplay.textContent = formatSpeed(dps);
    callbacks.onTimeScale?.(dps);

    if (!fromPreset) {
      els.presets.forEach((p) => p.classList.remove("active"));
    }
  }

  els.timeScale.addEventListener("input", (e) => {
    if (paused) {
      paused = false;
      updatePlayIcons();
    }
    applySlider((e.target as HTMLInputElement).value);
  });

  els.presets.forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = Number(btn.dataset.speed);
      els.presets.forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      if (s === 0) {
        paused = true;
        updatePlayIcons();
        els.timeScale.value = "0";
        els.timeScale.style.setProperty("--pct", "0%");
        els.timeScaleLabel.textContent = "0";
        els.speedDisplay.textContent = "Paused";
        callbacks.onTimeScale?.(0);
      } else {
        paused = false;
        updatePlayIcons();
        applySlider(s, true);
      }
    });
  });

  function updatePlayIcons(): void {
    els.iconPlay.style.display = paused ? "block" : "none";
    els.iconPause.style.display = paused ? "none" : "block";
  }

  els.btnPlay.addEventListener("click", () => {
    paused = !paused;
    updatePlayIcons();
    if (paused) {
      callbacks.onTimeScale?.(0);
      els.speedDisplay.textContent = "Paused";
    } else {
      const dps = sliderToDaysPerSecond(lastSlider || 30);
      callbacks.onTimeScale?.(dps);
      els.speedDisplay.textContent = formatSpeed(dps);
    }
  });

  els.btnResetTime.addEventListener("click", () => {
    callbacks.onResetTime?.();
  });

  els.btnHome.addEventListener("click", () => {
    clearSelection();
    callbacks.onHome?.();
  });

  els.closeInfo.addEventListener("click", clearSelection);
  els.focusBody.addEventListener("click", () => {
    if (selectedId) callbacks.onFocus?.(selectedId);
  });

  els.toggleOrbits.addEventListener("change", (e) => {
    callbacks.onToggleOrbits?.((e.target as HTMLInputElement).checked);
  });
  els.toggleLabels.addEventListener("change", (e) => {
    callbacks.onToggleLabels?.((e.target as HTMLInputElement).checked);
  });
  els.toggleAsteroids.addEventListener("change", (e) => {
    callbacks.onToggleAsteroids?.((e.target as HTMLInputElement).checked);
  });
  els.toggleBloom.addEventListener("change", (e) => {
    callbacks.onToggleBloom?.((e.target as HTMLInputElement).checked);
  });

  applySlider(els.timeScale.value, true);
  document.querySelector('.preset[data-speed="30"]')?.classList.add("active");
  updatePlayIcons();
  selectBody("sun", false);

  return {
    selectBody,
    clearSelection,
    updateDate(simDays: number) {
      els.simDate.textContent = formatSimDate(simDays);
    },
    updateFps(fps: number) {
      els.fpsValue.textContent = String(Math.round(fps));
    },
    hideLoading() {
      els.loading.classList.add("done");
    },
    get selectedId() {
      return selectedId;
    },
  };
}

// Re-export pure helpers for consumers that imported from hud previously
export {
  sliderToDaysPerSecond,
  formatSpeed,
  formatSimDate,
} from "./format";
