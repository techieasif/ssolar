import * as THREE from "three";

/**
 * Multi-layer starfield + subtle Milky Way band.
 */
export function createStarfield(scene) {
  const group = new THREE.Group();
  group.name = "starfield";

  // Distant dense star field
  group.add(makeStars(12000, 400, 900, 0.35, 1.1));
  // Mid stars — brighter, fewer
  group.add(makeStars(3500, 280, 550, 0.55, 1.6));
  // Near bright stars
  group.add(makeStars(800, 200, 400, 0.9, 2.4, true));
  // Milky Way glow band
  group.add(makeMilkyWay());
  // Sparse colorful nebula points
  group.add(makeNebulaPoints());

  scene.add(group);
  return group;
}

function makeStars(count, minR, maxR, minSize, maxSize, colorful = false) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    // Spherical shell distribution
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const r = minR + Math.random() * (maxR - minR);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);

    if (colorful && Math.random() < 0.35) {
      // Spectral variety: blue-white, white, yellow, orange, red
      const roll = Math.random();
      if (roll < 0.25) color.setHSL(0.6, 0.55, 0.85); // blue
      else if (roll < 0.5) color.setHSL(0.12, 0.7, 0.8); // gold
      else if (roll < 0.7) color.setHSL(0.05, 0.8, 0.7); // orange
      else if (roll < 0.85) color.setHSL(0.0, 0.75, 0.65); // red
      else color.setHSL(0.55, 0.2, 0.95); // white-blue
    } else {
      const t = 0.75 + Math.random() * 0.25;
      color.setRGB(t, t, t * (0.95 + Math.random() * 0.05));
    }

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
    sizes[i] = minSize + Math.random() * (maxSize - minSize);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("size", new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute vec3 color;
      varying vec3 vColor;
      uniform float uPixelRatio;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * uPixelRatio * (220.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float alpha = smoothstep(0.5, 0.08, d);
        // Soft core
        float core = smoothstep(0.2, 0.0, d);
        vec3 col = vColor + core * 0.35;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha * 0.95);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return new THREE.Points(geo, mat);
}

function makeMilkyWay() {
  const count = 6000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    // Flattened galactic plane with noise
    const angle = Math.random() * Math.PI * 2;
    const r = 350 + Math.random() * 500;
    const thickness = (Math.random() - 0.5) * 80 * (0.3 + Math.random());
    // Density higher toward center of band
    const bandWarp = Math.sin(angle * 2.3) * 40 + Math.cos(angle * 5.1) * 20;

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = thickness + bandWarp * 0.15;
    positions[i * 3 + 2] = Math.sin(angle) * r * 0.55;

    // Soft blue-purple-pink nebular hues
    const h = 0.55 + Math.random() * 0.15;
    const s = 0.25 + Math.random() * 0.35;
    const l = 0.45 + Math.random() * 0.35;
    color.setHSL(h, s, l);

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 1.8,
    vertexColors: true,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);
  points.rotation.z = 0.35;
  points.rotation.x = 0.15;
  return points;
}

function makeNebulaPoints() {
  const count = 400;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const elev = (Math.random() - 0.5) * 0.8;
    const r = 450 + Math.random() * 400;
    positions[i * 3] = Math.cos(angle) * Math.cos(elev) * r;
    positions[i * 3 + 1] = Math.sin(elev) * r * 0.4;
    positions[i * 3 + 2] = Math.sin(angle) * Math.cos(elev) * r;

    const hues = [0.75, 0.55, 0.95, 0.08];
    color.setHSL(hues[i % hues.length], 0.6, 0.55);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 4.5,
      vertexColors: true,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
  );
}
