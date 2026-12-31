import { Euler, MathUtils, Object3D, Quaternion, Vector3 } from "three";
import { createBoardingPose, handWeight } from "./boarding-pose.ts";
import type { VehicleSeatDefinition } from "../vehicles/definitions";
import type { CarBoardingPose } from "../vehicles/model";

const { smoothstep, clamp, lerp } = MathUtils;
// Retarget the standard boarding pose in bind space. Keep the animated object
// tree in place, including hand sockets and cloth attached to the torso.
export function createAetherRide(scene: Object3D) {
  const skeleton = new Map<string, Object3D>();
  scene.updateWorldMatrix(true, true);
  scene.traverse((o) => skeleton.set(o.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), o));
  const get = (n: string) => skeleton.get(n)!;
  const proxy = new Object3D();
  const identity = new Quaternion();
  const keys: ReturnType<typeof joint>[] = [];
  function joint(n: string, name: string, frame = identity, prev = identity) {
    const o = get(n),
      canonical = new Object3D();
    canonical.name = name;
    proxy.add(canonical);
    const pre = new Quaternion()
      .copy(prev)
      .multiply(o.parent!.getWorldQuaternion(new Quaternion()));
    const bind = new Quaternion().copy(frame).multiply(o.getWorldQuaternion(new Quaternion()));
    const parentInverse = pre.clone().invert(),
      inverse = bind.clone().invert(),
      q = canonical.quaternion;
    const saved = new Quaternion();
    return {
      o,
      canonical,
      q,
      read() {
        saved.copy(o.quaternion);
        q.copy(pre).multiply(saved).multiply(inverse);
      },
      write() {
        o.quaternion.copy(parentInverse).multiply(q).multiply(bind);
      },
      restore() {
        o.quaternion.copy(saved);
      },
    };
  }
  const hips = get("Hips"),
    savedPosition = new Vector3();
  const unit = hips.parent!.getWorldScale(new Vector3()).x;
  const pelvis = joint("Hips", "Hips"),
    back = joint("Spine", "Spine"),
    chest = joint("Spine1", "Chest");
  const neck = joint("Neck", "Neck"),
    head = joint("Head", "Head"),
    upperBack = joint("Spine2", "UpperChest");
  const cloth = joint("Mantle0", "Cape"),
    braid = joint("Braid0", "Plait");
  keys.push(pelvis, back, chest, upperBack, neck, head, cloth, braid);
  const down = (a: Object3D, b: Object3D) =>
    new Quaternion().setFromUnitVectors(
      b.getWorldPosition(new Vector3()).sub(a.getWorldPosition(new Vector3())).normalize(),
      new Vector3(0, -1, 0),
    );
  const limbs = ([1, -1] as const).map((sign) => {
    const side = sign === 1 ? "Left" : "Right",
      bone = (key: string) => get(side + key);
    const ua = down(bone("Arm"), bone("ForeArm")),
      fa = down(bone("ForeArm"), bone("Hand"));
    const arm = joint(side + "Arm", side + "UpperArm", ua);
    const elbow = joint(side + "ForeArm", side + "LowerArm", fa, ua);
    const thigh = joint(side + "UpLeg", side + "UpperLeg");
    thigh.canonical.position.x = sign;
    const knee = joint(side + "Leg", side + "LowerLeg"),
      foot = joint(side + "Foot", side + "Foot");
    keys.push(arm, elbow, thigh, knee, foot);
    return {
      sign,
      arm,
      elbow,
      thigh,
      knee,
      foot,
      grip: get("AetherGrip" + side[0]),
    };
  });
  const boarding = createBoardingPose(proxy, false);
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    axis = new Vector3(),
    bend = new Vector3();
  const mid = new Vector3(),
    target = new Vector3(),
    pole = new Vector3(),
    aux = new Vector3();
  const change = new Quaternion(),
    parent = new Quaternion(),
    rotation = new Quaternion(),
    euler = new Euler();
  function point(o: Object3D, from: Vector3, to: Vector3) {
    change.setFromUnitVectors(from.normalize(), to.normalize());
    o.parent!.getWorldQuaternion(parent);
    o.quaternion.premultiply(change.multiply(parent).premultiply(parent.invert()));
  }
  let seatOffset = 0;
  // Two rigid segments. The pole fixes the bending plane even at a straight elbow.
  function reach(upper: Object3D, lower: Object3D, tip: Object3D, weight: number) {
    if (weight <= 0) return;
    upper.getWorldPosition(a);
    lower.getWorldPosition(b);
    tip.getWorldPosition(c);
    // Steering, door and foot targets are in metres relative to the seat.
    // Undo the visual height and pelvis correction exactly once.
    target.y -= seatOffset;
    target.sub(scene.position).divideScalar(scene.scale.x);
    scene.localToWorld(target).lerp(c, 1 - weight);
    pole.transformDirection(scene.matrixWorld);
    const l = a.distanceTo(b),
      r = b.distanceTo(c);
    axis.subVectors(target, a);
    const d = clamp(axis.length(), Math.abs(l - r) + 0.0001, l + r - 0.0001);
    axis.normalize();
    const along = (l * l - r * r + d * d) / (2 * d);
    bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
    mid
      .copy(a)
      .addScaledVector(axis, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, l * l - along * along)));
    mid.lerp(b, 1 - weight);
    point(upper, b.sub(a), mid.sub(a));
    lower.getWorldPosition(b);
    tip.getWorldPosition(c);
    point(lower, c.sub(b), target.sub(b));
  }
  let applied = false;
  function restore() {
    if (!applied) return;
    boarding.restore();
    for (const k of keys) k.restore();
    hips.position.copy(savedPosition);
    applied = false;
  }
  function apply(
    seat: VehicleSeatDefinition,
    pose?: CarBoardingPose,
    driver = true,
    bike = false,
    offset = 0,
  ) {
    if (applied) return;
    seatOffset = offset;
    for (const k of keys) k.read();
    savedPosition.copy(hips.position);
    applied = true;
    const progress = pose?.progress ?? 1;
    bike = !!pose?.bikeGrips || bike;
    driver = pose?.driver ?? driver;
    const sit = bike ? smoothstep(progress, 0.24, 0.65) : smoothstep(progress, 0.36, 0.74);
    const seated = bike ? smoothstep(progress, 0.62, 0.91) : smoothstep(progress, 0.67, 0.97);
    // Low clip-on bars need the shoulder slightly beyond the seat's nominal lean.
    const lean = seat.lean
      ? seat.lean + 0.13 * smoothstep(seat.lean, 0.6, 0.91)
      : bike
        ? 0.075
        : -0.06;
    // Keep step, near foot, leg sweep, duck, door reach and pull in sync
    // with the same server clock used by the built-in character.
    const hp = pelvis.canonical.position;
    hp.copy(hips.position).multiplyScalar(unit);
    hp.y = 0.32 + (hp.y - 0.487) / 1.34;
    if (pose) boarding.apply(pose);
    hp.y = 0.487 + (hp.y - 0.32) * 1.34;
    const clearance = seat.cushion[1] - seat.foot[1];
    // The thigh rotates away from the cushion when the floor is high.
    const contact = bike
      ? 0.487
      : 0.466 +
        0.012 * smoothstep(clearance, 0.17, 0.35) +
        0.02 * smoothstep(clearance, 0.35, 0.47);
    hp.y = lerp(hp.y, contact, seated);
    hp.z = lerp(hp.z, bike && driver && !seat.lean ? -0.112 : -0.027, seated);
    // Slide up the saddle to put both arms around the rider's waist.
    if (bike && !driver) hp.z += 0.1 * (seat.hold ?? 0) * seated;
    if (pose && bike) {
      // Reduce the arc for Aether's longer legs. The near boot stays below
      // the hips as the other clears the saddle. Dismount uses the same path.
      const over = smoothstep(progress, 0.21, 0.43) * (1 - smoothstep(progress, 0.5, 0.71));
      hp.y -= 0.048 * over;
      for (const leg of limbs) {
        const brace = leg.sign === pose.side;
        rotation.setFromEuler(euler.set(0, 0, -leg.sign * (brace ? 0.23 : 0.32) * over));
        leg.thigh.q.multiply(rotation);
      }
    }
    hips.position.copy(hp).multiplyScalar(1 / unit);
    function pitch(k: typeof back, x: number, w: number) {
      rotation.setFromEuler(euler.set(x, 0, 0));
      k.q.slerp(rotation, w);
    }
    pitch(back, lean * 0.57, seated);
    pitch(chest, lean * 0.31, seated);
    pitch(upperBack, lean * 0.12, seated);
    pitch(neck, -lean * 0.35, seated);
    pitch(head, -lean * 0.54, seated);
    if (seat.bank && !pose) {
      // Hang into the corner, or let the bike tip underneath, with the eyes on the horizon.
      const sway = seat.bank * (seat.sway ?? 0);
      const roll = (k: typeof back, z: number) =>
        k.q.premultiply(rotation.setFromEuler(euler.set(0, 0, z)));
      roll(back, sway * 0.6);
      roll(chest, sway * 0.4);
      roll(neck, -sway * 0.4 - seat.bank * 0.15);
      roll(head, -sway * 0.6 - seat.bank * 0.3);
    }
    if (seat.lean && driver) {
      // Let the cape hang from the shoulders despite the forward lean.
      cloth.q.premultiply(rotation.setFromEuler(euler.set(-0.55 * lean * seated, 0, 0)));
      braid.q.premultiply(rotation.setFromEuler(euler.set(0.32 * lean * seated, 0, 0)));
    }
    for (const k of keys) k.write();
    const [x, y, z] = seat.cushion;
    const drop = y - seat.foot[1];
    for (const { sign, arm, elbow, grip, thigh, knee, foot } of limbs) {
      const outer = sign === pose?.side,
        slot = sign < 0 ? 0 : 1;
      const tuck = pose
        ? bike
          ? smoothstep(progress, outer ? 0.54 : 0.48, outer ? 0.85 : 0.77)
          : smoothstep(progress, outer ? 0.52 : 0.38, outer ? 0.78 : 0.68)
        : 1;
      if (tuck > 0) {
        const peg = bike && driver && !!seat.lean;
        // The foot coordinate is a floor/peg target. Offset to the ankles,
        // spreading each boot to its own side of the tank.
        const low = clamp((0.44 - drop) / 0.32, 0, 1);
        target.set(
          seat.foot[0] - x + sign * (bike ? (!driver ? 0.334 : peg ? 0.28 : 0.198) : 0.108),
          0.36 - drop + (peg ? 0.121 : 0.0965),
          seat.foot[2] -
            z +
            (peg ? 0.009 : bike ? (driver ? -0.265 : -0.152) : 0.022 + 0.225 * low),
        );
        pole.set(sign * (!bike ? 0.16 : !driver ? 1.32 : peg ? 0.79 : 1.12), 0.92, 1);
        reach(thigh.o, knee.o, foot.o, tuck);
        scene.getWorldQuaternion(rotation);
        rotation.multiply(change.setFromEuler(euler.set(peg ? 0.17 : 0, sign * 0.035, 0)));
        foot.o.parent!.getWorldQuaternion(parent).invert();
        foot.o.quaternion.slerp(rotation.premultiply(parent).multiply(getFootBind(sign)), tuck);
      }
      const door = pose && !bike ? handWeight(pose, outer) : 0;
      const wheel = !driver
        ? 0
        : !pose
          ? 1
          : bike
            ? smoothstep(progress, outer ? 0.16 : 0.29, outer ? 0.4 : 0.6)
            : smoothstep(progress, outer ? 0.88 : 0.61, outer ? 1 : 0.81);
      const weight = Math.min(1, door + wheel);
      if (weight > 0) {
        const gripPoint = seat.grips[slot];
        target.set(gripPoint[0] - x, gripPoint[1] - y + 0.36, gripPoint[2] - z);
        if (pose?.bikeGrips) target.fromArray(pose.bikeGrips[slot]);
        else if (pose && door) target.lerp(aux.fromArray(pose.handle), door / (door + wheel));
        pole.set(sign * 0.38, -1, -0.7);
        reach(arm.o, elbow.o, grip, weight);
      } else if (!driver && sit > 0) {
        target.set(sign * (bike ? 0.215 : 0.117), bike ? 0.57 : 0.59, bike ? 0.235 : 0.224);
        if (bike && seat.hold) {
          const side = seat.grips[slot];
          if (pose?.bikeGrips) aux.fromArray(pose.bikeGrips[slot]);
          else aux.set(side[0] - x, side[1] - y + 0.36, side[2] - z);
          aux.x -= sign * 0.03;
          target.lerp(aux, seat.hold);
        }
        pole.set(sign * 0.51, -0.96, -0.88);
        reach(arm.o, elbow.o, grip, seated);
      }
    }
  }
  const feet = limbs.map((l) => l.foot.o.getWorldQuaternion(new Quaternion()));
  function getFootBind(sign: number) {
    return feet[sign === 1 ? 0 : 1]!;
  }
  return { restore, apply };
}
