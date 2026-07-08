# Cosmos — Solar System Simulator

An interactive 3D solar system built with [Three.js](https://threejs.org/), [TypeScript](https://www.typescriptlang.org/), and [Vite](https://vitejs.dev/). Explore the Sun, planets, moons, and asteroid belt with a glassmorphic HUD, time controls, and bloom lighting.

## Features

- **Full solar system** — Sun, 8 planets, major moons, and an asteroid belt
- **Orbital motion** — Keplerian-style orbits with inclination and eccentricity
- **Time travel** — Play/pause, reset, and scale from realtime to epoch speeds
- **Camera focus** — Click a body or use the sidebar to fly the camera in
- **Toggles** — Orbits, labels, asteroids, and bloom post-processing
- **HUD** — Simulated date, FPS, body list, and detail panels

## Stack

| Tool | Role |
|------|------|
| Three.js | WebGL scene, materials, OrbitControls, bloom |
| TypeScript | Strict typing across app, scene, and data |
| Vite | Dev server and production build |
| Vitest | Unit tests for pure math and formatters |

## Quick start

```bash
# Install dependencies
npm install

# Dev server (hot reload)
npm run dev

# Typecheck
npm run typecheck

# Unit tests
npm test

# Production build → dist/
npm run build

# Preview production build
npm run preview
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Controls

| Action | How |
|--------|-----|
| Orbit camera | Drag |
| Zoom | Scroll |
| Pan | Right-drag / two-finger |
| Select body | Click in the scene or pick from **Bodies** |
| Focus camera | **Focus camera** in the details panel |
| Play / pause | Transport button or `Space` |
| Time scale | Slider or presets (Pause → Epoch) |
| System overview | Home button in the bottom bar |

## Project layout

```
ssolar/
├── index.html              # Shell + HUD markup
├── public/                 # Static assets (favicon)
├── src/
│   ├── main.ts             # Renderer, camera, sim loop
│   ├── style.css           # HUD and layout styles
│   ├── data/
│   │   ├── bodies.ts       # Body metadata + visualRadius
│   │   └── bodies.test.ts
│   ├── scene/
│   │   ├── math.ts         # Kepler, hashPhase, easeInOut
│   │   ├── math.test.ts
│   │   ├── solarSystem.ts
│   │   └── starfield.ts
│   └── ui/
│       ├── format.ts       # Time/speed/date formatters
│       ├── format.test.ts
│       └── hud.ts
├── package.json
└── tsconfig.json
```

## License

Private experiment — all rights reserved unless otherwise noted.
