import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Box3,
  CircleGeometry,
  DataTexture,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
  type Object3D,
} from "three";
import { useGameSettings } from "@/state/game-settings";
import { renderedVehicles } from "../../vehicles/runtime";
import { reducedMotion } from "../../vehicles/visual";

/** Share of the blur at a speed in m/s. Spokes stop reading as spokes at about 40 km/h. */
export const wheelSmear = (speed: number) => {
  const t = Math.min(1, Math.max(0, (Math.abs(speed) - 8) / 14));
  return t * t * (3 - 2 * t);
};

const geometry = new CircleGeometry(1, 40);
let smear: DataTexture | undefined;
/** Spokes at speed: soft rings with the hub still visible. */
function smearMap() {
  if (smear) return smear;
  const size = 128,
    data = new Uint8Array(size * size * 4);
  const step = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const ring = 0.78 + 0.13 * Math.sin(r * 31) + 0.09 * Math.sin(r * 73 + 1);
      const k = (y * size + x) * 4;
      data.fill(255 * ring, k, k + 3);
      data[k + 3] = 255 * step(0.1, 0.34, r) * (1 - step(0.86, 1, r));
    }
  smear = new DataTexture(data, size, size);
  smear.colorSpace = SRGBColorSpace;
  smear.generateMipmaps = true;
  smear.needsUpdate = true;
  return smear;
}

const box = new Box3(),
  part = new Box3(),
  size = new Vector3();
/** Radius of the rim and its outer face, in the wheel's own space. */
function rimOf(wheel: Object3D) {
  wheel.updateWorldMatrix(true, true);
  const toWheel = wheel.matrixWorld.clone().invert();
  box.makeEmpty();
  wheel.traverse((o) => {
    if (!(o instanceof Mesh) || /rubber|tire|tyre/i.test(`${o.name} ${o.material.name}`)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    part.copy(o.geometry.boundingBox!).applyMatrix4(toWheel.clone().multiply(o.matrixWorld));
    box.union(part);
  });
  if (box.isEmpty()) return;
  box.getSize(size);
  return { radius: Math.min(size.y, size.z) / 2, inner: box.min.x, outer: box.max.x };
}

/**
 * Covers turning spokes with a disc that fades in with speed. It looks the same at every angle,
 * so it simply hangs on the wheel. `fitting` changes when the wheels are resized or replaced.
 */
export function useWheelBlur(
  wheels: readonly Object3D[],
  rideId: string | undefined,
  both: boolean,
  fitting?: unknown,
) {
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        transparent: true,
        depthWrite: false,
        opacity: 0,
        color: "#6d7276",
        metalness: 0.35,
        roughness: 0.5,
        side: DoubleSide,
      }),
    [],
  );
  const discs = useMemo<Mesh[]>(() => [], []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    if (!rideId) return;
    material.map = smearMap();
    for (const wheel of wheels) {
      const rim = rimOf(wheel);
      if (!rim) continue;
      const disc = new Mesh(geometry, material);
      disc.name = "wheel-blur";
      disc.rotation.y = Math.PI / 2;
      disc.scale.setScalar(rim.radius);
      // Thin motorcycle wheels are seen from both sides, a car wheel only from outside.
      disc.position.x = both
        ? (rim.inner + rim.outer) / 2
        : wheel.position.x < 0
          ? rim.inner - 0.004
          : rim.outer + 0.004;
      disc.visible = false;
      wheel.add(disc);
      discs.push(disc);
    }
    return () => {
      for (const disc of discs.splice(0)) disc.removeFromParent();
    };
  }, [wheels, rideId, both, fitting, material, discs]);
  useFrame(() => {
    if (!discs.length) return;
    const on = useGameSettings.getState().motionBlur && !reducedMotion();
    const amount = on ? wheelSmear(renderedVehicles.get(rideId!)?.speed ?? 0) : 0;
    material.opacity = amount * (both ? 0.6 : 0.82);
    for (const disc of discs) disc.visible = amount > 0.02;
  });
}
