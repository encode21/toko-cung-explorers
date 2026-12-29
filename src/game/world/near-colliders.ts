import type { RapierCollider, RapierRigidBody } from "@react-three/rapier";

// Past every ride's stopping distance, camera sweep and summon search.
const RANGE = 120;
const KEEP = 150;
/** Recheck after this much travel. It stays well inside the spare range. */
const STEP = 10;

type Box = { collider: RapierCollider; x: number; z: number; hx: number; hz: number; on: boolean };
type Point = readonly [number, number, number];

/**
 * The city has thousands of fixed colliders and physics pays for all of them on each step.
 * Keep only the ones around the player switched on. Meshes are unaffected.
 */
export function createNearColliders() {
  const bodies = new Map<RapierRigidBody, Box[]>();
  let center: Point | undefined;
  let settling = false;
  // A new body reports its turned position only after its first step.
  let fresh = false;

  function boxes(body: RapierRigidBody) {
    return Array.from({ length: body.numColliders() }, (_, i): Box => {
      const collider = body.collider(i);
      const { x, z } = collider.translation();
      const half = collider.halfExtents() ?? { x: Infinity, y: 0, z: Infinity };
      // Stations and LRT piers are turned or sloped, so use a radius that fits any rotation.
      const { y: turn, w } = collider.rotation();
      const straight = Math.abs(turn) < 1e-4 && Math.abs(w) > 0.9999;
      const radius = Math.hypot(half.x, half.y, half.z);
      return {
        collider,
        x,
        z,
        hx: straight ? half.x : radius,
        hz: straight ? half.z : radius,
        on: true,
      };
    });
  }

  return {
    add(body: RapierRigidBody) {
      bodies.set(body, []);
      center = undefined;
      fresh = true;
    },
    remove(body: RapierRigidBody) {
      bodies.delete(body);
    },
    /** Returns false until a physics step has made newly enabled colliders solid. */
    update(at: Point) {
      if (fresh) return !settling;
      if (!center || Math.hypot(at[0] - center[0], at[2] - center[2]) >= STEP) {
        center = [at[0], at[1], at[2]];
        for (const [body, known] of bodies) {
          const list = known.length === body.numColliders() ? known : boxes(body);
          if (list !== known) bodies.set(body, list);
          for (const box of list) {
            const distance = Math.hypot(
              Math.max(0, Math.abs(at[0] - box.x) - box.hx),
              Math.max(0, Math.abs(at[2] - box.z) - box.hz),
            );
            const on = distance < (box.on ? KEEP : RANGE);
            if (on === box.on) continue;
            box.on = on;
            box.collider.setEnabled(on);
            if (on) settling = true;
          }
        }
      }
      return !settling;
    },
    stepped() {
      settling = fresh = false;
    },
  };
}

export const cityColliders = createNearColliders();
