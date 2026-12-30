import { Frustum, Matrix4, Sphere, type Camera, type Object3D, type Vector3 } from "three";
import type { RenderTier } from "../engine/quality";

export type PetLod = 0 | 1 | 2 | 3;

/** Distance in metres. An explicit last level preserves the original authored ladder. */
export function petDetail(distance: number, previous?: PetLod, last?: 2 | 3): PetLod {
  if (last !== undefined) {
    if (last === 3 && distance >= (previous === 3 ? 31 : 35)) return 3;
    if (distance >= (previous !== undefined && previous >= 2 ? 20 : 23)) return 2;
    return distance >= (previous === 0 ? 10 : 8) ? 1 : 0;
  }
  if (distance >= (previous === undefined ? 20 : previous >= 2 ? 18 : 22)) return 2;
  return distance >= (previous === undefined ? 8 : previous === 0 ? 9 : 7) ? 1 : 0;
}

/** Adjust mesh selection only. Follow distances, animation speed and VFX use real metres. */
export function petLodDistance(
  distance: number,
  tier: RenderTier,
  local: boolean,
  mounted: boolean,
) {
  if (tier === "LOW") {
    // Reserve close-ups on constrained devices for the player and nearby riders.
    if (!local && !mounted) return Math.max(10, distance * 1.3);
    return distance * (local ? 1.25 : 1.6);
  }
  if (tier === "HIGH" && distance < 20) {
    // Stretch the near range to 11 m without shifting the far boundary.
    return distance < 11 ? distance * (8 / 11) : 8 + ((distance - 11) * 12) / 9;
  }
  return distance;
}

export function petInRange(distance: number, wasVisible: boolean) {
  return distance <= (wasVisible ? 43 : 40);
}

// One frustum per view, including all remote riders. Read the current camera transform
// before Three's render pass so a turn does not briefly expose a missing companion.
const views = new WeakMap<Camera, { time: number; frustum: Frustum }>();
const projection = new Matrix4(),
  bounds = new Sphere();

export function petInView(camera: Camera, time: number, position: Vector3, radius: number) {
  let view = views.get(camera);
  if (!view) {
    view = { time: -Infinity, frustum: new Frustum() };
    views.set(camera, view);
  }
  if (time !== view.time) {
    camera.updateWorldMatrix(true, false);
    view.frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    view.time = time;
  }
  bounds.center.copy(position);
  bounds.center.y += radius * 0.35;
  bounds.radius = radius;
  return view.frustum.intersectsSphere(bounds);
}

/** Only the visual sample is scheduled. Position, steering, gameplay and presence run every frame. */
export class PetAnimationClock {
  private band?: PetLod;
  private elapsed = 0;
  private credit = 0;
  private visible = false;
  private readonly phase: number;

  constructor(seed: number) {
    // Stagger crowds instead of evaluating every far skeleton on the same frame.
    this.phase = (seed * 0.61803398875) % 1;
  }

  step(dt: number, distance: number, visible: boolean, local: boolean, mounted: boolean) {
    if (!visible && !local) {
      this.visible = false;
      this.elapsed = 0;
      return 0;
    }
    this.band = petDetail(distance, this.visible ? this.band : undefined);
    const rate = local || this.band === 0 ? 0 : this.band === 1 ? (mounted ? 30 : 24) : 15;
    this.elapsed += dt;
    if (!this.visible || !rate) {
      this.visible = true;
      this.credit = this.phase;
    } else {
      this.credit += dt * rate;
      if (this.credit < 1 - 1e-7) return 0;
      this.credit = Math.max(0, this.credit - Math.floor(this.credit + 1e-7));
    }
    // The gait needs the elapsed time, not just the last frame's delta.
    const elapsed = this.elapsed;
    this.elapsed = 0;
    return elapsed;
  }
}

// Revisit a rig only when a delayed GLB, fallback or mesh swap installs a new
// set of casters. Remember only shadows we muted so VFX never acquire shadows.
const muted = new WeakMap<Object3D, { level: unknown; parts: Object3D[] }>();
export function petShadows(root: Object3D, tier: RenderTier, local: boolean, distance: number) {
  if (local) return;
  const level = root.userData["lod"] ?? root.userData["fallback"];
  const previous = muted.get(root);
  if (tier !== "LOW" && distance < (previous ? 18 : 22)) {
    if (previous) {
      for (const part of previous.parts) {
        // Hybrid LOD2 also suppresses shadows on private, deformable meshes.
        if (
          typeof level !== "number" ||
          level < 2 ||
          (!root.userData["hybrid"] && !("isSkinnedMesh" in part))
        )
          part.castShadow = true;
      }
      muted.delete(root);
    }
    return;
  }
  if (previous && previous.level === level) return;
  const parts = previous?.parts ?? [];
  root.traverse((part) => {
    if (part.castShadow) {
      if (!parts.includes(part)) parts.push(part);
      part.castShadow = false;
    }
  });
  muted.set(root, { level, parts });
}
