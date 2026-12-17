import { Float32BufferAttribute, type BufferGeometry, type Mesh, type Object3D } from "three";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "../../vehicles/definitions.ts";
import { MAX_HEIGHT, minHeight, STOCK_SIZE, type WheelSizes } from "../../vehicles/tuning.ts";

export const wheelSizeAt = (sizes: WheelSizes | undefined, z: number) =>
  sizes?.[z > 0 ? "front" : "rear"] ?? STOCK_SIZE;

export function wheelDimensions(sizes: WheelSizes | undefined, z: number) {
  const { wheelSize, rimSize, width } = wheelSizeAt(sizes, z);
  const tire = 1 + wheelSize / 100;
  return { tire, rim: tire * (1 + rimSize / 100), width: 1 + width / 100, bead: rimSize / 100 };
}

// Let the larger axle set the body's resting height. The two axles can
// have different factory radii (McLaren) and independently adjusted tires.
export function chassisLift(model: VehicleKind, cm: number, sizes?: WheelSizes) {
  const minimum = minHeight(model);
  const suspension = Number.isFinite(cm) ? Math.max(minimum, Math.min(MAX_HEIGHT, cm)) : 0;
  if (!sizes) return suspension / 100;
  const change = Math.max(
    ...VEHICLE_DEFINITIONS[model].wheels.map(
      ([, radius, z]) => radius * wheelSizeAt(sizes, z).wheelSize,
    ),
  );
  return Math.max(minimum, suspension + change) / 100;
}

// A shared relative morph moves the tire's inner bead with the rim, fading
// to zero at the tread. UVs, tread diameter and the cached GLB stay intact.
// Dragging the slider changes only one influence per wheel.
const profiles = new WeakMap<BufferGeometry, BufferGeometry>();
function tireProfile(source: BufferGeometry) {
  const cached = profiles.get(source);
  if (cached) return cached;
  const geometry = source.clone();
  const p = geometry.getAttribute("position");
  const delta = new Float32BufferAttribute(new Float32Array(3 * p.count), 3);
  let inner = Infinity,
    outer = 0;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getY(i), p.getZ(i));
    inner = Math.min(inner, r);
    outer = Math.max(outer, r);
  }
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      z = p.getZ(i),
      r = Math.hypot(y, z);
    const factor = (inner * (outer - r)) / (r * (outer - inner) || 1);
    delta.setXYZ(i, 0, y * factor, z * factor);
  }
  // The allowed range cannot grow beyond the original silhouette.
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [delta];
  profiles.set(source, geometry);
  return geometry;
}

export function fitBead(tire: Mesh, adjustment: number) {
  if (!tire.morphTargetInfluences && adjustment) {
    tire.geometry = tireProfile(tire.geometry);
    tire.updateMorphTargets();
  }
  if (tire.morphTargetInfluences) tire.morphTargetInfluences[0] = adjustment;
}

// Save transforms before the first adjustment so edits never compound.
// These GLBs have an X axle. Some steering pivots sit off-center in X.
function wheelMount(wheel: Object3D, brake: Object3D) {
  const tire = wheel.getObjectByName(wheel.name + "-rubber") as Mesh;
  const centerX = tire.position.x;
  const parts = [...wheel.children, ...brake.children].map((part) => ({
    part,
    origin: part.position.clone(),
    scale: part.scale.clone(),
  }));
  const { y: radius, z } = wheel.position;
  return (lift: number, sizes?: WheelSizes) => {
    const size = wheelDimensions(sizes, z);
    wheel.position.y = brake.position.y = radius * size.tire - lift;
    for (const { part, origin, scale } of parts) {
      const radial = part === tire ? size.tire : size.rim;
      part.scale.set(scale.x * size.width, scale.y * radial, scale.z * radial);
      part.position.set(
        centerX + (origin.x - centerX) * size.width,
        origin.y * radial,
        origin.z * radial,
      );
    }
    fitBead(tire, size.bead);
  };
}

export function wheelFitting(wheels: Object3D[], calipers: Object3D[]) {
  let mounts: ReturnType<typeof wheelMount>[] | undefined;
  return (lift = 0, sizes?: WheelSizes) => {
    if (!mounts && !lift && !sizes) return;
    mounts ??= wheels.map((wheel, i) => wheelMount(wheel, calipers[i]!));
    for (const resize of mounts) resize(lift, sizes);
  };
}
