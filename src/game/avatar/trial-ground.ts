import { MathUtils, Object3D, Quaternion, Vector3 } from "three";
import { along, type Flight, type WalkSurface } from "../player/stairs.ts";
import { shoeHeight } from "./trial-stride.ts";
import { trialScale } from "./trial-proportions.ts";

const { smoothstep, clamp, lerp, damp } = MathUtils;
const UP = new Vector3(0, 1, 0);

function treadHeight(f: Flight, index: number) {
  return f.y + clamp(index + 1, 0, f.count) * f.rise;
}

// Distance drives both legs, so reversing direction retraces the same step.
// The ankle stays fixed during support, then lifts before crossing the riser.
function step(f: Flight, d: number, side: number, out: Vector3) {
  const phase = d / f.tread + 0.11;
  const n = Math.floor((phase - side) / 2) * 2 + side;
  const t = phase - n;
  const travel = smoothstep(t, 1.115, 1.91);
  const lift = smoothstep(t, 0.88, 1.66);
  const arc = Math.sin(Math.PI * smoothstep(t, 0.88, 1.98)) ** 2;

  out.set(
    (n + 0.5 + 2 * travel) * f.tread,
    lerp(treadHeight(f, n), treadHeight(f, n + 2), lift) + 0.081 * arc,
    arc,
  );
}

export function createTrialGround(scene: Object3D, id: "aether" | "oguri", dressed = false) {
  const oguri = id === "oguri";
  const nodes = new Map<string, Object3D>();
  scene.traverse((o) => nodes.set(o.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), o));
  const hip = nodes.get(oguri ? "Hip" : "Hips")!;
  const head = nodes.get("Head")!;
  const savedHip = new Vector3();
  const joints: { bone: Object3D; saved: Quaternion }[] = [];
  const joint = (name: string) => {
    const bone = nodes.get(name)!;
    joints.push({ bone, saved: new Quaternion() });
    return bone;
  };
  joint("Head");
  const spine = joint(oguri ? "Waist" : "Spine");
  const legs = ["Left", "Right"].map((name, i) => {
    const side = i === 0 ? "L" : "R";
    const thigh = joint(oguri ? "Thigh_" + side : name + "UpLeg");
    const knee = joint(oguri ? "Knee_" + side : name + "Leg");
    const foot = joint(oguri ? "Ankle_" + side : name + "Foot");
    return {
      thigh,
      knee,
      foot,
      i,
      bind: foot.getWorldQuaternion(new Quaternion()),
      anchor: new Vector3(),
      start: new Vector3(),
      startRot: new Quaternion(),
      locked: false,
      adjust: false,
      pitch: 0,
      height: 0,
      target: new Vector3(),
      orientation: new Quaternion(),
    };
  });
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    axis = new Vector3(),
    bend = new Vector3();
  const origin = new Vector3(),
    forward = new Vector3(),
    left = new Vector3(),
    normal = new Vector3();
  const frame = new Quaternion(),
    turn = new Quaternion(),
    inv = new Quaternion(),
    rot = new Quaternion();
  let applied = false,
    pitch = 0,
    yaw = 0,
    activity = 0;
  let last: Flight | undefined;
  let standing = 0;
  function restore() {
    if (!applied) return;
    for (const { bone, saved } of joints) bone.quaternion.copy(saved);
    hip.position.copy(savedHip);
    applied = false;
  }
  function rotateWorld(bone: Object3D, delta: Quaternion) {
    bone.parent!.getWorldQuaternion(inv);
    delta.multiply(inv);
    bone.quaternion.premultiply(delta.premultiply(inv.invert()));
  }

  // Analytic two-link IK. Keep both bone lengths and the original boot bind axes.
  function solve(leg: (typeof legs)[number]) {
    const { thigh, knee, foot, target, orientation } = leg;
    thigh.getWorldPosition(a);
    knee.getWorldPosition(b);
    foot.getWorldPosition(c);
    const upper = a.distanceTo(b),
      lower = b.distanceTo(c);
    axis.subVectors(target, a);
    const distance = clamp(axis.length(), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
    axis.normalize();
    const axial = (upper * upper - lower * lower + distance * distance) / (2 * distance);
    bend
      .copy(forward)
      .addScaledVector(axis, -forward.dot(axis))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, upper * upper - axial * axial)))
      .addScaledVector(axis, axial);
    rotateWorld(thigh, rot.setFromUnitVectors(b.sub(a).normalize(), bend.normalize()));
    knee.getWorldPosition(b);
    foot.getWorldPosition(c);
    rotateWorld(
      knee,
      rot.setFromUnitVectors(c.sub(b).normalize(), axis.subVectors(target, b).normalize()),
    );
    foot.quaternion.copy(knee.getWorldQuaternion(inv).invert()).multiply(orientation);
  }

  // In a crossfade two individually planted ankles can interpolate below
  // the floor. Track each stance in the ground plane only until toe-off.
  // Steady clips already contain IK and need no per-frame solve.
  let tracking = false;
  const up = new Vector3();
  const correction = new Vector3();
  // Releasing the stick can freeze a very long stride. Return each boot
  // separately, keeping the loaded foot in its last pose until the other
  // touches down. Take the snapshot before restoring last frame's IK.
  let collecting = Infinity;
  let loaded = 0;
  let startHeight = 0;
  function gather(motion: Vector3, plane?: WalkSurface | null) {
    scene.getWorldPosition(origin);
    if (plane) normal.set(plane.nx, plane.ny, plane.nz).normalize();
    else normal.copy(UP);
    const scale = scene.scale.x / trialScale(id);
    let best = Infinity;
    startHeight = hip.getWorldPosition(a).y - origin.y;
    for (const leg of legs) {
      leg.foot.getWorldPosition(leg.start);
      // The controller has already moved the root for this frame.
      if (motion.lengthSq() < 0.3 ** 2) leg.start.sub(motion);
      leg.foot.getWorldQuaternion(leg.startRot);
      rot.copy(leg.startRot).multiply(inv.copy(leg.bind).invert());
      up.copy(UP).applyQuaternion(rot);
      a.set(0, 0, 1).applyQuaternion(rot);
      const angle = Math.atan2(-a.dot(normal), up.dot(normal));
      const height = shoeHeight(oguri, angle, dressed) * scale;
      const gap = b.subVectors(leg.start, origin).dot(normal) - height;
      // Prefer a flat, reachable sole during double support.
      const cost = Math.max(0, gap) + 0.013 * Math.abs(angle) + 0.01 * b.length();
      if (cost < best) {
        best = cost;
        loaded = leg.i;
      }
      leg.locked = false;
    }
    // An impact can interrupt a flight phase. Settle onto the closer
    // foot instead of suspending both soles for the whole return.
    if (best > 0.009) {
      const support = legs[loaded]!;
      support.start.y -= Math.min(best - 0.009, 0.085 * scale);
    }
    collecting = 0;
  }

  function gatherFoot(leg: (typeof legs)[number], scale: number) {
    const supporting = leg.i === loaded;
    const t = clamp((collecting - (supporting ? 0.2 : 0)) / (supporting ? 0.18 : 0.2), 0, 1);
    const w = smoothstep(t, 0, 1);
    const { start, startRot, target, orientation } = leg;
    if (t >= 1 || start.distanceToSquared(origin) > 1.25 ** 2) return;
    const lift = Math.min(0.043 * scale, start.distanceTo(target) * 0.25);
    // Stagger the horizontal return with respect to the vertical arc.
    // Keep the toe clear until horizontal travel has finished.
    target.lerp(start, 1 - smoothstep(t, 0.055, supporting ? 0.945 : 0.55));
    orientation.slerp(startRot, 1 - w);
    rot.copy(orientation).multiply(inv.copy(leg.bind).invert());
    up.copy(UP).applyQuaternion(rot);
    a.set(0, 0, 1).applyQuaternion(rot);
    const angle = Math.atan2(-a.dot(normal), up.dot(normal));
    const h = shoeHeight(oguri, angle, dressed) * scale;
    const gap = b.subVectors(target, origin).dot(normal) - h;
    const arc = lift * Math.sin(Math.PI * t);
    target.y += (Math.max(0.001 * scale + arc, gap) - gap) / normal.y;
  }

  function settleHeight(drop: number) {
    if (collecting >= 0.38) return drop;
    const rise = smoothstep(collecting, 0.16, 0.38);
    const height = hip.getWorldPosition(a).y - origin.y;
    if (collecting <= 0.2) startHeight = Math.min(startHeight, height + drop);
    return Math.min(drop, (startHeight - height) * (1 - rise));
  }

  function trackContact(
    leg: (typeof legs)[number],
    gap: number,
    angle: number,
    h: number,
    scale: number,
  ) {
    const { anchor, target } = leg;
    // As the ankle rolls, the pivot moves from the heel to the ball
    // of the foot. Integrate the sole radius through the change in pitch.
    if (leg.locked) {
      const roll = (angle - leg.pitch) * (leg.height + h) * 0.5;
      anchor.addScaledVector(forward, roll);
    } else anchor.copy(c);
    leg.pitch = angle;
    leg.height = h;
    anchor.y = c.y;
    correction.subVectors(anchor, c);
    // Release on a step, warp or sharp pivot instead of stretching a limb.
    if (gap > 0.022 * scale || correction.lengthSq() > 0.8 ** 2) {
      leg.locked = false;
      correction.setScalar(0);
    } else if (tracking && gap < 0.003 * scale) leg.locked = true;
    // Saturate continuously even during a hard pivot. Clearing the
    // offset at the reach limit would teleport a planted ankle.
    // A braking pose may put the animated ankle in front of the body
    // while its actual support is still just behind it. Allow that offset
    // only near the hips, then taper back to the normal reach limit.
    const radius = Math.hypot(anchor.x - origin.x, anchor.z - origin.z) / scale;
    const limit = lerp(0.36, 0.26, smoothstep(radius, 0.25, 0.5));
    correction.clampLength(0, limit * scale);
    anchor.copy(c).add(correction);
    const contact = 1 - smoothstep(gap / scale, 0.003, 0.022);
    target.addScaledVector(correction, contact);
  }

  function stabilize(root: Object3D, lift?: (i: number) => number) {
    const scale = scene.scale.x / trialScale(id);
    normal.copy(UP);
    root.getWorldQuaternion(frame);
    forward.set(0, 0, 1).applyQuaternion(frame);
    left.crossVectors(UP, forward);
    scene.getWorldPosition(origin);
    for (const { bone, saved } of joints) saved.copy(bone.quaternion);
    savedHip.copy(hip.position);
    applied = true;
    let drop = 0;
    for (const leg of legs) {
      const { target, orientation, bind, thigh, knee, foot } = leg;
      foot.getWorldPosition(c);
      foot.getWorldQuaternion(orientation);
      rot.copy(orientation).multiply(inv.copy(bind).invert());
      up.copy(UP).applyQuaternion(rot);
      const angle = Math.atan2(up.dot(forward), up.y);
      const h = shoeHeight(oguri, angle, dressed) * scale;
      const floor = origin.y + h + Math.abs(left.dot(up)) * 0.07 * scale;
      const gap = Math.max(c.y - floor, (lift?.(leg.i) ?? 0) * scale);
      target.copy(c);
      trackContact(leg, gap, angle, h, scale);
      target.y = floor + Math.max(gap, 0.001 * scale);
      if (collecting < 0.38) {
        leg.locked = false;
        gatherFoot(leg, scale);
      }
      leg.adjust = target.distanceToSquared(c) > 1e-8;
      if (!leg.adjust) continue;
      thigh.getWorldPosition(a);
      knee.getWorldPosition(b);
      const length = a.distanceTo(b) + b.distanceTo(c) - 0.003;
      const span = (target.x - a.x) ** 2 + (target.z - a.z) ** 2;
      drop = Math.min(drop, target.y + Math.sqrt(Math.max(0, length * length - span)) - a.y);
    }
    drop = settleHeight(drop);
    if (drop < 0) {
      hip.getWorldPosition(a);
      a.y += Math.max(drop, (collecting < 0.38 ? -0.18 : -0.055) * scale);
      hip.position.copy(hip.parent!.worldToLocal(a));
    }
    for (const leg of legs) if (leg.adjust || drop < 0) solve(leg);
  }

  function apply(
    root: Object3D,
    dt: number,
    speed: number,
    f?: Flight,
    plane?: WalkSurface | null,
    changing?: boolean,
    lift?: (i: number) => number,
    idle = false,
  ) {
    collecting = idle && !f ? collecting + dt : Infinity;
    if (!f) {
      last = undefined;
      activity = 0;
    }
    tracking =
      !f && (changing === true || (changing !== undefined && Math.abs(scene.rotation.z) > 0.005));
    // When a fade ends let the current stance finish at its original
    // anchor. A timer would drag the sole before the next toe-off.
    if (f || changing === undefined || idle) for (const leg of legs) leg.locked = false;
    const contact = tracking || legs[0]!.locked || legs[1]!.locked;
    if (!f && !plane) {
      pitch = yaw = 0;
      if (collecting < 0.38 || contact) stabilize(root, lift);
      return;
    }
    root.getWorldPosition(origin);
    root.getWorldQuaternion(frame);
    forward.set(0, 0, 1).applyQuaternion(frame);
    left.crossVectors(UP, forward);
    const scale = scene.scale.x / trialScale(id);
    const sole = shoeHeight(oguri, 0, dressed) * scale;
    const d = f ? along(f, origin.x, origin.z) : 0;
    const weight = f
      ? 1 - smoothstep(Math.max(-d, d - f.length), 0, 0.55)
      : smoothstep(1 - plane!.ny, 0.00001, 0.0005);
    if (weight <= 0) {
      pitch = yaw = 0;
      return;
    }
    for (const { bone, saved } of joints) saved.copy(bone.quaternion);
    savedHip.copy(hip.position);
    applied = true;
    if (f) normal.set(0, 1, 0);
    else normal.set(plane!.nx, plane!.ny, plane!.nz).normalize();
    const grade = f ? forward.x * f.dx + forward.z * f.dz : -normal.dot(forward);
    // Finish the last step before gathering the feet. Keep the same tread
    // when the player turns in place, even right next to a nosing.
    const drive = smoothstep(speed, 0.04, 0.7) * smoothstep(Math.abs(grade), 0.25, 0.85);
    if (f) {
      if (last !== f) activity = drive;
      if (last !== f || activity > 0.97 || Math.abs(d / f.tread - standing - 0.5) > 1.15)
        standing = Math.floor(d / f.tread);
      last = f;
      activity += clamp(drive - activity, -5 * dt, 5.2 * dt);
    }
    const moving = smoothstep(activity, 0, 1);
    const sprint = f ? smoothstep(speed / f.tread, 3.4, 4.6) : 0;
    // Height follows the continuous ramp. Only the legs follow the step edges.
    const surface = f
      ? f.y + clamp(d / f.tread, 0, f.count) * f.rise
      : plane!.y - ((origin.x - plane!.x) * normal.x + (origin.z - plane!.z) * normal.z) / normal.y;
    const oldHip = hip.getWorldPosition(a).y;
    let drop = f
      ? (lerp(
          treadHeight(f, standing) + scale * 1.04,
          surface + scale * (1.066 - 0.01 * sprint) + 0.009 * Math.sin((2 * Math.PI * d) / f.tread),
          moving,
        ) -
          oldHip) *
        weight
      : 0;
    for (const leg of legs) {
      const { target, orientation, thigh, knee, foot, i } = leg;
      foot.getWorldPosition(c);
      foot.getWorldQuaternion(orientation);
      if (f) {
        step(f, d, i, a);
        const lateral = (i === 0 ? 1 : -1) * 0.093 * scale;
        const sideD = lateral * (left.x * f.dx + left.z * f.dz);
        // When leaving or returning to rest, clear the riser before sliding
        // the shoe across it. Both feet keep their own support height.
        const restY = treadHeight(f, standing);
        const above = smoothstep(a.x / f.tread - standing - 0.5, -0.45, 0.45);
        const early = smoothstep(activity, 0, 0.55);
        const late = smoothstep(activity, 0.44, 1);
        const center = lerp((standing + 0.5) * f.tread, a.x, lerp(early, late, above));
        // Project the half-length and half-width of the boot onto the
        // climb axis. Leave room for the outside toe during a pivot.
        const boot =
          scale * (0.134 * Math.abs(grade) + 0.059 * Math.abs(left.x * f.dx + left.z * f.dz));
        const overhang = Math.max(0, sideD + boot - f.tread / 2);
        // Place the middle of each shoe over the tread, not its ankle.
        const travel =
          center -
          d -
          lerp(overhang, sideD, moving) -
          grade * (oguri ? 0.08 : 0.061) * scale -
          Math.max(0, 0.15 * scale - f.tread / 2);
        target.copy(origin).addScaledVector(left, lateral);
        target.x += f.dx * travel;
        target.z += f.dz * travel;
        const roll = a.z * moving * (grade > 0 ? 0.16 : 0.24);
        target.y = lerp(restY, a.y, lerp(late, early, above)) + sole + 0.004 + roll * 0.15 * scale;
        target.lerp(c, 1 - weight);
        orientation.slerp(
          rot.setFromAxisAngle(left, roll).multiply(frame).multiply(leg.bind),
          weight,
        );
      } else {
        // Transport the animated sole into the support plane; preserve toe
        // roll, swing clearance and the actual yaw of each foot.
        target.copy(c);
        rot.copy(orientation).multiply(inv.copy(leg.bind).invert());
        up.copy(UP).applyQuaternion(rot);
        const angle = Math.atan2(up.dot(forward), up.y);
        const h = shoeHeight(oguri, angle, dressed) * scale;
        const gap = Math.max(c.y - origin.y - h, (lift?.(i) ?? 0) * scale, 0.001 * scale);
        if (contact) trackContact(leg, gap, angle, h, scale);
        const floor =
          surface -
          ((target.x - origin.x) * normal.x + (target.z - origin.z) * normal.z) / normal.y;
        target.y = lerp(c.y, floor + (h + gap) / normal.y, weight);
        rot.setFromUnitVectors(UP, normal);
        orientation.slerp(rot.multiply(orientation), weight);
        if (collecting < 0.38) gatherFoot(leg, scale);
      }
      thigh.getWorldPosition(a);
      knee.getWorldPosition(b);
      const length = a.distanceTo(b) + b.distanceTo(c) - 0.002;
      const span = (target.x - a.x) ** 2 + (target.z - a.z) ** 2;
      drop = Math.min(drop, target.y + Math.sqrt(Math.max(0, length * length - span)) - a.y);
    }
    drop = settleHeight(drop);
    hip.getWorldPosition(a);
    a.y += clamp(drop, -0.21 * scale, 0.16 * scale);
    hip.position.copy(hip.parent!.worldToLocal(a));
    for (const leg of legs) solve(leg);

    // Look a few treads ahead. Ease the head independently as the body turns.
    const rise = f ? (grade * f.rise) / f.tread : grade / normal.y;
    const across = f ? (left.x * f.dx + left.z * f.dz) * Math.sign(grade) : 0;
    const lean = (0.09 + 0.09 * sprint) * moving * weight * Math.max(0, grade);
    rotateWorld(spine, turn.setFromAxisAngle(left, lean));
    const look = weight * smoothstep(speed, 0.08, 0.8);
    pitch = damp(pitch, clamp(0.095 - 0.34 * rise, -0.13, 0.31) * look, 9, dt);
    yaw = damp(yaw, clamp(across, -0.26, 0.26) * moving * look, 7, dt);
    turn.setFromAxisAngle(UP, yaw).multiply(rot.setFromAxisAngle(left, pitch - lean));
    rotateWorld(head, turn);
  }
  function plantedSide() {
    if (collecting >= 0.38) return;
    return collecting < 0.2 ? loaded : 1 - loaded;
  }
  return { restore, apply, gather, plantedSide };
}
