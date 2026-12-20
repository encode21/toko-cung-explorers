import { MathUtils, Quaternion, type Object3D, type Vector3 } from "three";

// Ease back into the regular walking orbit between the stairs and the horse trail.
export function craterLook(x: number, z: number) {
  return 1 - MathUtils.smoothstep((x + 5410) ** 2 + (z + 5430) ** 2, 360 ** 2, 420 ** 2);
}

export function craterPitch(pitch: number, strength: number) {
  return MathUtils.clamp(pitch, -1.5, MathUtils.lerp(0.78, 1.5, strength));
}

/** Raise the boom over the handrail. Return how far to aim beyond the
 * player AFTER sweeping the boom from the player's side of the fence. */
export function craterOrbit(
  eye: Vector3,
  pivot: Vector3,
  back: Vector3,
  pitch: number,
  distance: number,
  strength: number,
) {
  const orbit = Math.max(0, pitch);
  const peek = strength * MathUtils.smoothstep(orbit, 0.25, 1.13);
  pivot.y += 0.55 * strength;
  eye.copy(pivot).addScaledVector(back, distance * Math.cos(orbit));
  eye.y += 0.35 + 0.85 * distance * Math.sin(orbit) + 2.2 * peek;
  // Even at full downward tilt the vent stays inside the 58° vertical FOV.
  const reach = distance * (0.9 - 0.3 * MathUtils.smoothstep(orbit, 1.14, 1.55));
  return peek * (reach + 0.34 * Math.max(0, 5.6 - distance));
}

// Both rigs face +Z. Restore the exact animated rotation before the next mixer
// update, including when the idle clip leaves the head track untouched.
export function createCraterGaze() {
  let rig: Object3D | undefined, head: Object3D | undefined;
  const base = new Quaternion();
  let applied = false;
  let tilt = 0;
  return {
    restore() {
      if (applied && head) head.quaternion.copy(base);
      applied = false;
    },
    set(pitch: number, strength: number) {
      tilt = strength * MathUtils.clamp((pitch - 0.18) * 0.44, -0.49, 0.49);
    },
    apply(scene: Object3D) {
      if (!tilt) return;
      if (scene !== rig) {
        rig = scene;
        head = scene.getObjectByName("Head");
      }
      if (!head) return;
      base.copy(head.quaternion);
      head.rotateX(tilt);
      applied = true;
    },
  };
}
