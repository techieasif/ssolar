import * as THREE from "three";
import { BODIES, AU, visualRadius } from "../data/bodies.js";

/**
 * Build the full solar system: sun, planets, moons, orbits, asteroids.
 */
export function createSolarSystem(scene) {
  const root = new THREE.Group();
  root.name = "solarSystem";

  const entities = [];
  const orbitLines = new THREE.Group();
  orbitLines.name = "orbits";
  root.add(orbitLines);

  const labelSprites = [];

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
    setOrbitsVisible(v) {
      orbitLines.visible = v;
    },
    setLabelsVisible(v) {
      for (const s of labelSprites) s.visible = v;
    },
    setAsteroidsVisible(v) {
      asteroids.group.visible = v;
    },
    update(simDays, dtDays) {
      for (const e of entities) {
        e.update(simDays, dtDays);
      }
      asteroids.update(dtDays);
    },
    getEntity(id) {
      return entities.find((e) => e.data.id === id);
    },
  };
}

function createBody(data, orbitLines, labelSprites) {
  const pivot = new THREE.Group();
  pivot.name = data.id;

  const isSun = data.id === "sun";
  const radius = visualRadius(data.radius, isSun);

  // Orbital frame: incline then place on semi-major axis
  const orbitFrame = new THREE.Group();
  orbitFrame.rotation.x = THREE.MathUtils.degToRad(data.inclination || 0);
  pivot.add(orbitFrame);

  const bodyGroup = new THREE.Group();
  orbitFrame.add(bodyGroup);

  let mesh;
  let glow = null;
  let atmosphere = null;

  if (isSun) {
    mesh = createSun(radius);
    // Strong point light from the sun
    const light = new THREE.PointLight(0xfff0dd, 2.8, 0, 0.35);
    light.position.set(0, 0, 0);
    bodyGroup.add(light);

    // Soft fill so night sides aren't pure black
    const ambientBoost = new THREE.PointLight(0xffcc88, 0.15, 80, 1);
    bodyGroup.add(ambientBoost);
  } else {
    mesh = createPlanetMesh(data, radius);
    if (data.atmosphere) {
      atmosphere = createAtmosphere(radius, data.atmosphere);
      bodyGroup.add(atmosphere);
    }
  }

  bodyGroup.add(mesh);
  bodyGroup.userData.bodyId = data.id;
  mesh.userData.bodyId = data.id;
  mesh.traverse((c) => {
    c.userData.bodyId = data.id;
  });

  // Axial tilt
  if (data.axialTilt) {
    mesh.rotation.z = THREE.MathUtils.degToRad(data.axialTilt);
  }

  // Rings
  if (data.rings) {
    const rings = createRings(radius, data.rings);
    rings.rotation.x = Math.PI / 2;
    // Apply axial tilt to rings with the planet
    const ringHolder = new THREE.Group();
    ringHolder.rotation.z = THREE.MathUtils.degToRad(data.axialTilt || 0);
    ringHolder.add(rings);
    bodyGroup.add(ringHolder);
  }

  // Moons
  const moons = [];
  if (data.moons) {
    for (const m of data.moons) {
      const moon = createMoon(m, radius);
      bodyGroup.add(moon.pivot);
      moons.push(moon);
    }
  }

  // Orbit path
  if (!isSun && data.distance > 0) {
    const a = data.distance * AU;
    const e = data.eccentricity || 0;
    const orbit = createOrbitLine(a, e, data.color);
    orbit.rotation.x = THREE.MathUtils.degToRad(data.inclination || 0);
    orbitLines.add(orbit);
  }

  // Label
  const label = createLabel(data.name);
  label.position.y = radius + 0.55;
  bodyGroup.add(label);
  labelSprites.push(label);

  // Initial position from mean anomaly-ish (seed by id hash)
  const phase = hashPhase(data.id);

  const entity = {
    data,
    pivot,
    bodyGroup,
    mesh,
    moons,
    label,
    radius,
    isSun,
    phase,
    update(simDays, dtDays) {
      if (!isSun && data.period > 0) {
        const a = data.distance * AU;
        const e = data.eccentricity || 0;
        // Mean anomaly advances with period
        const meanAnomaly = phase + (simDays / data.period) * Math.PI * 2;
        const { x, z } = keplerPosition(a, e, meanAnomaly);
        bodyGroup.position.set(x, 0, z);
      }

      // Spin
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

  // Seed initial position
  entity.update(0, 0);

  return entity;
}

function keplerPosition(a, e, M) {
  // Solve Kepler's equation for eccentric anomaly (few Newton iterations)
  let E = M;
  for (let i = 0; i < 6; i++) {
    E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  const x = a * (Math.cos(E) - e);
  const z = a * Math.sqrt(1 - e * e) * Math.sin(E);
  return { x, z };
}

function createSun(radius) {
  const group = new THREE.Group();

  const geo = new THREE.SphereGeometry(radius, 64, 64);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffcc55 });
  const core = new THREE.Mesh(geo, mat);
  group.add(core);

  // Procedural glowing corona shells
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
        // approximate view-space fresnel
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
    shell.material.uniforms.uColor.value = new THREE.Color().setHSL(0.08 - i * 0.02, 0.9, 0.55 + i * 0.05);
    group.add(shell);
  }

  // Outer soft glow billboard-like sphere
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

function createPlanetMesh(data, radius) {
  const geo = new THREE.SphereGeometry(radius, 48, 48);

  // Canvas-based procedural texture for interest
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

function createPlanetTexture(data) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const base = `#${data.color.toString(16).padStart(6, "0")}`;
  const sec = data.secondary
    ? `#${data.secondary.toString(16).padStart(6, "0")}`
    : base;

  // Base fill
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  if (data.bands) {
    // Gas giant bands
    for (let y = 0; y < size; y++) {
      const t = y / size;
      const noise =
        Math.sin(t * 40 + Math.sin(t * 12) * 2) * 0.5 +
        Math.sin(t * 90) * 0.2;
      const mix = 0.5 + noise * 0.35;
      ctx.fillStyle = mixColors(base, sec, mix);
      ctx.fillRect(0, y, size, 1);
    }
    // Storm swirl (Jupiter Great Red Spot-ish)
    if (data.id === "jupiter") {
      ctx.fillStyle = "rgba(180, 80, 40, 0.55)";
      ctx.beginPath();
      ctx.ellipse(size * 0.62, size * 0.55, size * 0.12, size * 0.06, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (data.id === "earth") {
    // Simple continents + oceans
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = sec;
    seedBlobs(ctx, size, 18, 0.08, 0.22);
    // Ice caps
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
    // Rocky mottling
    ctx.fillStyle = sec;
    seedBlobs(ctx, size, 22, 0.04, 0.12);
    // Subtle craters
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

  // Soft limb darkening gradient overlay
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

function seedBlobs(ctx, size, n, minR, maxR) {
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

function mixColors(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255,
    ag = (pa >> 8) & 255,
    ab = pa & 255;
  const br = (pb >> 16) & 255,
    bg = (pb >> 8) & 255,
    bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

function createAtmosphere(radius, color) {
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

function createRings(planetRadius, ringData) {
  const inner = planetRadius * ringData.inner;
  const outer = planetRadius * ringData.outer;
  const geo = new THREE.RingGeometry(inner, outer, 128, 4);

  // UV fix for ring texture look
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
  for (let x = 0; x < 512; x++) {
    const t = x / 512;
    const gap = Math.abs(t - 0.55) < 0.04 ? 0.05 : 1; // Cassini-ish division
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

function createMoon(m, parentRadius) {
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
    update(simDays) {
      const angle = phase + (simDays / m.period) * Math.PI * 2;
      mesh.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      mesh.rotation.y += 0.02;
    },
  };
}

function createOrbitLine(a, e, color) {
  const points = [];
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

function createLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = "600 28px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Soft shadow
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

function createAsteroidBelt() {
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
    // Keplerian-ish: closer asteroids orbit faster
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
    update(dtDays) {
      if (!group.visible) return;
      const pos = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        phases[i] += speeds[i] * dtDays;
        const r = radii[i];
        pos[i * 3] = Math.cos(phases[i]) * r;
        pos[i * 3 + 2] = Math.sin(phases[i]) * r;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

function hashPhase(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((h >>> 0) % 1000) / 1000 * Math.PI * 2;
}
