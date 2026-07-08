/// <reference types="vite/client" />

import type { Scene, PerspectiveCamera } from "three";
import type { SolarSystem } from "./scene/solarSystem";

declare global {
  interface Window {
    __cosmos?: {
      scene: Scene;
      camera: PerspectiveCamera;
      solar: SolarSystem;
      simDays: () => number;
    };
  }
}

export {};
