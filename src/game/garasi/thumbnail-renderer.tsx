/** @jsxImportSource @/game/jsx */
import { createRoot, extend } from "@react-three/fiber";
import {
  HemisphereLight,
  DirectionalLight,
  Group,
  Mesh,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  BoxGeometry,
} from "three";
import { OptionalAsset } from "../engine/OptionalAsset";
import type { VehicleAppearance } from "../vehicles/thumbnails";
import { VehicleStill } from "./VehicleStill";

// One offscreen context per batch, sharing the GLB and part caches with the world.
let root: ReturnType<typeof createRoot<HTMLCanvasElement>> | undefined;
let idle: number | undefined;
let sequence = 0;
let queue = Promise.resolve<string | undefined>(undefined);

extend({
  HemisphereLight,
  DirectionalLight,
  Group,
  Mesh,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  BoxGeometry,
});

async function createStudio() {
  const studio = createRoot(document.createElement("canvas"));
  try {
    return await studio.configure({
      gl: { alpha: true, antialias: true, powerPreference: "low-power" },
      dpr: 1,
      frameloop: "never",
      orthographic: true,
      size: { width: 288, height: 156, top: 0, left: 0 },
    });
  } catch (error) {
    studio.unmount();
    throw error;
  }
}

async function capture(vehicle: VehicleAppearance) {
  window.clearTimeout(idle);
  root ??= await createStudio();
  const renderer = root;
  try {
    return await new Promise<string | undefined>((resolve) => {
      const timer = window.setTimeout(() => finish(), 15000);
      const finish = (src?: string) => {
        window.clearTimeout(timer);
        resolve(src);
      };
      renderer.render(
        <OptionalAsset key={++sequence} onError={() => finish()}>
          <VehicleStill vehicle={vehicle} finish={finish} />
        </OptionalAsset>,
      );
    });
  } finally {
    renderer.render(null);
    idle = window.setTimeout(() => {
      renderer.unmount();
      root = undefined;
    }, 5000);
  }
}

export function renderThumbnail(vehicle: VehicleAppearance) {
  // A failed model or unavailable WebGL leaves the catalogue image in place
  // and must not block the next card.
  queue = queue.then(() => capture(vehicle)).catch(() => undefined);
  return queue;
}
