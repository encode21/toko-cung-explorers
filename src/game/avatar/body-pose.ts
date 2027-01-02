import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from "three";
import type { BodyPose } from "../vehicles/fall-motion";

const { clamp } = MathUtils;
/** Joint names of the explorer, the base avatar, Aether (and Valeriy) and Oguri. */
const names = {
  hips: ["Body", "Hips", "Hip"],
  spine: ["Spine", "Spine1", "Spine2", "Chest"],
  neck: ["Neck"],
  head: ["Head"],
  leg: [
    ["Leg", "Knee", "Foot"],
    ["UpperLeg", "LowerLeg", "Foot"],
    ["UpLeg", "Leg", "Foot"],
    ["Thigh_", "Knee_", "Ankle_"],
  ],
  arm: [
    ["Arm", "Elbow", ""],
    ["UpperArm", "LowerArm", "Hand"],
    ["Arm", "ForeArm", "Hand"],
    ["Arm_", "Elbow_", "Hand_Attach_"],
  ],
};

export type RiderAction = BodyPose & {
  weight: number;
  /** World height of the road. The body rests on it with whatever part is lowest. */
  ground: number;
  /** Keep the feet under the avatar while its knees bend. */
  planted?: boolean;
  /** 0 in the air, 1 on the road. */
  contact: number;
  /** World points for the character's left and right hand. */
  hands?: [number, number, number][];
  /** How firmly the hands hold their points, for both or for [left, right]. */
  grip?: number | [number, number];
  /** Close both hands. */
  fists?: boolean;
};

/** World heights of the seat and of the floor in front of it. */
export type SeatSurface = { top: number; floor: number };
/** Height of the hip joints above whatever a seated body rests on. */
const SEAT_PAD = 0.15;
/** Thumb bones of a fist: along the hand, off its back, and to the side of the thumb. */
const thumb = [
  [0.95, -0.4, 0.1],
  [0.75, -0.45, -0.45],
  [0.35, -0.05, -0.93],
] as const;
/** How somebody sits. Distances in metres, outward from the body: how far the foot stands from the
 *  hip and the hand from the thigh, which way knee and elbow point, and where on the thigh the hand
 *  lies (0 at the hip, 1 at the knee) and how far above its bone. */
const sitting = {
  wide: { foot: 0.13, toes: 0.3, knee: 0.75, hand: 0.01, along: 0.62, lift: 0.075, elbow: 1.5 },
  closed: { foot: -0.035, toes: 0, knee: -0.05, hand: -0.055, along: 0.52, lift: 0.1, elbow: 0.45 },
};
export type Sitting = keyof typeof sitting;

/** One pose layer for every avatar. Limbs are aimed in the body's own frame, so a T-pose rig and a
 *  relaxed one end up the same. */
export function createBodyPose(scene: Object3D) {
  scene.updateWorldMatrix(true, true);
  const nodes = new Map<string, Object3D>();
  scene.traverse((o) => {
    const name = o.name.replace(/^mixamorig:?/, "").replace(/_0\d+$/, "");
    if (!nodes.has(name)) nodes.set(name, o);
  });
  const frame0 = scene.getWorldQuaternion(new Quaternion()).invert();
  const at = (o: Object3D) => o.getWorldPosition(new Vector3());
  type Joint = { bone: Object3D; bind: Quaternion; saved: Quaternion };
  const joints: Joint[] = [];
  const joint = (bone: Object3D): Joint => {
    const j = {
      bone,
      bind: frame0.clone().multiply(bone.getWorldQuaternion(new Quaternion())),
      saved: new Quaternion(),
    };
    joints.push(j);
    return j;
  };
  const pick = (list: string[]) => list.flatMap((n) => nodes.get(n) ?? []);
  const hipBone = nodes.get("Hips") ?? nodes.get("Hip") ?? nodes.get("Body");
  const head = nodes.get("Head");
  if (!hipBone || !head) return null;
  const hips = joint(hipBone);
  const rest = hipBone.position.clone(),
    savedHips = new Vector3();
  const spine = pick(names.spine).map(joint);
  const neck = pick(names.neck).map(joint);
  const skull = joint(head);
  const limbs = (kind: "leg" | "arm") =>
    ["Left", "Right"]
      .map((side) => {
        for (const [a, b, c] of names[kind] as [string, string, string][]) {
          const name = (part: string) => (part.endsWith("_") ? part + side[0]! : side + part);
          const upper = nodes.get(name(a)),
            lower = nodes.get(name(b));
          if (!upper || !lower || lower.parent === hipBone) continue;
          const end = c ? nodes.get(name(c)) : undefined;
          const from = at(upper),
            mid = at(lower);
          const tip = end ? at(end) : mid.clone().multiplyScalar(1.85).addScaledVector(from, -0.85);
          return {
            upper: joint(upper),
            lower: joint(lower),
            end,
            /** Where the hand is when the rig has no joint for it. */
            reach: lower.worldToLocal(tip.clone()),
            d0: mid.clone().sub(from).applyQuaternion(frame0).normalize(),
            d1: tip.clone().sub(mid).applyQuaternion(frame0).normalize(),
            sign: 0,
            x: from.applyQuaternion(frame0).x,
          };
        }
        return null;
      })
      .filter((l) => !!l)
      .sort((l, r) => r.x - l.x)
      .map((l, i) => ({ ...l, sign: i ? -1 : 1 }));
  const legs = limbs("leg"),
    arms = limbs("arm");

  const frame = new Quaternion(),
    turn = new Quaternion(),
    parent = new Quaternion(),
    base = new Quaternion(),
    euler = new Euler();
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    d = new Vector3(),
    pivot = new Vector3();
  let weight = 0;

  /** Rotation in the body's frame on top of the bind pose. */
  function set({ bone, bind }: Joint, rotation: Quaternion) {
    bone.parent!.getWorldQuaternion(parent).invert();
    base.copy(parent).multiply(frame).multiply(rotation).multiply(bind);
    bone.quaternion.slerp(base, weight);
  }
  const middle = (out: Vector3) => {
    out.set(0, 0, 0);
    for (const l of legs) out.add(l.upper.bone.getWorldPosition(c));
    return out.multiplyScalar(1 / Math.max(1, legs.length));
  };
  function shift(world: Vector3) {
    const p = hipBone!.parent!;
    hipBone!.getWorldPosition(c).add(world);
    hipBone!.position.copy(p.worldToLocal(c));
  }
  const tipOf = (l: (typeof legs)[number], out: Vector3) =>
    l.end ? l.end.getWorldPosition(out) : l.lower.bone.localToWorld(out.copy(l.reach));
  function aim(l: (typeof legs)[number], swing: number, out: number, bend: number, outLower = out) {
    for (const [j, from, angle, out_] of [
      [l.upper, l.d0, swing, out],
      [l.lower, l.d1, bend, outLower],
    ] as const) {
      d.set(
        l.sign * Math.sin(out_),
        -Math.cos(out_) * Math.cos(angle),
        Math.cos(out_) * Math.sin(angle),
      );
      set(j, turn.setFromUnitVectors(from, d));
    }
  }
  function swingTo(j: Object3D, from: Vector3, to: Vector3, w: number) {
    turn.identity().slerp(base.setFromUnitVectors(from.normalize(), to.normalize()), w);
    j.getWorldQuaternion(base).premultiply(turn);
    j.quaternion.copy(j.parent!.getWorldQuaternion(parent).invert().multiply(base));
  }
  /** Two-bone reach with the elbow low. */
  function grab(
    l: (typeof arms)[number],
    target: Vector3,
    w: number,
    pole = new Vector3(l.sign * 0.5, -1, -0.5).applyQuaternion(frame),
  ) {
    const shoulder = l.upper.bone.getWorldPosition(new Vector3()),
      elbow = l.lower.bone.getWorldPosition(new Vector3()),
      hand = tipOf(l, new Vector3());
    const u = shoulder.distanceTo(elbow),
      f = elbow.distanceTo(hand);
    const axis = target.clone().sub(shoulder);
    const span = clamp(axis.length(), Math.abs(u - f) + 0.001, u + f - 0.001);
    axis.normalize();
    const along = (u * u - f * f + span * span) / (2 * span);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const mid = shoulder
      .clone()
      .addScaledVector(axis, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, u * u - along * along)));
    swingTo(l.upper.bone, elbow.clone().sub(shoulder), mid.sub(shoulder), w);
    l.lower.bone.getWorldPosition(elbow);
    tipOf(l, hand);
    swingTo(l.lower.bone, hand.sub(elbow), shoulder.addScaledVector(axis, span).sub(elbow), w);
  }

  const save = () => {
    for (const j of joints) j.saved.copy(j.bone.quaternion);
    savedHips.copy(hipBone.position);
  };
  const feet = legs.map(({ end }) =>
    end
      ? {
          ...joint(end),
          // Ankle above the sole, in the units of the scene.
          height: (at(end).y - at(scene).y) / scene.getWorldScale(new Vector3()).y,
        }
      : null,
  );
  /** Hips down on the seat, and the soles flat on the floor when it is within reach. */
  function settle({ top, floor }: SeatSurface, style: (typeof sitting)[Sitting]) {
    shift(b.set(0, (top + SEAT_PAD - middle(a).y) * weight, 0));
    const size = scene.getWorldScale(d).y;
    legs.forEach((l, i) => {
      const foot = feet[i];
      if (!foot) return;
      const hip = l.upper.bone.getWorldPosition(new Vector3()),
        knee = l.lower.bone.getWorldPosition(a),
        ankle = tipOf(l, b);
      const reach = hip.distanceTo(knee) + knee.distanceTo(ankle);
      const drop = hip.y - floor - foot.height * size;
      // On a bar stool or a thwart the legs hang.
      if (drop > 0.85 * reach) return;
      const ahead = new Vector3(ankle.x - hip.x, 0, ankle.z - hip.z);
      // Shins nearly upright, unless the seat is too high for that.
      ahead.clampLength(
        0,
        Math.min(1.25 * hip.distanceTo(knee), Math.sqrt((0.98 * reach) ** 2 - drop * drop)),
      );
      ahead.add(c.set(l.sign * style.foot, 0, 0).applyQuaternion(frame));
      const target = hip.add(ahead).setY(floor + foot.height * size);
      grab(l, target, weight, new Vector3(l.sign * style.knee, 1, 0.6).applyQuaternion(frame));
      set(foot, turn.setFromEuler(euler.set(0, l.sign * style.toes, 0)));
    });
  }
  let resting = false;
  const hands = arms.map(({ end }) =>
    end
      ? {
          bone: end,
          bind: frame0.clone().multiply(end.getWorldQuaternion(new Quaternion())),
          saved: new Quaternion(),
        }
      : null,
  );
  /** Rotation that points x along `to` with the back of the hand up. */
  const flat = (to: Vector3) => {
    const x = to.clone().normalize(),
      y = new Vector3(0, 1, 0).addScaledVector(x, -x.y).normalize();
    return new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)),
    );
  };
  const axes = (x: Vector3, up: Vector3) => {
    const y = up.clone().addScaledVector(x, -up.dot(x)).normalize();
    return new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)),
    );
  };
  const fingers: (Joint & { closed: Quaternion })[] = [];
  /** Wrists, with what undoes the way forearm and hand point in the bind pose. Read from the bones of
   *  the hand itself: x runs to the middle knuckle and y is the back of the hand. */
  const wrists = arms.map(({ lower, end }, i) => {
    const bone = (finger: string, n: number) => {
      const side = i ? "Right" : "Left";
      return nodes.get(`${side}Hand${finger}${n}`) ?? nodes.get(`${finger}_0${n}_${side[0]}`);
    };
    const index = bone("Index", 1),
      middle = bone("Middle", 1),
      pinky = bone("Pinky", 1);
    // Oguri's arm ends in a marker in the palm, next to the fingers.
    const wrist = middle?.parent;
    if (!end || !index || !middle || !pinky || !wrist) return null;
    const line = (from: Object3D, to: Object3D) =>
      at(to).sub(at(from)).applyQuaternion(frame0).normalize();
    const x = line(wrist, middle);
    const back = new Vector3().crossVectors(x, line(index, pinky)).multiplyScalar(i ? -1 : 1);
    const along = line(lower.bone, wrist);
    const hand = axes(x, back);
    // A fist: the fingers fold side by side, and the thumb lies across them.
    for (const finger of ["Index", "Middle", "Ring", "Pinky", "Thumb"]) {
      let above = frame0.clone().multiply(wrist.getWorldQuaternion(new Quaternion()));
      [1.5, 3.1, 4].forEach((angle, n) => {
        const from = bone(finger, n + 1),
          to = bone(finger, n + 2);
        if (!from) return;
        // Without a joint at the tip the last bone goes straight on.
        const now = to ? line(from, to) : line(from.parent!, from);
        const world = new Quaternion();
        if (finger === "Thumb") {
          const [ahead, up, out] = thumb[n]!;
          const goal = new Vector3(ahead, up, out * (i ? -1 : 1)).normalize();
          world.setFromUnitVectors(now, goal.applyQuaternion(hand));
        } else
          world
            .setFromAxisAngle(new Vector3(0, 0, 1), -angle)
            .premultiply(hand)
            .multiply(axes(now, back).invert());
        world.multiply(frame0.clone().multiply(from.getWorldQuaternion(new Quaternion())));
        fingers.push({ ...joint(from), closed: above.invert().multiply(world) });
        above = world.clone();
      });
    }
    return {
      ...joint(wrist),
      along,
      arm: axes(along, back).invert(),
      hand: hand.invert(),
    };
  });
  /** A straight wrist. The back of the fist is up in a punch and turned outward in the guard. */
  function clench(l: (typeof arms)[number], i: number) {
    const wrist = wrists[i];
    if (!wrist) return;
    const along = wrist.bone
      .getWorldPosition(new Vector3())
      .sub(l.lower.bone.getWorldPosition(a))
      .normalize()
      .applyQuaternion(base.copy(frame).invert());
    const raised = clamp(along.y * 1.4, 0, 1);
    const goal = axes(along, c.set(l.sign * 0.85 * raised, 1 - raised, 0.55 * raised));
    // The forearm takes half of the roll, so the sleeve does not wring at the wrist.
    turn.setFromUnitVectors(wrist.along, along).slerp(goal.clone().multiply(wrist.arm), 0.5);
    set(l.lower, turn);
    set(wrist, goal.multiply(wrist.hand));
  }
  // Palms down, fingers ahead towards the knee. The same turn on every frame.
  const palms = arms.map((l) =>
    flat(d.set(-0.22 * l.sign, -0.14, 1)).multiply(flat(l.d1).invert()),
  );
  return {
    /** Put a seated clip on its real seat and lay both hands on the thighs. */
    rest(amount: number, seat?: SeatSurface | null, free = true, kind: Sitting = "closed") {
      const style = sitting[kind];
      if (weight || amount <= 0) return;
      weight = Math.min(1, amount);
      save();
      scene.getWorldQuaternion(frame);
      if (seat) settle(seat, style);
      if (!free) return;
      resting = true;
      legs.forEach((l, i) => {
        if (!arms[i]) return;
        l.upper.bone.getWorldPosition(a).lerp(l.lower.bone.getWorldPosition(b), style.along);
        c.set(l.sign * style.hand, style.lift, 0).applyQuaternion(frame);
        const elbow = new Vector3(l.sign * style.elbow, -1, -0.5).applyQuaternion(frame);
        grab(arms[i], a.add(c), weight, elbow);
        const hand = hands[i];
        if (!hand) return;
        hand.saved.copy(hand.bone.quaternion);
        hand.bone.parent!.getWorldQuaternion(parent).invert();
        base.copy(parent).multiply(frame).multiply(palms[i]!).multiply(hand.bind);
        hand.bone.quaternion.slerp(base, weight);
      });
    },
    restore() {
      if (!weight) return;
      if (resting) for (const hand of hands) hand?.bone.quaternion.copy(hand.saved);
      resting = false;
      for (const { bone, saved } of joints) bone.quaternion.copy(saved);
      hipBone.position.copy(savedHips);
      weight = 0;
    },
    apply(pose: RiderAction) {
      if (weight || pose.weight <= 0) return;
      weight = Math.min(1, pose.weight);
      save();
      scene.getWorldQuaternion(frame);
      hipBone.position.lerp(rest, weight);
      set(hips, turn.identity());
      // Keep the hip joints where they are: the explorer bends its whole body from the feet.
      const torso = spine.length ? spine : [hips];
      middle(pivot);
      torso.forEach((j, i) => {
        const k = (i + 1) / torso.length;
        set(j, turn.setFromEuler(euler.set(pose.curl * k, pose.twist * k, pose.bend * k, "YXZ")));
      });
      if (!spine.length) shift(pivot.sub(middle(a)));
      for (const j of neck)
        set(j, turn.setFromEuler(euler.set(pose.curl + pose.nod / 2, pose.look / 2, pose.bend)));
      set(
        skull,
        turn.setFromEuler(euler.set(pose.curl + pose.nod, pose.twist + pose.look, pose.bend)),
      );
      legs.forEach((l, i) => {
        const [swing, out, knee] = pose.legs[i]!;
        aim(l, swing, out, swing - knee);
      });
      arms.forEach((l, i) => {
        const [swing, out, elbow] = pose.arms[i]!;
        // Raised fists come together in front of the chin.
        aim(l, swing, out, swing + elbow, pose.fists ? -0.15 * Math.min(1, elbow / 1.5) : out);
      });
      if (pose.fists) for (const f of fingers) f.bone.quaternion.slerp(f.closed, weight);
      if (pose.planted) {
        pivot.set(0, 0, 0);
        for (const l of legs) pivot.add(tipOf(l, a)).sub(l.upper.bone.getWorldPosition(c));
        shift(pivot.multiplyScalar(-weight / legs.length).setY(0));
      }
      // Rest on the lowest part of the body, never below the road and only hovering in a leap.
      let low = Infinity;
      const touch = (p: Vector3, r: number) => (low = Math.min(low, p.y - r));
      touch(middle(a), 0.13);
      if (spine.length) touch(torso.at(-1)!.bone.getWorldPosition(a), 0.13);
      b.set(0, 1, 0).applyQuaternion(
        head.getWorldQuaternion(base).multiply(skull.bind.clone().invert()),
      );
      touch(
        head.getWorldPosition(a).addScaledVector(b, spine.length ? 0.1 : 0),
        spine.length ? 0.14 : 0.24,
      );
      for (const l of legs) {
        touch(l.lower.bone.getWorldPosition(a), 0.07);
        touch(tipOf(l, a), spine.length ? 0.1 : 0.15);
      }
      for (const l of arms) {
        touch(l.upper.bone.getWorldPosition(a), 0.08);
        touch(l.lower.bone.getWorldPosition(a), 0.05);
        touch(tipOf(l, a), 0.04);
      }
      const lift = pose.ground - low;
      shift(b.set(0, (lift > 0 ? lift : lift * pose.contact) * weight, 0));
      if (pose.hands && pose.grip)
        arms.forEach((l, i) => {
          const grip = typeof pose.grip === "number" ? pose.grip : pose.grip![i]!;
          if (grip) grab(l, a.fromArray(pose.hands![i]!), grip * weight);
        });
      if (pose.fists) arms.forEach(clench);
    },
  };
}
export type BodyLayer = ReturnType<typeof createBodyPose>;
