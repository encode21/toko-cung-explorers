import { MathUtils } from "three";

const { lerp, smoothstep } = MathUtils;

// Angles in radians. Spread is outward on both sides, yaw is relative to the chest.
type Arm = [
  lift: number,
  yaw: number,
  spread: number,
  elbow: number,
  tilt: number,
  heading: number,
];
type Pose = { turn: number; lean: number; bend: number; plant: number; right: Arm; left: Arm };

function pose(
  turn: number,
  lean: number,
  bend: number,
  plant: number,
  right: Arm,
  left: Arm,
): Pose {
  return { turn, lean, bend, plant, right, left };
}

function mix(a: Pose, b: Pose, w: number) {
  if (w <= 0) return a;
  if (w >= 1) return b;
  const arm = (x: Arm, y: Arm): Arm => [
    lerp(x[0], y[0], w),
    lerp(x[1], y[1], w),
    lerp(x[2], y[2], w),
    lerp(x[3], y[3], w),
    lerp(x[4], y[4], w),
    lerp(x[5], y[5], w),
  ];
  return pose(
    lerp(a.turn, b.turn, w),
    lerp(a.lean, b.lean, w),
    lerp(a.bend, b.bend, w),
    lerp(a.plant, b.plant, w),
    arm(a.right, b.right),
    arm(a.left, b.left),
  );
}

// Keep the elbow out and slightly behind the grip so the pommel clears the cuff.
export function tankerSwordArm(rise: number): Arm {
  return [-0.79 + rise, 1.02, 0.23, 1, 2.08, -0.48];
}

const open: Arm = [0.08, 0.12, 0.47, 0.64, 0, 0];
const point: Arm = [1.43, -0.24, 0.16, 0.22, 0, 0];
const staffHigh: Arm = [1.77, -0.36, 0.49, 0.54, 0.24, -1.38];
const staffOut: Arm = [1.32, 0.05, 0.19, 0.24, 1.32, -0.16];
const shield: Arm = [0.45, 0.04, 0.4, 1.06, -0.12, 0.42];
const shieldBack: Arm = [0.15, 0.23, 0.6, 0.81, -0.1, 0.87];
const block: Arm = [0.97, -0.4, 0.08, 0.91, -0.04, 0];
const swordHigh: Arm = [1.86, -0.36, 0.55, 0.89, -0.5, -0.5];
const jabRight = pose(
  0.56,
  0.34,
  0.15,
  -0.85,
  [1.31, 0.32, 0.12, 0.25, 1.49, 0.44],
  [-0.3, 0, 0.71, 0.49, 1.86, 1.74],
);
const jabLeft = pose(
  -0.56,
  0.38,
  0.17,
  0.85,
  [-0.3, 0, 0.71, 0.49, 1.86, -1.74],
  [1.31, -0.32, 0.12, 0.25, 1.49, -0.44],
);
const daggersWide = pose(
  -0.28,
  0.19,
  0.12,
  -0.61,
  [1.2, -0.89, 0.62, 0.24, 1.41, -1.42],
  [1.22, 0.89, 0.63, 0.22, 1.77, 1.42],
);
const daggersCrossed = pose(
  -0.44,
  0.27,
  0.19,
  0.58,
  [0.93, 0.51, 0.13, 1.29, 0.95, 1.13],
  [0.58, -0.48, 0.16, 1.05, 1.12, -1.16],
);

/** The relay splits each skill at contact. Keep the last wind-up pose through that boundary. */
export function roleMotion(
  role: string,
  action: string,
  t: number,
  time: number,
  carry: number,
  guard: number,
  charge: number,
  duration: number,
) {
  const tank = role === "Tanker",
    dual = role === "Assassin",
    mage = role === "Mage";
  const breath = Math.sin(time * (dual ? 2.85 : tank ? 1.8 : 2.2));
  const rise = breath * 0.035;
  const rest = tank
    ? pose(-0.16, 0.045, 0.055, 0.44, tankerSwordArm(rise), shield)
    : dual
      ? pose(
          0.23,
          0.18 + rise,
          0.14,
          -0.61,
          [0.06, -0.28, 0.59, 0.59, 1.96, -1.24],
          [0.52 + rise, 0.05, 0.38, 0.98, 1.12, 0.81],
        )
      : mage
        ? pose(
            -0.18,
            rise * 0.4,
            0.03,
            0.26,
            [0.38 + rise, -0.13, 0.31, 1.04, 0.36 + rise, -1.09],
            [0.16, -0.34, 0.27, 1.08 + rise, 0, 0],
          )
        : pose(
            0.13,
            -0.04 + rise * 0.4,
            0.025,
            -0.24,
            [0.48, -0.32, 0.38, 0.87 + rise, 0.25, -1.42],
            [0.41 + rise, -0.26, 0.38, 1.32, 0, 0],
          );
  // Draw long weapons away from the feet when running or rolling through a dodge.
  const idle =
    carry > 0
      ? mix(
          rest,
          pose(
            rest.turn,
            rest.lean,
            rest.bend * 0.56,
            0,
            tank
              ? [0.41, -0.33, 0.4, 0.85, 1.24, -0.88]
              : dual
                ? [-0.51, -0.16, 0.48, 0.54, 1.97, -1.92]
                : [0.51, -0.29, 0.4, 0.93, 0.96, -1.21],
            tank ? block : dual ? [0.36, -0.09, 0.52, 1.23, 1.02, 0.88] : open,
          ),
          smoothstep(carry, 0, 0.48),
        )
      : rest;
  const high = dual
    ? daggersCrossed
    : pose(-0.37, -0.13, 0.07, 0.43, tank ? swordHigh : staffHigh, tank ? shield : open);
  const brace = dual
    ? daggersCrossed
    : pose(
        -0.07,
        0.14,
        0.14,
        0.79,
        tank ? [0.28, -0.41, 0.58, 1.06, 0.8, -0.82] : [0.71, 0.38, 0.23, 1.02, 0.84, 1.12],
        tank ? block : point,
      );
  const ready = mix(mix(idle, high, charge), brace, guard);
  const build = (to: Pose) => mix(idle, to, smoothstep(t, 0, 0.92));
  const finish = (from: Pose, to: Pose, contact = 0.2, fade = 0.39) =>
    mix(mix(from, to, smoothstep(t, 0, contact)), idle, smoothstep(t, fade, 1));

  function move() {
    if (action.startsWith("cut") || action.startsWith("heavy")) {
      const reverse = action === "cut2";
      const heavy = action.startsWith("heavy") || action === "cut3";
      const side = reverse ? -1 : 1;
      const pull = dual
        ? daggersWide
        : tank || heavy
          ? high
          : pose(-0.28, -0.12, 0.06, 0.32, [0.6, -0.65, 0.51, 1.43, 0.63, -1.45], open);
      if (dual && duration < 0.19) {
        // Life Steal links two short lunges and a two-handed thrust without standing up.
        return reverse
          ? mix(jabRight, jabLeft, smoothstep(t, 0, 0.63))
          : mix(idle, jabRight, smoothstep(t, 0, 0.74));
      }
      const to = dual
        ? heavy
          ? daggersCrossed
          : reverse
            ? jabLeft
            : jabRight
        : tank
          ? pose(
              side * 0.83,
              heavy ? 0.41 : 0.24,
              0.17,
              -side,
              [1.32, side * 0.27, 0.21, 0.37, 1.43, side * 0.54],
              shieldBack,
            )
          : pose(
              reverse ? -0.47 : 0.31,
              heavy ? 0.28 : 0.13,
              0.09,
              -side * 0.66,
              reverse ? staffHigh : staffOut,
              reverse || heavy ? point : open,
            );
      return finish(mix(ready, pull, smoothstep(t, 0, 0.12)), to, heavy ? 0.29 : 0.26, 0.43);
    }
    if (tank) {
      const vault = pose(-0.33, -0.24, 0.04, 0.33, swordHigh, [1.18, 0.13, 0.51, 0.53, -0.5, 0.49]);
      const slam = pose(
        0.23,
        0.43,
        0.26,
        -0.94,
        [1.07, -0.21, 0.38, 0.34, 1.65, -0.6],
        [0.82, -0.15, 0.17, 0.45, 0.29, 0.12],
      );
      switch (action) {
        case "brace":
          return build(brace);
        case "skill1":
          return finish(
            brace,
            pose(0.66, 0.32, 0.18, -0.95, [1.22, 0.19, 0.11, 0.21, 1.45, -0.46], shieldBack),
          );
        case "skill2":
          return finish(
            brace,
            pose(-0.36, 0.25, 0.21, 0.95, idle.right, [1.32, -0.11, 0.17, 0.23, -0.12, 0.31]),
            0.23,
            0.61,
          );
        case "vault":
          return build(vault);
        case "plunge":
          return mix(vault, slam, smoothstep(t, 0, 1));
        case "skill3":
          return finish(slam, { ...slam, bend: 0.31, lean: 0.53 }, 0.14, 0.23);
      }
    } else if (dual) {
      const hide = pose(
        -0.52,
        0.47,
        0.22,
        -0.84,
        [-0.39, -0.28, 0.74, 0.42, 1.92, -2.13],
        [-0.28, 0.29, 0.64, 0.36, 1.76, 2.03],
      );
      switch (action) {
        case "skill1":
          return finish(
            jabLeft,
            pose(
              0.11,
              0.44,
              0.22,
              -0.94,
              [1.55, 0.27, 0.09, 0.19, 1.34, 0.15],
              [1.52, -0.25, 0.08, 0.23, 1.29, -0.19],
            ),
            0.26,
          );
        case "vanish":
          return build(hide);
        case "skill2":
          return finish(
            hide,
            pose(0.86, 0.34, 0.19, -1, [1.54, -0.31, 0.04, 0.16, 1.39, -0.77], hide.left),
          );
        case "chant":
          return mix(
            mix(idle, daggersCrossed, smoothstep(t, 0, 0.53)),
            daggersWide,
            smoothstep(t, 0.6, 1),
          );
        case "whirl":
          return { ...daggersWide, bend: daggersWide.bend + 0.07 * Math.sin(t * Math.PI) ** 2 };
        case "skill3":
          return finish(
            daggersWide,
            { ...daggersCrossed, turn: 0.53, lean: 0.37, bend: 0.23 },
            0.29,
          );
      }
    } else if (mage) {
      const rush = pose(-0.48, 0.34, 0.12, 0.7, [-0.28, -0.15, 0.64, 0.89, 0.91, -2.07], point);
      switch (action) {
        case "rush":
          return build(rush);
        case "skill1":
          return finish(rush, pose(0.36, 0.32, 0.14, -0.91, staffOut, open));
        case "chant":
          return build(high);
        case "skill2":
          return finish(high, pose(-0.52, 0.22, 0.11, 0.88, idle.right, point));
        case "skill3": {
          // Four bolts on frames 2, 9, 16 and 23 of Tempest Crown.
          const pulse = (1 + Math.cos(((t * 32 - 2) * Math.PI * 2) / 7)) / 2;
          return finish(
            high,
            pose(
              -0.14 + 0.27 * pulse,
              -0.14 + 0.12 * pulse,
              0.09 * pulse,
              0.48,
              [1.98 - 0.28 * pulse, -0.36, 0.45, 0.44, 0.29 + 0.34 * pulse, -0.86],
              [1.62, 0.37, 0.78, 0.51 - 0.3 * pulse, 0, 0],
            ),
            0.1,
            0.73,
          );
        }
      }
    } else {
      const prayer = pose(
        -0.13,
        0.11,
        0.11,
        0.28,
        [0.51, 0.23, 0.28, 1.33, 0.34, -0.89],
        [0.54, -0.63, 0.11, 1.62, 0, 0],
      );
      switch (action) {
        case "chant":
          return build(prayer);
        case "skill1":
          return finish(
            prayer,
            pose(-0.24, -0.08, 0.02, 0.49, idle.right, [1.67, -0.11, 0.53, 0.52, 0, 0]),
            0.33,
          );
        case "skill2":
          return finish(prayer, pose(0.21, 0.28, 0.14, -0.89, staffOut, point), 0.25);
        case "skill3":
          return finish(
            prayer,
            pose(0, -0.19, 0, -0.43, staffHigh, [1.91, 0.42, 0.76, 0.39, 0, 0]),
            0.31,
            0.54,
          );
      }
    }
    return ready;
  }

  const frame = move();
  return {
    ...frame,
    shift: frame.lean * 0.39,
    lift:
      t >= 0.36 || action === "skill3" || action === "whirl"
        ? 0
        : Math.max(0, frame.bend - idle.bend) * Math.sin(Math.PI * smoothstep(t, 0, 0.36)),
    roll: -frame.turn * 0.13,
  };
}
export type RoleMotion = ReturnType<typeof roleMotion>;
