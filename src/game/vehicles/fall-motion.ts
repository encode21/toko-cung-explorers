/** Choreography of a rider coming off a bike, in ms after the crash. */
export const FALL_MS = 2650;

/** Smooth curve through uneven keys. Flat at turning points, so nothing overshoots. */
export function curve(keys: readonly (readonly number[])[], at: number, k: number) {
  const last = keys.length - 1;
  if (at <= keys[0]![0]!) return keys[0]![k]!;
  if (at >= keys[last]![0]!) return keys[last]![k]!;
  let i = 0;
  while (keys[i + 1]![0]! < at) i++;
  const slope = (n: number) =>
    (keys[n + 1]![k]! - keys[n]![k]!) / (keys[n + 1]![0]! - keys[n]![0]!);
  const tangent = (n: number) => {
    if (n === 0 || n === last) return 0;
    const a = slope(n - 1),
      b = slope(n);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = keys[i + 1]![0]! - keys[i]![0]!,
    t = (at - keys[i]![0]!) / h;
  const a = keys[i]![k]!,
    b = keys[i + 1]![k]!;
  return (
    a +
    (b - a) * t * t * (3 - 2 * t) +
    h * (tangent(i) * t * (1 - t) ** 2 - tangent(i + 1) * t * t * (1 - t))
  );
}

// ms, lean of the whole body (+ on its face, - on its back), roll, roll with a full tumble, hips.
const CRASH_BODY = [
  [0, 0, 0, 0, 0.75],
  [200, 0.45, 0.15, 0.15, 0.95],
  [430, 1.35, 0.85, 0.95, 0.3],
  [700, 1.6, 0.6, 3.5, 0.2],
  [930, 1.58, 0.25, 5.5, 0.17],
  [1150, 1.57, 0, 6.283, 0.14],
  [1480, 1.57, 0, 6.283, 0.14],
  [1700, 1.45, 0, 6.283, 0.2],
  [1900, 1.3, 0, 6.283, 0.42],
  [2200, 0.3, 0, 6.283, 0.5],
  [2450, 0.2, 0, 6.283, 0.68],
  [FALL_MS, 0, 0, 6.283, 0.75],
];
const SLIDE_BODY = [
  [0, 0, 0, 0, 0.75],
  [180, -0.5, 0.35, 0.35, 0.5],
  [400, -1.3, 0.7, 0.7, 0.2],
  [700, -1.5, 0.45, 0.45, 0.15],
  [1000, -1.55, 0.1, 0.1, 0.14],
  [1350, -1.3, 0, 0, 0.14],
  [1620, -0.35, 0, 0, 0.16],
  [2050, 0.5, 0, 0, 0.38],
  [2350, 0.3, 0, 0, 0.6],
  [FALL_MS, 0, 0, 0, 0.75],
];
export function fallBody(at: number, sliding: boolean, tumble: boolean) {
  const keys = sliding ? SLIDE_BODY : CRASH_BODY;
  return {
    pitch: curve(keys, at, 1),
    roll: curve(keys, at, tumble ? 3 : 2),
    hips: curve(keys, at, 4),
  };
}

/* ms, then radians: back curl, twist, side bend, head nod, head turn,
   near leg (swing forward, out, knee), far leg, near arm (swing, out, elbow), far arm. */
const CRASH = [
  [0, 0.3, 0, 0, -0.2, 0, 1.3, 0.35, 1.3, 1.3, 0.35, 1.3, 1, 0.2, 0.4, 1, 0.2, 0.4],
  [200, -0.1, 0.2, 0, -0.3, 0, 0.6, 0.4, 0.8, 0, 0.3, 0.4, 2.2, 0.4, 0.2, 1.6, 0.6, 0.3],
  [430, 0.5, 0.35, 0.1, 0.5, -0.3, 0.8, 0.25, 1.1, -0.2, 0.3, 0.6, 1.9, 0.5, 1.3, 1.1, 0.3, 1.5],
  [700, 0.55, -0.2, 0, 0.45, 0, 0.35, 0.3, 0.6, 1, 0.2, 1.4, 0.5, 0.9, 1, 1.1, 0.3, 1.5],
  [930, 0.2, 0.25, -0.1, 0.2, 0.3, 0.7, 0.3, 1, 0.1, 0.45, 0.3, 0.2, 1.3, 0.4, -0.3, 0.8, 0.5],
  [1150, 0, 0, 0, -0.1, 1, 0.05, 0.25, 0.12, 0.35, 0.45, 0.7, 2.1, 0.9, 1, 0.2, 0.5, 0.5],
  [1480, -0.08, 0, 0, -0.35, 0.7, 0.05, 0.25, 0.2, 0.4, 0.42, 0.8, 1.7, 0.8, 1.5, 0.5, 0.6, 1],
  [1700, -0.35, 0, 0, -0.45, 0.1, 0.15, 0.2, 0.3, 0.5, 0.3, 0.8, 1, 0.45, 1.4, 1, 0.45, 1.4],
  [1900, 0.1, 0, 0, -0.35, 0, 1.45, 0.16, 1.5, 1.35, 0.2, 1.45, 1.4, 0.2, 0.1, 1.45, 0.2, 0.1],
  [2200, 0.25, 0, 0, -0.1, 0, 1.75, 0.16, 1.5, 0.3, 0.14, 1.6, 1.1, 0.12, 0.6, 0.6, 0.3, 0.5],
  [2450, 0.28, 0, 0, 0.1, 0, 0.8, 0.12, 0.9, 0.05, 0.12, 0.5, 0.6, 0.12, 0.5, 0.2, 0.2, 0.3],
  [FALL_MS, 0, 0, 0, 0, 0, 0, 0.06, 0.04, 0, 0.06, 0.04, 0.03, 0.12, 0.12, 0.03, 0.12, 0.12],
];
const SLIDE = [
  [0, 0.3, 0, 0, -0.2, 0, 1.3, 0.35, 1.3, 1.3, 0.35, 1.3, 1, 0.2, 0.4, 1, 0.2, 0.4],
  [180, 0.2, 0.3, 0.2, 0.1, 0, 0.8, 0.6, 0.5, 1.2, 0.5, 1.2, 0.3, 0.9, 0.3, 1.1, 0.5, 0.4],
  [400, 0.35, 0.3, 0.15, 0.45, 0, 0.5, 0.3, 0.35, 0.95, 0.3, 1.1, -0.3, 0.7, 0.5, 0.5, 1.1, 0.5],
  [700, 0.25, 0.1, 0, 0.5, 0.1, 0.25, 0.35, 0.2, 0.75, 0.35, 0.9, 0.1, 1.2, 0.6, 0.2, 1.3, 0.5],
  [1000, 0.05, 0, 0, 0.1, 0.35, 0.1, 0.3, 0.15, 0.5, 0.35, 0.8, 0.1, 1.05, 0.5, 0.2, 1.1, 0.7],
  [1350, 0.45, 0, 0, 0.45, 0, 0.5, 0.25, 0.6, 0.8, 0.25, 1.1, -0.5, 0.6, 0.6, -0.5, 0.6, 0.6],
  [1620, 0.35, 0, 0, 0.1, 0, 2.1, 0.2, 2.25, 2.2, 0.2, 2.5, -0.75, 0.4, 0.2, -0.7, 0.4, 0.2],
  [2050, 0.35, 0, 0, -0.2, 0, 1.95, 0.2, 2, 1.8, 0.2, 2, 1, 0.2, 0.5, 0.9, 0.2, 0.5],
  [2350, 0.25, 0, 0, 0, 0, 0.95, 0.12, 1.1, 0.85, 0.12, 1, 0.5, 0.12, 0.5, 0.5, 0.12, 0.5],
  [FALL_MS, 0, 0, 0, 0, 0, 0, 0.06, 0.04, 0, 0.06, 0.04, 0.03, 0.12, 0.12, 0.03, 0.12, 0.12],
];
export type BodyPose = {
  curl: number;
  twist: number;
  bend: number;
  nod: number;
  look: number;
  /** [swing forward, out to the side, bend] for the character's left (+x) and right side. */
  legs: [number, number, number][];
  arms: [number, number, number][];
};
// Share of the lift: squat, take hold, push up with the legs.
const LIFT = [
  [0, 0, 0, 0, 0, 0],
  [0.24, 0.62, 0.15, 1.75, 1.95, 0.9],
  [0.4, 0.68, -0.1, 1.72, 1.95, 0.95],
  [0.68, 0.5, -0.25, 1, 1.2, 0.9],
  [0.9, 0.16, 0, 0.3, 0.42, 0.75],
  [1, 0.05, 0, 0.12, 0.2, 0.6],
];
export function liftLimbs(at: number): BodyPose & { grip: number } {
  const v = (k: number) => curve(LIFT, at, k);
  // The front foot steps in, the other one carries the push.
  const legs: BodyPose["legs"] = [
    [v(3), 0.22, v(4)],
    [v(3) * 0.72, 0.22, v(4) * 0.95],
  ];
  const arm: [number, number, number] = [v(5), 0.15, 0.2];
  return {
    curl: v(1),
    twist: 0,
    bend: 0,
    nod: v(2),
    look: 0,
    legs,
    arms: [arm, [...arm]],
    grip: curve(
      [
        [0.08, 0],
        [0.3, 1],
        [0.94, 1],
        [1, 0.7],
      ],
      at,
      1,
    ),
  };
}

/** `side` mirrors the pose for a rider who falls the other way. */
export function fallLimbs(at: number, sliding: boolean, side: number, shake = 0): BodyPose {
  const keys = sliding ? SLIDE : CRASH;
  const v = (k: number) => curve(keys, at, k + 1);
  // Loose limbs rattle over the asphalt while the body still slides.
  const jolt = (k: number) => shake * 0.13 * Math.sin(k * 2.1 + shake * (31 + 7 * k));
  const limb = (k: number): [number, number, number] => [
    v(k) + jolt(k),
    v(k + 1) + jolt(k + 1),
    Math.max(0.02, v(k + 2) + jolt(k + 2)),
  ];
  const legs = [limb(5), limb(8)],
    arms = [limb(11), limb(14)];
  if (side < 0) {
    legs.reverse();
    arms.reverse();
  }
  return {
    curl: v(0),
    twist: side * v(1),
    bend: side * v(2),
    nod: v(3) + jolt(3),
    look: side * v(4),
    legs,
    arms,
  };
}
