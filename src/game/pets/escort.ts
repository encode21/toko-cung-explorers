import { isCat } from "./catCoats.ts";
import { createFollower, follow, followStop, type Follower, type PetKind } from "./model.ts";

type Point = Follower["position"];
/** Return the walkable height, or null if the route or the footing is unsafe. */
export type EscortGround = (from: Point, to: Point, owner: Point) => number | null;

// Choose a free shoulder on arrival, including after dismounting.
// Leave the other shoulder available for Benni whenever possible.
export function besideOwner(
  owner: Point,
  yaw: number,
  stop: number,
  ground?: EscortGround,
  greeting = 0,
) {
  const f = createFollower(owner, yaw, 0, stop);
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  function place(side: number, forward: number) {
    f.position[0] = owner[0] + cos * side + sin * forward;
    f.position[2] = owner[2] - sin * side + cos * forward;
    const y = ground ? ground(owner, f.position, owner) : owner[1];
    if (y === null) return false;
    f.position[1] = y;
    return true;
  }
  // A newly summoned companion can still trot over from the side.
  // In a corridor try the open ends before reducing the clearance.
  if (greeting > stop && (place(-greeting, 0) || place(greeting, 0))) {
    f.yaw = Math.atan2(owner[0] - f.position[0], owner[2] - f.position[2]);
  } else if (!place(-stop, 0) && !place(stop, 0) && !place(0, stop) && !place(0, -stop)) {
    // A floor may not be loaded yet on arrival. Don't spawn inside the player.
    return createFollower(owner, yaw, 0, stop);
  }
  return f;
}

// Unmounted Pegasus and Mecha spread their wings at chase speed.
// The phoenix flies even at a walk. Fold back within reach on stopping.
function spacing(kind: PetKind, stage: number, stop: number, pace: number) {
  const normal = stop + 0.12;
  if (stage !== 3) return normal;
  if (kind === "feniks") return 4.05;
  if (kind === "pegasus" || kind === "naga_mecha") {
    const spread = Math.min(1, Math.max(0, (pace - 3.3) / 1.6));
    return normal + spread * ((kind === "pegasus" ? 2.7 : 4.15) - normal);
  }
  return normal;
}

function formation(owner: Point, yaw: number, f: Follower) {
  const dx = f.position[0] - owner[0],
    dz = f.position[2] - owner[2];
  return {
    x: owner[0],
    z: owner[2],
    yaw,
    side: dx * Math.cos(yaw) - dz * Math.sin(yaw) > 0 ? 1 : -1,
    still: 1,
    pace: 0,
    distance: 0,
    waiting: false,
    probe: 0,
    narrow: false,
    floor: owner[1],
    goal: [...owner] as Point,
  };
}

const formations = new WeakMap<Follower, ReturnType<typeof formation>>();

function turn(f: Follower, yaw: number, dt: number) {
  const a = yaw - f.yaw;
  const step = Math.atan2(Math.sin(a), Math.cos(a)) * -Math.expm1(-13 * dt);
  f.yaw += Math.max(-9 * dt, Math.min(9 * dt, step));
}

/** Walk abreast in open space. Keep the original breadcrumb path for narrow
 * passages and for cats. The displayed position is also the interaction point. */
export function escort(
  f: Follower,
  owner: Point,
  yaw: number,
  dt: number,
  kind: PetKind,
  stage: number,
  ground?: EscortGround,
) {
  const stop = followStop(kind, stage);
  if (isCat(kind) || stage === 4) {
    follow(f, owner, yaw, dt, stop);
    return;
  }
  if (dt <= 0) return;
  let s = formations.get(f);
  const previous = s ?? { x: f.trail[0]?.[0] ?? owner[0], z: f.trail[0]?.[2] ?? owner[2] };
  const dx = owner[0] - previous.x,
    dz = owner[2] - previous.z;
  const step = Math.hypot(dx, dz);
  const x = f.position[0] - owner[0],
    z = f.position[2] - owner[2];
  const gap = Math.hypot(x, z);
  if (step > 12 || gap > 24 || Math.abs(f.position[1] - owner[1]) > 12) {
    Object.assign(f, besideOwner(owner, yaw, stop, ground));
    formations.delete(f);
    return;
  }
  if (!s) {
    s = formation(owner, yaw, f);
    formations.set(f, s);
  }
  // Ignore turns in place, jumps and tiny corrections between network poses.
  s.still += dt;
  if (step > 0.045) {
    const angle = Math.atan2(dx, dz);
    const moving = s.still < 0.18;
    const pace = step / s.still;
    const approach = (dx * x + dz * z) / (step * Math.max(0.001, gap));
    if (
      gap < stop + 2.35 &&
      approach > 0.72 &&
      (!moving || s.waiting || f.speed < 1 || Math.cos(angle - s.yaw) < 0.65)
    )
      s.waiting = true;
    else if (gap > stop + 0.25 && approach < 0.3) s.waiting = false;
    // On a U-turn let the pet keep its place in the world instead of
    // crossing the owner's legs to reclaim a particular shoulder.
    if (s.side * (x * Math.cos(angle) - z * Math.sin(angle)) < -0.45 * stop) s.side *= -1;
    if (Math.cos(angle - s.yaw) < 0.9) s.probe = 0;
    s.yaw = angle;
    s.pace = moving ? s.pace + (pace - s.pace) * -Math.expm1(-10 * s.still) : Math.min(pace, 7.4);
    s.distance += step;
    s.x = owner[0];
    s.z = owner[2];
    s.still = 0;
  }
  const walking = s.still < 0.12;
  // Once settled, tolerate network jitter without edging away or restarting
  // the walk cycle. Even the largest adult stays inside the care radius.
  const settled = gap <= stop + (f.idle > 0 ? 0.12 : 0.06);
  if (!walking && !settled) s.waiting = false;
  const hold = s.waiting || (!walking && settled);
  const goal = s.goal;
  if (hold) {
    f.velocity = f.speed = 0;
    f.idle += dt;
    if (gap > 0.25) turn(f, Math.atan2(-x, -z), dt);
    // Let an airborne dismount settle. A raised curb stays at its sampled height.
    if (owner[1] < s.floor - 0.001) {
      goal[0] = f.position[0];
      goal[1] = owner[1];
      goal[2] = f.position[2];
      f.position[1] = ground?.(owner, goal, owner) ?? owner[1];
    }
    s.floor = Math.min(s.floor, owner[1]);
    s.probe = 0;
    return;
  }
  if (walking) {
    // Advance a little then fall level again. Vary by distance travelled,
    // so an idle pet never orbits or earns daily walk credit on its own.
    const lateral = s.side * spacing(kind, stage, stop, s.pace);
    // A strafe can put the near shoulder right in the line of sight.
    // Move further ahead only while travelling across the camera.
    const acrossView = Math.max(0, s.side * Math.sin(s.yaw - yaw));
    const lead =
      0.28 +
      0.63 * Math.sin(s.distance * 0.41) +
      Math.min(9, s.pace) * 0.23 +
      acrossView ** 4 * stop;
    const sin = Math.sin(s.yaw),
      cos = Math.cos(s.yaw);
    goal[0] = owner[0] + cos * lateral + sin * lead;
    goal[2] = owner[2] - sin * lateral + cos * lead;
  } else {
    const k = stop / gap;
    goal[0] = owner[0] + x * k;
    goal[2] = owner[2] + z * k;
  }
  goal[1] = owner[1];
  if (ground) {
    s.probe -= dt;
    if (s.probe <= 0) {
      let y = ground(f.position, goal, owner);
      // Only switch lanes once we have filed in behind the player. A direct
      // switch between shoulders would cut across the player's feet.
      if (
        y === null &&
        walking &&
        s.narrow &&
        Math.abs(x * Math.cos(s.yaw) - z * Math.sin(s.yaw)) < 0.4
      ) {
        const across = 2 * s.side * spacing(kind, stage, stop, s.pace);
        goal[0] -= Math.cos(s.yaw) * across;
        goal[2] += Math.sin(s.yaw) * across;
        y = ground(f.position, goal, owner);
        if (y !== null) s.side *= -1;
      }
      s.narrow = y === null;
      s.floor = y ?? owner[1];
      s.probe = 0.1;
    }
    if (s.narrow) {
      follow(f, owner, yaw, dt, stop);
      return;
    }
    goal[1] = s.floor;
  }
  // If a wall blocks the next side step, rejoin the last safe owner trail.
  const anchor = f.trail[0] ?? (f.trail[0] = [...owner]);
  anchor[0] = owner[0];
  anchor[1] = owner[1];
  anchor[2] = owner[2];
  f.trail.length = 1;
  f.trailLength = f.unsampled = 0;
  const gx = goal[0] - f.position[0],
    gz = goal[2] - f.position[2];
  const travel = Math.hypot(gx, gz);
  if (travel > 0.001) turn(f, Math.atan2(gx, gz), dt);
  const v = f.velocity;
  const want = Math.min(9, travel * 4);
  f.velocity = v + Math.min(19 * dt, (want - v) * -Math.expm1(-14 * dt));
  // Turn before moving off in a different direction, particularly when
  // slowing from a sprint to face the owner.
  const alignment =
    travel > 0.001 ? Math.max(0, (gx * Math.sin(f.yaw) + gz * Math.cos(f.yaw)) / travel) : 1;
  const moved = Math.min(travel, (v + f.velocity) * 0.5 * dt * alignment ** 2);
  if (moved > 0) {
    f.position[0] += (gx * moved) / travel;
    f.position[2] += (gz * moved) / travel;
  }
  f.position[1] += (goal[1] - f.position[1]) * -Math.expm1(-16 * dt);
  f.speed = moved / dt;
  f.idle = moved > 0 ? 0 : f.idle + dt;
}
