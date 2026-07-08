import * as THREE from "three";
import {
  BODIES,
  AU,
  visualRadius,
  type BodyData,
  type MoonData,
  type RingsData,
} from "../data/bodies";
import { keplerPosition, hashPhase, mixColors } from "./math";

export interface MoonEntity {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  data: MoonData;
  update(simDays: number, dtDays: number): void;
}

export interface BodyEntity {
  data: BodyData;
  pivot: THREE.Group;
  bodyGroup: THREE.Group;
  mesh: THREE.Object3D;
  moons: MoonEntity[];
  label: THREE.Sprite;
  radius: number;
  isSun: boolean;
  phase: number;
  update(simDays: number, dtDays: number): void;
  getWorldPosition(target?: THREE.Vector3): THREE.Vector3;
}

export interface AsteroidBelt {
  group: THREE.Group;
  update(dtDays: number): void;
}

export interface SolarSystem {
  root: THREE.Group;
  entities: BodyEntity[];
  orbitLines: THREE.Group;
  asteroids: AsteroidBelt;
  labelSprites: THREE.Sprite[];
  setOrbitsVisible(v: boolean): void;
  setLabelsVisible(v: boolean): void;
  setAsteroidsVisible(v: boolean): void;
  update(simDays: number, dtDays: number): void;
  getEntity(id: string): BodyEntity | undefined;
}

/**
 * Build the full solar system: sun, planets, moons, orbits, asteroids.
 */
export function createSolarSystem(scene: THREE.Scene): SolarSystem {
  const root = new THREE.Group();
  root.name = "solarSystem";

  const entities: BodyEntity[] = [];
  const orbitLines = new THREE.Group();
  orbitLines.name = "orbits";
  root.add(orbitLines);

  const labelSprites: THREE.Sprite[] = [];

  for (const data of BODIES) {
    const entity = createBody(data, orbitLines, labelSprites);
    root.add(entity.pivot);
    entities.push(entity);
  }

  const asteroids = createAsteroidBelt();
  root.add(asteroids.group);

  scene.add(root);

  return {
    root,
    entities,
    orbitLines,
    asteroids,
    labelSprites,
    setOrbitsVisible(v: boolean) {
      orbitLines.visible = v;
    },
    setLabelsVisible(v: boolean) {
      for (const s of labelSprites) s.visible = v;
    },
    setAsteroidsVisible(v: boolean) {
      asteroids.group.visible = v;
    },
    update(simDays: number, dtDays: number) {
      for (const e of entities) {
        e.update(simDays, dtDays);
      }
      asteroids.update(dtDays);
    },
    getEntity(id: string) {
      return entities.find((e) => e.data.id === id);
    },
  };
}

function createBody(
  data: BodyData,
  orbitLines: THREE.Group,
  labelSprites: THREE.Sprite[]
): BodyEntity {
  const pivot = new THREE.Group();
  pivot.name = data.id;

  const isSun = data.id === "sun";
  const radius = visualRadius(data.radius, isSun);

  const orbitFrame = new THREE.Group();
  orbitFrame.rotation.x = THREE.MathUtils.degToRad(data.inclination || 0);
  pivot.add(orbitFrame);

  const bodyGroup = new THREE.Group();
  orbitFrame.add(bodyGroup);

  let mesh: THREE.Object3D;

  if (isSun) {
    mesh = createSun(radius);
    const light = new THREE.PointLight(0xfff0dd, 2.8, 0, 0.35);
    light.position.set(0, 0, 0);
    bodyGroup.add(light);

    const ambientBoost = new THREE.PointLight(0xffcc88, 0.15, 80, 1);
    bodyGroup.add(ambientBoost);
  } else {
    mesh = createPlanetMesh(data, radius);
    if (data.atmosphere) {
      const atmosphere = createAtmosphere(radius, data.atmosphere);
      bodyGroup.add(atmosphere);
    }
  }

  bodyGroup.add(mesh);
  bodyGroup.userData.bodyId = data.id;
  mesh.userData.bodyId = data.id;
  mesh.traverse((c) => {
    c.userData.bodyId = data.id;
  });

  if (data.axialTilt) {
    mesh.rotation.z = THREE.MathUtils.degToRad(data.axialTilt);
  }

  if (data.rings) {
    const rings = createRings(radius, data.rings);
    rings.rotation.x = Math.PI / 2;
    const ringHolder = new THREE.Group();
    ringHolder.rotation.z = THREE.MathUtils.degToRad(data.axialTilt || 0);
    ringHolder.add(rings);
    bodyGroup.add(ringHolder);
  }

  const moons: MoonEntity[] = [];
  if (data.moons) {
    for (const m of data.moons) {
      const moon = createMoon(m, radius);
      bodyGroup.add(moon.pivot);
      moons.push(moon);
    }
  }

  if (!isSun && data.distance > 0) {
    const a = data.distance * AU;
    const e = data.eccentricity || 0;
    const orbit = createOrbitLine(a, e, data.color);
    orbit.rotation.x = THREE.MathUtils.degToRad(data.inclination || 0);
    orbitLines.add(orbit);
  }

  const label = createLabel(data.name);
  label.position.y = radius + 0.55;
  bodyGroup.add(label);
  labelSprites.push(label);

  const phase = hashPhase(data.id);

  const entity: BodyEntity = {
    data,
    pivot,
    bodyGroup,
    mesh,
    moons,
    label,
    radius,
    isSun,
    phase,
    update(simDays: number, dtDays: number) {
      if (!isSun && data.period > 0) {
        const a = data.distance * AU;
        const e = data.eccentricity || 0;
        const meanAnomaly = phase + (simDays / data.period) * Math.PI * 2;
        const { x, z } = keplerPosition(a, e, meanAnomaly);
        bodyGroup.position.set(x, 0, z);
      }

      if (data.rotationPeriod) {
        const spin = (dtDays / Math.abs(data.rotationPeriod)) * Math.PI * 2;
        mesh.rotation.y += data.rotationPeriod < 0 ? -spin : spin;
      }

      for (const m of moons) {
        m.update(simDays, dtDays);
      }
    },
    getWorldPosition(target = new THREE.Vector3()) {
      return bodyGroup.getWorldPosition(target);
    },
  };

  entity.update(0, 0);

  return entity;
}

function createSun(radius: number): THREE.Group {
  const group = new THREE.Group();

  const geo = new THREE.SphereGeometry(radius, 64, 64);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffcc55 });
  const core = new THREE.Mesh(geo, mat);
  group.add(core);

  const coronaMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffaa33) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.2);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float f = pow(1.0 - max(dot(vNormal, viewDir), 0.0), 2.5);
        vec3 col = uColor * (0.6 + f * 1.8);
        float alpha = 0.15 + f * 0.65;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });

  for (let i = 0; i < 3; i++) {
    const s = radius * (1.15 + i * 0.22);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(s, 48, 48), coronaMat.clone());
    const shellMat = shell.material as THREE.ShaderMaterial;
    shellMat.uniforms.uColor.value = new THREE.Color().setHSL(
      0.08 - i * 0.02,
      0.9,
      0.55 + i * 0.05
    );
    group.add(shell);
  }

  const glowGeo = new THREE.SphereGeometry(radius * 2.8, 32, 32);
  const glowMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff8811) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float f = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 3.0);
        gl_FragColor = vec4(uColor, f * 0.35);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Mesh(glowGeo, glowMat));

  return group;
}

function createPlanetMesh(data: BodyData, radius: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 48, 48);

  const map = createPlanetTexture(data);
  const mat = new THREE.MeshStandardMaterial({
    map,
    roughness: data.bands ? 0.85 : 0.7,
    metalness: 0.05,
    emissive: new THREE.Color(data.color).multiplyScalar(0.04),
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.bodyId = data.id;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

function createPlanetTexture(data: BodyData): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");

  const base = `#${data.color.toString(16).padStart(6, "0")}`;
  const sec = data.secondary
    ? `#${data.secondary.toString(16).padStart(6, "0")}`
    : base;

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  if (data.bands) {
    for (let y = 0; y < size; y++) {
      const t = y / size;
      const noise =
        Math.sin(t * 40 + Math.sin(t * 12) * 2) * 0.5 + Math.sin(t * 90) * 0.2;
      const mix = 0.5 + noise * 0.35;
      ctx.fillStyle = mixColors(base, sec, mix);
      ctx.fillRect(0, y, size, 1);
    }
    if (data.id === "jupiter") {
      ctx.fillStyle = "rgba(180, 80, 40, 0.55)";
      ctx.beginPath();
      ctx.ellipse(size * 0.62, size * 0.55, size * 0.12, size * 0.06, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (data.id === "earth") {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = sec;
    seedBlobs(ctx, size, 18, 0.08, 0.22);
    ctx.fillStyle = "rgba(230, 240, 255, 0.85)";
    ctx.fillRect(0, 0, size, size * 0.08);
    ctx.fillRect(0, size * 0.92, size, size * 0.08);
  } else if (data.id === "mars") {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = sec;
    seedBlobs(ctx, size, 12, 0.06, 0.18);
    ctx.fillStyle = "rgba(240, 240, 255, 0.35)";
    ctx.fillRect(0, 0, size, size * 0.06);
    ctx.fillRect(0, size * 0.94, size, size * 0.06);
  } else {
    ctx.fillStyle = sec;
    seedBlobs(ctx, size, 22, 0.04, 0.12);
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 2 + Math.random() * 10;
      ctx.strokeStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.12})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.1,
    size / 2,
    size / 2,
    size * 0.7
  );
  grad.addColorStop(0, "rgba(255,255,255,0.06)");
  grad.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function seedBlobs(
  ctx: CanvasRenderingContext2D,
  size: number,
  n: number,
  minR: number,
  maxR: number
): void {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = (minR + Math.random() * (maxR - minR)) * size;
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      r,
      r * (0.5 + Math.random() * 0.7),
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
}

function createAtmosphere(radius: number, color: number): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float f = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 2.8);
        gl_FragColor = vec4(uColor, f * 0.55);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.08, 32, 32), mat);
}

function createRings(planetRadius: number, ringData: RingsData): THREE.Mesh {
  const inner = planetRadius * ringData.inner;
  const outer = planetRadius * ringData.outer;
  const geo = new THREE.RingGeometry(inner, outer, 128, 4);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.sqrt(x * x + y * y);
    uv.setXY(i, (r - inner) / (outer - inner), 0.5);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 8;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  for (let x = 0; x < 512; x++) {
    const t = x / 512;
    const gap = Math.abs(t - 0.55) < 0.04 ? 0.05 : 1;
    const noise = 0.55 + Math.sin(t * 80) * 0.15 + Math.sin(t * 200) * 0.1;
    const a = noise * gap * ringData.opacity;
    const c = new THREE.Color(ringData.color);
    ctx.fillStyle = `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},${a})`;
    ctx.fillRect(x, 0, 1, 8);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  return new THREE.Mesh(geo, mat);
}

function createMoon(m: MoonData, parentRadius: number): MoonEntity {
  const pivot = new THREE.Group();
  const r = Math.max(0.035, m.radius);
  const geo = new THREE.SphereGeometry(r, 16, 16);
  const mat = new THREE.MeshStandardMaterial({
    color: m.color,
    roughness: 0.9,
    metalness: 0.05,
  });
  const mesh = new THREE.Mesh(geo, mat);
  pivot.add(mesh);

  const dist = parentRadius + m.distance * AU * 0.08 + 0.25;
  const phase = hashPhase(m.id);

  return {
    pivot,
    mesh,
    data: m,
    update(simDays: number) {
      const angle = phase + (simDays / m.period) * Math.PI * 2;
      mesh.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      mesh.rotation.y += 0.02;
    },
  };
}

function createOrbitLine(a: number, e: number, color: number): THREE.Line {
  const points: THREE.Vector3[] = [];
  const segments = 256;
  for (let i = 0; i <= segments; i++) {
    const M = (i / segments) * Math.PI * 2;
    const { x, z } = keplerPosition(a, e, M);
    points.push(new THREE.Vector3(x, 0, z));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.22,
  });
  return new THREE.Line(geo, mat);
}

function createLabel(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = "600 28px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillText(text, 129, 34);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillText(text, 128, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.55, 1);
  sprite.center.set(0.5, 0);
  return sprite;
}

function createAsteroidBelt(): AsteroidBelt {
  const count = 2800;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const radii = new Float32Array(count);
  const speeds = new Float32Array(count);

  const color = new THREE.Color();
  const inner = 2.1 * AU;
  const outer = 3.3 * AU;

  for (let i = 0; i < count; i++) {
    const r = inner + Math.random() * (outer - inner);
    const angle = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * 1.2;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * r;

    phases[i] = angle;
    radii[i] = r;
    speeds[i] = (1 / Math.pow(r / AU, 1.5)) * 0.02;

    const shade = 0.35 + Math.random() * 0.35;
    color.setRGB(shade * 1.05, shade * 0.95, shade * 0.85);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.12,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);
  const group = new THREE.Group();
  group.add(points);

  return {
    group,
    update(dtDays: number) {
      if (!group.visible) return;
      const posAttr = geo.attributes.position;
      const pos = posAttr.array as Float32Array;
      for (let i = 0; i < count; i++) {
        phases[i] += speeds[i] * dtDays;
        const r = radii[i];
        pos[i * 3] = Math.cos(phases[i]) * r;
        pos[i * 3 + 2] = Math.sin(phases[i]) * r;
      }
      posAttr.needsUpdate = true;
    },
  };
}
