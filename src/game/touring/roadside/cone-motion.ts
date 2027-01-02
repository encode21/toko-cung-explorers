type Hitter = { x: number; z: number; yaw: number; speed: number };
const FLAT = 1.42;
const REST_Y = 0.19;
/** A fallen cone is put back up once nobody has touched it for this long. */
const STAND_AGAIN = 45;

export const createCones = (spots: readonly (readonly [number, number])[]) =>
  spots.map(([x, z]) => ({
    home: [x, z] as const,
    x,
    y: 0,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    /** Horizontal axis it falls around. */
    ax: 1,
    az: 0,
    tilt: 0,
    spin: 0,
    down: false,
    age: 0,
  }));
export type Cone = ReturnType<typeof createCones>[number];

/** Knock the cone over when a footprint of half width and half length reaches it. */
export function hitCone(c: Cone, v: Hitter, [width, length]: readonly [number, number]) {
  if (c.y > 0.5) return false;
  const dx = c.x - v.x,
    dz = c.z - v.z;
  if (Math.abs(dx) + Math.abs(dz) > 6) return false;
  const fx = Math.sin(v.yaw),
    fz = Math.cos(v.yaw);
  const along = dx * fx + dz * fz,
    side = dx * fz - dz * fx;
  if (Math.abs(along) > length + 0.17 || Math.abs(side) > width + 0.17) return false;
  const pace = Math.abs(v.speed);
  if (pace < 0.3 || (c.down && c.age < 0.35)) return false;
  const push = Math.sign(v.speed) * Math.min(9, 0.6 + pace * 0.55),
    out = (side < 0 ? -1 : 1) * Math.min(2.6, 0.5 + pace * 0.14);
  c.vx = fx * push + fz * out;
  c.vz = fz * push - fx * out;
  c.vy = Math.min(3.4, pace * 0.19);
  const speed = Math.hypot(c.vx, c.vz) || 1;
  c.ax = c.vz / speed;
  c.az = -c.vx / speed;
  c.down = true;
  c.age = 0;
  return true;
}

/** Returns whether the cone has to be drawn again. `ground` is the soil under it. */
export function stepCone(c: Cone, dt: number, ground = 0) {
  if (!c.down) return false;
  c.age += dt;
  if (c.age > STAND_AGAIN) {
    Object.assign(c, { x: c.home[0], z: c.home[1], y: 0, tilt: 0, spin: 0, down: false });
    return true;
  }
  const speed = Math.hypot(c.vx, c.vz);
  if (speed < 0.02 && c.tilt >= FLAT && c.y <= ground + REST_Y) return false;
  c.tilt = Math.min(FLAT, c.tilt + dt * (3.5 + speed * 0.9));
  const floor = ground + REST_Y * Math.sin(c.tilt);
  c.vy -= 9.8 * dt;
  c.y += c.vy * dt;
  const grounded = c.y <= floor;
  if (grounded) {
    c.y = floor;
    c.vy = c.vy < -1 ? -0.3 * c.vy : 0;
  }
  const keep = Math.exp(-(grounded ? 2.6 : 0.2) * dt);
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.vx = speed < 0.05 ? 0 : c.vx * keep;
  c.vz = speed < 0.05 ? 0 : c.vz * keep;
  c.spin += speed * dt * 1.6;
  return true;
}
