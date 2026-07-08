import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

import { createStarfield } from "./scene/starfield.js";
import { createSolarSystem } from "./scene/solarSystem.js";
import { initHUD } from "./ui/hud.js";

// ── Renderer ────────────────────────────────────────────────
const container = document.getElementById("canvas-container");
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
  alpha: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

// ── Scene & camera ──────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03040a);
scene.fog = new THREE.FogExp2(0x03040a, 0.00022);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.05,
  2000
);
camera.position.set(0, 32, 58);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.2;
controls.maxDistance = 900;
controls.enablePan = true;
controls.panSpeed = 0.6;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 1.1;
controls.target.set(0, 0, 0);

// Soft ambient so shadowed sides stay readable
scene.add(new THREE.AmbientLight(0x1a1e2e, 0.55));
// Subtle hemisphere for depth
const hemi = new THREE.HemisphereLight(0x0a1030, 0x050308, 0.35);
scene.add(hemi);

// ── Content ─────────────────────────────────────────────────
createStarfield(scene);
const solar = createSolarSystem(scene);

// ── Post-processing (bloom) ─────────────────────────────────
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.55, // strength
  0.6, // radius
  0.82 // threshold — only bright sun / stars bloom
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

let bloomEnabled = true;

// ── Simulation state ────────────────────────────────────────
let simDays = 0;
let daysPerSecond = 1;
let focusId = null;
const focusOffset = new THREE.Vector3();
const focusPos = new THREE.Vector3();
const focusGoal = new THREE.Vector3();
let focusLerp = 0;

// Camera home
const HOME_POS = new THREE.Vector3(0, 32, 58);
const HOME_TARGET = new THREE.Vector3(0, 0, 0);

// ── HUD ─────────────────────────────────────────────────────
const hud = initHUD({
  onTimeScale(dps) {
    daysPerSecond = dps;
  },
  onResetTime() {
    simDays = 0;
    hud.updateDate(0);
  },
  onSelect(id) {
    // selection only — no auto focus unless requested
    if (!id) focusId = null;
  },
  onFocus(id) {
    focusId = id;
    focusLerp = 0;
    const entity = solar.getEntity(id);
    if (!entity) return;

    entity.getWorldPosition(focusPos);
    // Distance based on body size
    const dist = Math.max(entity.radius * 8, 2.5);
    // Keep current viewing angle relative to target
    focusOffset.copy(camera.position).sub(controls.target).normalize().multiplyScalar(dist);
    if (focusOffset.lengthSq() < 0.01) {
      focusOffset.set(dist * 0.6, dist * 0.35, dist);
    }
  },
  onHome() {
    focusId = null;
    animateCameraTo(HOME_POS, HOME_TARGET);
  },
  onToggleOrbits(v) {
    solar.setOrbitsVisible(v);
  },
  onToggleLabels(v) {
    solar.setLabelsVisible(v);
  },
  onToggleAsteroids(v) {
    solar.setAsteroidsVisible(v);
  },
  onToggleBloom(v) {
    bloomEnabled = v;
    bloomPass.enabled = v;
  },
});

// ── Raycasting for click-to-select ──────────────────────────
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;

renderer.domElement.addEventListener("pointerdown", (e) => {
  pointerDown = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener("pointerup", (e) => {
  if (!pointerDown) return;
  const dx = e.clientX - pointerDown.x;
  const dy = e.clientY - pointerDown.y;
  pointerDown = null;
  if (dx * dx + dy * dy > 16) return; // drag, not click

  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const meshes = [];
  for (const ent of solar.entities) {
    ent.mesh.traverse((c) => {
      if (c.isMesh) meshes.push(c);
    });
  }

  const hits = raycaster.intersectObjects(meshes, true);
  if (hits.length) {
    let obj = hits[0].object;
    let id = obj.userData.bodyId;
    while (!id && obj.parent) {
      obj = obj.parent;
      id = obj.userData.bodyId;
    }
    if (id) hud.selectBody(id, true);
  }
});

// ── Camera animation helper ─────────────────────────────────
let camAnim = null;
function animateCameraTo(pos, target, duration = 1.1) {
  camAnim = {
    t: 0,
    duration,
    fromPos: camera.position.clone(),
    toPos: pos.clone(),
    fromTarget: controls.target.clone(),
    toTarget: target.clone(),
  };
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// ── Resize ──────────────────────────────────────────────────
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.resolution.set(w, h);
}
window.addEventListener("resize", onResize);

// ── Labels face camera & scale ──────────────────────────────
function updateLabels() {
  for (const ent of solar.entities) {
    if (!ent.label.visible) continue;
    // Scale labels with distance so they stay readable
    const world = ent.getWorldPosition(focusPos);
    const dist = camera.position.distanceTo(world);
    const s = THREE.MathUtils.clamp(dist * 0.04, 1.2, 8);
    ent.label.scale.set(s * 1.6, s * 0.4, 1);
  }
}

// ── Main loop ───────────────────────────────────────────────
const clock = new THREE.Clock();
let fpsAccum = 0;
let fpsFrames = 0;
let fpsTimer = 0;

// Hide loading after first frame
requestAnimationFrame(() => {
  hud.hideLoading();
});

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Simulation time
  const dtDays = daysPerSecond * dt;
  simDays += dtDays;
  solar.update(simDays, dtDays);

  // Focus follow
  if (focusId && !camAnim) {
    const entity = solar.getEntity(focusId);
    if (entity) {
      entity.getWorldPosition(focusGoal);
      focusLerp = Math.min(1, focusLerp + dt * 1.8);
      const k = 1 - Math.pow(0.001, dt); // smooth follow
      controls.target.lerp(focusGoal, Math.max(k, focusLerp * 0.15));
      // Keep camera offset relative to moving body
      const desired = focusGoal.clone().add(focusOffset);
      camera.position.lerp(desired, k * 0.85);

      // Update offset from user orbiting while focused
      focusOffset.copy(camera.position).sub(controls.target);
    }
  }

  // Scripted camera animation
  if (camAnim) {
    camAnim.t += dt;
    const u = easeInOut(Math.min(1, camAnim.t / camAnim.duration));
    camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, u);
    controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, u);
    if (u >= 1) camAnim = null;
  }

  controls.update();
  updateLabels();

  if (bloomEnabled) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }

  // FPS + date (throttle UI)
  fpsFrames++;
  fpsTimer += dt;
  fpsAccum += dt;
  if (fpsTimer >= 0.4) {
    hud.updateFps(fpsFrames / fpsTimer);
    hud.updateDate(simDays);
    fpsFrames = 0;
    fpsTimer = 0;
  }
}

tick();

// Gentle intro: start slightly zoomed and ease out
camera.position.set(0, 40, 80);
animateCameraTo(HOME_POS, HOME_TARGET, 2.2);

// Keyboard shortcuts
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea")) return;
  if (e.code === "Space") {
    e.preventDefault();
    document.getElementById("btn-play")?.click();
  } else if (e.code === "KeyH") {
    document.getElementById("btn-home")?.click();
  } else if (e.code === "KeyR") {
    document.getElementById("btn-reset-time")?.click();
  }
});

// Expose for debug
window.__cosmos = { scene, camera, solar, simDays: () => simDays };
