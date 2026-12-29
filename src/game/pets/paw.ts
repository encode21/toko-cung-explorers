import {
  BufferAttribute,
  DynamicDrawUsage,
  Group,
  MathUtils,
  Sphere,
  Vector3,
  type Mesh,
} from "three";
import { softKnee, type GroundGait } from "./gait";

// Blend the two bends on one continuous surface, keeping the markings attached
// to the limb. Positions and normals always start from the bind pose.
function legSkin(mesh: Mesh, length: number, thigh: Group) {
  const pos = mesh.geometry.getAttribute("position");
  const normal = mesh.geometry.getAttribute("normal");
  // Bounds must also contain an extended stride, even when the first
  // frame Three sees is a crouch. Avoid rescanning the limb every frame.
  mesh.geometry.boundingSphere = new Sphere(new Vector3(), length * 3.5);
  if (pos instanceof BufferAttribute) pos.setUsage(DynamicDrawUsage);
  if (normal instanceof BufferAttribute) normal.setUsage(DynamicDrawUsage);
  const base = pos.clone(),
    normals = normal.clone();
  const knee = new Float32Array(pos.count),
    hock = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const t = -base.getY(i) / length;
    knee[i] = MathUtils.smoothstep(t, 0.44, 1.34);
    hock[i] = MathUtils.smoothstep(t, 1.27, 1.81);
  }
  const offset = thigh.position.x,
    anchor = thigh.position.z;
  let lastAngle = NaN,
    lastBend = NaN,
    lastFlex = NaN,
    lastScale = NaN;
  return (bend: number, flex: number, scale: number) => {
    if (
      Math.abs(lastAngle - thigh.rotation.x) < 0.001 &&
      Math.abs(lastBend - bend) < 0.001 &&
      Math.abs(lastFlex - flex) < 0.001 &&
      Math.abs(lastScale - scale) < 0.001
    )
      return;
    lastAngle = thigh.rotation.x;
    const px = Math.sin(lastAngle),
      qx = Math.cos(lastAngle);
    lastBend = bend;
    lastFlex = flex;
    lastScale = scale;
    const c = Math.cos(bend),
      s = Math.sin(bend);
    const c2 = Math.cos(bend - 2 * flex),
      s2 = Math.sin(bend - 2 * flex);
    const extend = scale / Math.cos(flex);
    const half = length * 0.5 * extend;
    for (let i = 0; i < pos.count; i++) {
      const y = base.getY(i),
        z = base.getZ(i),
        ny = normals.getY(i),
        nz = normals.getZ(i);
      const a = 1 - knee[i]!,
        b = knee[i]! - hock[i]!,
        d = hock[i]!;
      const below = (y + length) * extend;
      const cy = b * c + d * c2,
        sy = b * s + d * s2;
      // Keep each cross section rounded through the bend. Ordinary linear
      // blending flattens the inside of a folded leg when sitting.
      const radius = 1 / Math.sqrt(Math.max(0.4, (a + cy) ** 2 + sy ** 2));
      pos.setY(
        i,
        (a * y - knee[i]! * length) * scale + cy * below - sy * z * radius + d * half * (c2 - c),
      );
      pos.setZ(i, sy * below + (a + cy) * z * radius + d * half * (s2 - s));
      normal.setY(i, ((a + cy) * ny - sy * nz) * radius);
      normal.setZ(i, (sy * ny + (a + cy) * nz) * radius);
      // Fade the cap into the flank in torso space. Keep the reflected light
      // continuous even as the shoulder slides and the thigh swings.
      if (y > -0.87 * length) {
        const blend = 0.916 * MathUtils.smoothstep(y / length, -0.87, 0.01);
        const x = offset + base.getX(i);
        const up = qx * y * scale - px * z - 0.018;
        const along = (px * y * scale + qx * z + thigh.position.z - anchor * 0.71) * 0.61;
        const inv = 1 / Math.sqrt(x * x + up * up + along * along + 0.00001);
        normal.setX(i, MathUtils.lerp(normals.getX(i), x * inv, blend));
        normal.setY(i, MathUtils.lerp(normal.getY(i), (qx * up + px * along) * inv, blend));
        normal.setZ(i, MathUtils.lerp(normal.getZ(i), (qx * along - px * up) * inv, blend));
      }
    }
    pos.needsUpdate = normal.needsUpdate = true;
  };
}

/** A shoulder/elbow/wrist or hip/knee/hock chain. The lower two links fold
 * around the chord to the planted paw, independent of the upper joint. */
export function pawChain(thigh: Group, paw: Mesh, front: boolean, side: number, length: number) {
  const z = thigh.position.z;
  const shin = new Group(),
    hock = new Group();
  thigh.add(shin);
  shin.position.y = -length;
  hock.position.y = paw.position.y = -length / 2;
  const name = (front ? "Front" : "Rear") + (side > 0 ? "Left" : "Right");
  thigh.name = name + "Hip";
  shin.name = name + "Knee";
  hock.name = name + "Hock";
  paw.name = name + "Paw";
  shin.add(hock);
  hock.add(paw);
  const upper = thigh.children[0] as Mesh;
  const deform = legSkin(upper, length, thigh);
  // Short bodies and oversized pup paws need more clearance under the belly.
  function place(
    gait: GroundGait,
    pitch: number,
    down: number,
    forward: number,
    toe: number,
    air = 0,
    tuck = 0,
    trickBend = 0,
  ) {
    const { stride: travel, lift, roll } = gait.paw(front, side);
    const bias = Math.max(0.018, length * 1.14 + paw.scale.z * 0.083 - Math.abs(z));
    const stride = travel + (front ? bias : -bias) * gait.moving;
    // Scapula glides with the reaching forefoot. Opposite sides of the
    // chest and pelvis rotate in counterpoint, then the head and tail follow.
    const glide =
      (1 - air) *
      (stride * (front ? 0.29 : 0.23) - thigh.position.x * (front ? gait.shoulders : gait.hips));
    thigh.position.z = z + glide;
    down -= glide * Math.sin(pitch);
    forward += stride * (1 - air) + z - (z + glide) * Math.cos(pitch);
    const distance = Math.hypot(forward, down);
    const bend = softKnee(distance, length);
    const angle = MathUtils.lerp(bend, 0.325 + 0.52 * lift, gait.moving * 0.33) * (front ? 1 : -1);
    const scale = MathUtils.lerp(distance / (2 * length * Math.cos(angle)), 1, air);
    // The hock closes in recovery and opens under load (92–146 degrees).
    const flex =
      (front
        ? -0.071 - 0.355 * lift
        : 0.3 + 0.16 * (1 - gait.run) + (0.3 + 0.16 * gait.run) * lift) *
      (1 - air);
    const upperAngle = -Math.atan2(forward, down) + angle - pitch;
    const hip = front ? 0.236 - 0.74 * tuck : 1.18 + 0.61 * tuck;
    const knee = front ? 0.857 + 1.17 * tuck : -0.506 - 0.97 * tuck;
    thigh.rotation.x = MathUtils.lerp(upperAngle, hip, air);
    shin.rotation.x = MathUtils.lerp(-2 * angle + flex, knee, air) + trickBend;
    hock.rotation.x = -2 * flex;
    shin.position.y = -length * scale;
    hock.position.y = paw.position.y = (-0.5 * length * scale) / Math.cos(flex);
    paw.rotation.x = MathUtils.lerp(
      toe + roll - pitch - upperAngle + 2 * angle + flex,
      -0.44 + (front ? 0.39 : 0.93) * tuck,
      air,
    );
    deform(shin.rotation.x, flex, scale);
  }
  return { thigh, paw, front, side, z, place };
}
