import { angleDelta } from "./bus-motion.ts";

// Elevated LRT loop. Stops, deck height and schedule are mirrored in world-bus.php (backend).
export const LRT_LEG_MS = 50000,
  LRT_DWELL_MS = 15000;
export const LRT_FARE = 5000;
type P = { x: number; z: number };
const deg90 = Math.PI / 2;
const plans = [
  // id, label, x, z, station yaw. Interchange stations face the same way as their halte.
  ["lrt-blok-m", "Blok M", -416, -42, 0, null],
  ["lrt-senayan", "Senayan", -288, -270, deg90, null],
  ["lrt-semanggi", "Semanggi", -160, -642, 0, "tj-semanggi"],
  ["lrt-dukuh-atas", "Dukuh Atas", -160, -872, 0, "tj-sudirman"],
  ["lrt-menteng", "Menteng", 222, -1000, -deg90, "tj-menteng"],
  ["lrt-rasuna", "Rasuna Said", 380, -826, Math.PI, "tj-rasuna"],
  ["lrt-kuningan", "Kuningan", 479, -480, deg90, null],
  ["lrt-cawang", "Cawang", 590, 20, -deg90, "tj-cawang"],
  ["lrt-pancoran", "Pancoran", 478, 20, -deg90, null],
  ["lrt-pejaten", "Pejaten", 394, 242, 0, null],
  ["lrt-kemang", "Kemang", -16, 342, -deg90, "tj-kemang"],
  ["lrt-fatmawati", "Fatmawati", -322, 342, -deg90, null],
] as const;
export type LrtId = (typeof plans)[number][0];

/** Station section, metres. Local +Z runs along the platform, X across it. */
export const LRT = {
  rail: 12.2,
  platform: 13.2,
  concourse: 8.2,
  halfLength: 32,
  platformHalf: 30,
  islandHalf: 3.2,
  concourseHalfLength: 16,
  concourseHalfWidth: 6.4,
  line: 2.1,
  siding: 4.7,
  bridgeHalf: 1.5,
  /** Street stairs: centre offset from the kerb, half width, and where they land. */
  stairOut: 2.4,
  stairHalf: 0.95,
  stairRun: 13,
} as const;
/** Interchange walkway from the concourse down to the JPO deck (halte centre is 24 m along +Z). */
export const LRT_LINK = { x: 4.2, half: 1, from: 16, stairs: 34.3, to: 38.8, deck: 5.7 } as const;
export const LRT_HALTE_GAP = 24;

const corners: [number, number, number][] = [
  [-416, -270, 30],
  [-160, -270, 30],
  [-160, -1000, 70], // swings inside Bundaran HI, clear of the monument
  [380, -1000, 30],
  [380, -480, 30],
  [606, -480, 30],
  [606, -104, 23],
  [652, -104, 23],
  [652, 20, 30],
  [394, 20, 30],
  [394, 342, 30],
  [-416, 342, 30],
];
/** Circular arcs, so the tightest bend is exactly the radius above. */
export const LRT_PATH: P[] = (() => {
  const out: P[] = [{ x: -416, z: -42 }];
  corners.forEach(([x, z, r], i) => {
    const a = corners.at(i - 1)!,
      b = corners[(i + 1) % corners.length]!;
    const ux = Math.sign(a[0] - x),
      uz = Math.sign(a[1] - z),
      vx = Math.sign(b[0] - x),
      vz = Math.sign(b[1] - z);
    const steps = Math.ceil((r * deg90) / 1.5);
    for (let n = 0; n <= steps; n++) {
      const t = (n / steps) * deg90,
        p = r * (1 - Math.sin(t)),
        q = r * (1 - Math.cos(t));
      out.push({ x: x + ux * p + vx * q, z: z + uz * p + vz * q });
    }
  });
  out.push({ x: -416, z: -42 });
  return out;
})();
const marks = [0];
for (let i = 1; i < LRT_PATH.length; i++)
  marks.push(
    marks[i - 1]! +
      Math.hypot(LRT_PATH[i]!.x - LRT_PATH[i - 1]!.x, LRT_PATH[i]!.z - LRT_PATH[i - 1]!.z),
  );
export const LRT_LENGTH = marks.at(-1)!;
const wrap = (s: number, n = LRT_LENGTH) => ((s % n) + n) % n;
const smooth = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/** Centre of the viaduct at distance `s` along the loop; yaw is the forward heading. */
export function lrtCentre(s: number) {
  s = wrap(s);
  let lo = 0,
    hi = marks.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (marks[mid]! <= s) lo = mid;
    else hi = mid;
  }
  const a = LRT_PATH[lo]!,
    b = LRT_PATH[hi]!,
    t = (s - marks[lo]!) / (marks[hi]! - marks[lo]! || 1);
  const x = a.x + (b.x - a.x) * t,
    z = a.z + (b.z - a.z) * t;
  return { x, z, y: LRT.rail, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
/** Beam underside below the rail top. The span over the Semanggi flyover hangs between its side
 * girders instead of on a deep beam, so trucks fit below while the rail stays level. */
export const lrtShallow = (x: number, z: number) => Math.abs(x + 160) < 5 && Math.abs(z + 480) < 14;
export const lrtBeamDepth = (x: number, z: number) => (lrtShallow(x, z) ? 0.95 : 1.55);

const along = (x: number, z: number) => {
  let best = Infinity,
    at = 0;
  for (let i = 1; i < LRT_PATH.length; i++) {
    const a = LRT_PATH[i - 1]!,
      b = LRT_PATH[i]!,
      dx = b.x - a.x,
      dz = b.z - a.z,
      n = dx * dx + dz * dz;
    if (!n) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / n));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) {
      best = d;
      at = marks[i - 1]! + Math.sqrt(n) * t;
    }
  }
  return at;
};
export const LRT_STOPS = plans.map(([id, label, x, z, yaw, halte]) => ({
  id,
  label,
  name: "Stasiun LRT " + label,
  x,
  z,
  yaw,
  halte,
  /** Only these sit right beside their halte and share its footbridge. */
  linked: ["lrt-dukuh-atas", "lrt-rasuna", "lrt-cawang", "lrt-kemang"].includes(id),
  s: id === "lrt-blok-m" ? 0 : along(x, z),
  board: [x, LRT.platform + 0.83, z] as [number, number, number],
}));
export type LrtStop = (typeof LRT_STOPS)[number];
export const isLrt = (id: string): id is LrtId => LRT_STOPS.some((s) => s.id === id);
export const lrtStop = (id: LrtId) => LRT_STOPS.find((s) => s.id === id)!;

export function lrtLocal(stop: LrtStop, x: number, z: number) {
  const c = Math.cos(stop.yaw),
    s = Math.sin(stop.yaw),
    dx = x - stop.x,
    dz = z - stop.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}
export function lrtWorld(stop: LrtStop, x: number, z: number) {
  const c = Math.cos(stop.yaw),
    s = Math.sin(stop.yaw);
  return { x: stop.x + x * c + z * s, z: stop.z - x * s + z * c };
}

/** The two tracks spread apart around each island platform. */
export function lrtSpread(s: number) {
  let near = Infinity;
  for (const stop of LRT_STOPS) {
    const d = Math.abs(wrap(s - stop.s + LRT_LENGTH / 2) - LRT_LENGTH / 2);
    near = Math.min(near, d);
  }
  return LRT.siding + (LRT.line - LRT.siding) * smooth((near - 33) / 32);
}
/** Direction 0 follows the loop on its left-hand track; direction 1 runs the other way. */
export type LrtDirection = 0 | 1;
export function lrtTrack(direction: LrtDirection, s: number) {
  const c = lrtCentre(s),
    side = (direction ? -1 : 1) * lrtSpread(s);
  return { x: c.x + Math.cos(c.yaw) * side, y: c.y, z: c.z - Math.sin(c.yaw) * side };
}

/** Three 18.5 m cars; every car rides on two bogies, so it follows bends without sliding off. */
export const LRT_CAR = { pitch: 18.5, bogie: 6.2, halfWidth: 1.365 } as const;
export function lrtCars(direction: LrtDirection, s: number) {
  const sign = direction ? -1 : 1;
  return [1, 0, -1].map((car) => {
    const mid = s + sign * car * LRT_CAR.pitch;
    const a = lrtTrack(direction, mid + sign * LRT_CAR.bogie),
      b = lrtTrack(direction, mid - sign * LRT_CAR.bogie);
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      z: (a.z + b.z) / 2,
      yaw: Math.atan2(a.x - b.x, a.z - b.z),
    };
  });
}

const COUNT = LRT_STOPS.length,
  HEADWAY = 2 * LRT_LEG_MS,
  CYCLE = COUNT * LRT_LEG_MS;
export const LRT_FLEET = ([0, 1] as const).flatMap((direction) =>
  Array.from({ length: COUNT / 2 }, (_, shift) => ({ direction, shift })),
);
const order = (direction: LrtDirection, index: number) =>
  direction ? (COUNT - index) % COUNT : index;
const phase = (direction: LrtDirection) => direction * (LRT_LEG_MS / 2);

export function lrtWindow(id: LrtId, direction: LrtDirection, now: number) {
  const offset = order(direction, LRT_STOPS.indexOf(lrtStop(id))) * LRT_LEG_MS + phase(direction);
  let arrivalAt = Math.floor((now - offset) / HEADWAY) * HEADWAY + offset;
  if (now >= arrivalAt + LRT_DWELL_MS) arrivalAt += HEADWAY;
  return {
    direction,
    arrivalAt,
    departureAt: arrivalAt + LRT_DWELL_MS,
    shift: wrap(arrivalAt - offset, CYCLE) / HEADWAY,
  };
}
/** 0 shut … 1 open, for the doors of whichever train stands on this track. */
const doorAt = (age: number) => Math.max(0, Math.min(1, age / 900, (LRT_DWELL_MS - age) / 900));
export const lrtDoors = (id: LrtId, direction: LrtDirection, now: number) =>
  doorAt(now - lrtWindow(id, direction, now).arrivalAt);
const RAMP = 7;
export function lrtPose(direction: LrtDirection, shift: number, now: number) {
  const t = wrap(now - phase(direction) - shift * HEADWAY, CYCLE);
  const leg = Math.floor(t / LRT_LEG_MS),
    age = t % LRT_LEG_MS;
  const from = LRT_STOPS[order(direction, leg)]!,
    to = LRT_STOPS[order(direction, (leg + 1) % COUNT)]!;
  const length = direction ? wrap(from.s - to.s) : wrap(to.s - from.s);
  const run = (LRT_LEG_MS - LRT_DWELL_MS) / 1000,
    sec = Math.max(0, age - LRT_DWELL_MS) / 1000,
    max = length / (run - RAMP);
  const speed = max * Math.min(1, sec / RAMP, (run - sec) / RAMP);
  const travelled =
    sec < RAMP
      ? (speed * sec) / 2
      : sec > run - RAMP
        ? length - (speed * (run - sec)) / 2
        : max * (sec - RAMP / 2);
  return {
    s: wrap(from.s + (direction ? -1 : 1) * travelled),
    speed,
    door: doorAt(age),
    from,
    to,
    stopped: age < LRT_DWELL_MS,
  };
}
export function lrtHops(from: LrtId, to: LrtId, direction: LrtDirection) {
  const at = (id: LrtId) => order(direction, LRT_STOPS.indexOf(lrtStop(id)));
  return wrap(at(to) - at(from), COUNT);
}
export const lrtArrival = (from: LrtId, to: LrtId, direction: LrtDirection, arrivalAt: number) =>
  arrivalAt + lrtHops(from, to, direction) * LRT_LEG_MS;
/** Local X sign of the platform edge used by a direction (station yaw is independent of travel). */
export const lrtSide = (stop: LrtStop, direction: LrtDirection) =>
  Math.sign(Math.cos(angleDelta(stop.yaw, lrtCentre(stop.s).yaw))) * (direction ? -1 : 1);
/** Where a rider steps off: just inside the platform doors of their own track. */
export function lrtPlatformPoint(stop: LrtStop, direction: LrtDirection): [number, number, number] {
  const p = lrtWorld(stop, lrtSide(stop, direction) * 2.35, 2.2);
  return [p.x, LRT.platform + 0.83, p.z];
}
