import { BODIES, formatDistance } from "../data/bodies.js";

/**
 * Map slider 0–100 to time scale (Earth days per second).
 * Log-ish curve for fine control at low speeds and huge epochs at high.
 */
export function sliderToDaysPerSecond(slider) {
  if (slider <= 0) return 0;
  // 0 → 0, 1 → ~1e-5 (near realtime), 30 → ~1 (1 day/s), 50 → ~30, 100 → ~50000
  const t = slider / 100;
  return Math.pow(10, t * 7.7 - 2.5); // ~0.003 .. ~50118 days/s
}

export function formatSpeed(daysPerSec) {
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

export function formatSimDate(simDays) {
  // Epoch: Jan 1, 2024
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

export function initHUD(callbacks) {
  const els = {
    bodyList: document.getElementById("body-list"),
    bodyCount: document.getElementById("body-count"),
    infoPanel: document.getElementById("info-panel"),
    infoName: document.getElementById("info-name"),
    infoType: document.getElementById("info-type"),
    infoSwatch: document.getElementById("info-swatch"),
    infoGrid: document.getElementById("info-grid"),
    closeInfo: document.getElementById("close-info"),
    focusBody: document.getElementById("focus-body"),
    timeScale: document.getElementById("time-scale"),
    timeScaleLabel: document.getElementById("time-scale-label"),
    speedDisplay: document.getElementById("speed-display"),
    simDate: document.getElementById("sim-date"),
    fpsValue: document.getElementById("fps-value"),
    btnPlay: document.getElementById("btn-play"),
    iconPlay: document.getElementById("icon-play"),
    iconPause: document.getElementById("icon-pause"),
    btnResetTime: document.getElementById("btn-reset-time"),
    btnHome: document.getElementById("btn-home"),
    toggleOrbits: document.getElementById("toggle-orbits"),
    toggleLabels: document.getElementById("toggle-labels"),
    toggleAsteroids: document.getElementById("toggle-asteroids"),
    toggleBloom: document.getElementById("toggle-bloom"),
    presets: document.querySelectorAll(".preset"),
    loading: document.getElementById("loading"),
  };

  let selectedId = null;
  let paused = false;
  let lastSlider = Number(els.timeScale.value);

  // Build body list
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

  function selectBody(id, focus = false) {
    selectedId = id;
    const data = BODIES.find((b) => b.id === id);
    if (!data) return;

    // List active state
    els.bodyList.querySelectorAll(".body-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.id === id);
    });

    // Info panel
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

    const rows = [];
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
      .map(
        ([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`
      )
      .join("");

    callbacks.onSelect?.(id);
    if (focus) callbacks.onFocus?.(id);
  }

  function clearSelection() {
    selectedId = null;
    els.infoPanel.classList.add("hidden");
    els.bodyList.querySelectorAll(".body-item").forEach((el) => {
      el.classList.remove("active");
    });
    callbacks.onSelect?.(null);
  }

  // Time scale
  function applySlider(val, fromPreset = false) {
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
    applySlider(e.target.value);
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

  function updatePlayIcons() {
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
    callbacks.onToggleOrbits?.(e.target.checked);
  });
  els.toggleLabels.addEventListener("change", (e) => {
    callbacks.onToggleLabels?.(e.target.checked);
  });
  els.toggleAsteroids.addEventListener("change", (e) => {
    callbacks.onToggleAsteroids?.(e.target.checked);
  });
  els.toggleBloom.addEventListener("change", (e) => {
    callbacks.onToggleBloom?.(e.target.checked);
  });

  // Init defaults
  applySlider(els.timeScale.value, true);
  document.querySelector('.preset[data-speed="30"]')?.classList.add("active");
  updatePlayIcons();
  // Start with sun selected but panel visible
  selectBody("sun", false);

  return {
    selectBody,
    clearSelection,
    updateDate(simDays) {
      els.simDate.textContent = formatSimDate(simDays);
    },
    updateFps(fps) {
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

function formatPeriod(days) {
  if (days < 400) return `${days.toFixed(1)} days`;
  return `${(days / 365.25).toFixed(2)} years`;
}

function formatScientific(n) {
  if (n === 0) return "0";
  if (n >= 1000) return `×${n.toExponential(1)}`;
  if (n >= 10) return `×${n.toFixed(0)}`;
  if (n >= 1) return `×${n.toFixed(1)}`;
  return `×${n.toExponential(1)}`;
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function lighten(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  r = Math.min(255, r + (255 - r) * (pct / 100));
  g = Math.min(255, g + (255 - g) * (pct / 100));
  b = Math.min(255, b + (255 - b) * (pct / 100));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function darken(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  r = r * (1 - pct / 100);
  g = g * (1 - pct / 100);
  b = b * (1 - pct / 100);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
