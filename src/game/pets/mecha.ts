import { Group, MathUtils } from "three";
import type { CatPose } from "./cat-rig";
import {
  blue,
  breastplate,
  edge,
  hull,
  ice,
  ink,
  lance,
  mechaNeck,
  plate,
  shell,
  sides,
  steel,
} from "./mecha-armor";
import { mechaTail, mechaWing } from "./mecha-flight";
import { Pieces, disposeParts, petHeart } from "./pieces";

const { sin, cos, PI } = Math;
const { damp, clamp, smoothstep, lerp } = MathUtils;
const hipHeights = [0.506, 0.624, 0.726, 0.826];

function chassis(stage: number, mounted: boolean) {
  const b = new Pieces();
  const waist = [0.244, 0.215, 0.201, 0.192][stage]!;
  b.loft(
    hull,
    [
      [0, 0, -0.642, 0.058, 0.072],
      [0, -0.004, -0.498, 0.211, 0.225],
      [0, 0.004, -0.35, 0.249, 0.245],
      [0, -0.007, -0.099, waist, 0.223],
      [0, -0.036, 0.096, waist + 0.004, 0.242],
      [0, -0.006, 0.327, 0.261, 0.303],
      [0, 0.029, 0.497, 0.227, 0.24],
      [0, 0.024, 0.596, 0.098, 0.122],
    ],
    14,
  );
  breastplate(b, stage);
  if (mounted) {
    b.box(steel, [0, 0.207, -0.072], [0.451, 0.102, 0.474], 0.041);
    b.box(ink, [0, 0.269, -0.072], [0.412, 0.091, 0.444], 0.04);
    for (const s of sides) {
      b.box(shell, [0.218 * s, 0.209, -0.062], [0.022, 0.061, 0.357], 0.009);
      b.box(blue, [0.229 * s, 0.209, -0.062], [0.009, 0.021, 0.297], 0.003);
    }
  }
  return b;
}

function limb(body: Group, stage: number, i: number, front: boolean, height: number) {
  const upper = new Pieces(),
    guard = new Pieces(),
    claws = new Pieces();
  const z = front ? 0.354 : -0.364,
    length = 0.5 * (height - 0.071) + 0.043;
  upper.loft(
    hull,
    [
      [0, 0.157, 0, 0.028, 0.048],
      [0, 0.049, 0, 0.137, front ? 0.154 : 0.195],
      [0, -0.127, front ? 0.013 : 0.042, 0.131, front ? 0.137 : 0.167],
      [0, -0.8 * length, 0.019, 0.084, 0.096],
      [0, -length, 0, 0.078, 0.081],
    ],
    10,
  );
  guard.loft(
    shell,
    [
      [0, 0.024, 0, 0.096, 0.108],
      [0, -0.014, 0, 0.114, 0.12],
      [0, -length * 0.55, 0, 0.075, 0.079],
      [0, -length + 0.052, 0, 0.071, 0.072],
      [0, -length + 0.017, 0, 0.069, 0.069],
    ],
    9,
  );
  guard.tube(edge, [0, -0.012, 0], 0.121, 0.121, 0.025, [0, 0, 0], 10);
  guard.tube(shell, [0, -length + 0.035, 0], 0.079, 0.078, 0.026, [0, 0, 0], 10);
  guard.ball(ink, [0, -length + 0.004, 0], [0.07, 0.064, 0.069]);
  if (stage > 0) {
    lance(guard, steel, [0, 0, -0.074], [0, -length + 0.032, -0.084], 0.081, 0.062);
    lance(guard, shell, [0, 0.008, 0.085], [0, 0.097, 0.094], 0.066, 0.044);
    if (stage >= 2) {
      const y = -length * 0.45;
      plate(
        guard,
        blue,
        [
          [0, y + 0.079, 0.095],
          [0.023, y, 0.082],
          [0, y - 0.073, 0.083],
          [-0.023, y, 0.082],
        ],
        [0, y, 0.104],
        [0, y, 0.069],
      );
    }
  }
  claws.loft(
    ink,
    [
      [0, -0.011, -0.067, 0.054, 0.054],
      [0, 0.003, 0, 0.085, 0.071],
      [0, -0.003, 0.087, 0.099, 0.065],
      [0, -0.01, 0.136, 0.084, 0.051],
    ],
    10,
  );
  for (const k of [-1, 0, 1]) {
    const tip = 0.184 + stage * 0.018 - 0.026 * Math.abs(k);
    lance(claws, blue, [k * 0.06, -0.013, 0.114], [k * 0.084, -0.067, tip], 0.041, 0.043);
    lance(claws, ice, [k * 0.06, 0.008, 0.124], [k * 0.084, -0.063, tip], 0.029, 0.03);
  }
  const thigh = upper.attach(body, [i * 0.156, 0, z]);
  const shin = guard.attach(thigh, [0, -length, 0]);
  const foot = claws.attach(shin, [0, -length, 0]);
  foot.name = (front ? "Front" : "Rear") + (i > 0 ? "Left" : "Right") + "Paw";
  return { i, front, z, length, thigh, shin, foot };
}

export function mechaRig(stage: number, accessory: number, mounted: boolean, size: number) {
  const root = new Group(),
    pivot = new Group();
  root.name = "MechaDragon";
  root.add(pivot);
  root.scale.setScalar(size);
  const height = hipHeights[stage]!;
  const body = chassis(stage, mounted).attach(pivot, [0, height, 0]);
  const { neck, head, tilt } = mechaNeck(body, stage, accessory, mounted);
  const wings = sides.map((i) => mechaWing(body, i, stage));
  const tail = mechaTail(body, stage);
  const legs = sides.flatMap((i) => [
    limb(body, stage, i, true, height),
    limb(body, stage, i, false, height),
  ]);
  const showHeart = petHeart(root, height + 0.953 + 0.103 * stage, 0.694);
  let air = 0,
    pace = 0,
    phase = 0,
    flap = 0,
    rest = 0;
  function animate(t: number, dt: number, { speed, sit, happy, roll }: CatPose, flying = false) {
    const delta = Math.min(0.08, dt);
    pace = damp(pace, Math.abs(speed) / root.scale.x, 13, delta);
    air = damp(air, flying || (!mounted && pace > 4.15) ? 1 : 0, 5, delta);
    const move = smoothstep(pace, 0, 0.51) * (1 - air);
    rest = damp(rest, sit * (1 - air) * (1 - move), 6, delta);
    const stride = height * lerp(0.29, 0.426, smoothstep(pace, 0.8, 4));
    phase = (phase + delta * Math.min(21, (pace * PI) / (2 * stride))) % (PI * 2);
    flap = (flap + delta * (5.32 + 0.76 * smoothstep(pace, 1, 6))) % (PI * 4);
    const breath = sin(2.26 * t),
      beat = sin(flap - 0.69);
    const happyLift = happy < 0.72 ? 0.142 * Math.abs(sin(happy * 8.73)) : 0;
    const spin = 2 * PI * smoothstep(roll, 0, 1),
      tuck = sin(0.5 * spin) ** 2;
    pivot.rotation.z = spin;
    pivot.position.y = height * (1 - cos(spin)) + 0.37 * tuck;
    const ground = height * (1 - 0.167 * rest) + 0.007 * breath + 0.019 * move * sin(phase) ** 2;
    // Lift the spine on the downstroke so the tips clear the ground during low flight.
    body.position.y = ground + air * (0.522 - 0.095 * beat) + happyLift;
    body.rotation.x =
      0.018 * move * sin(2 * phase) - 0.082 * rest - air * (0.07 + 0.066 * cos(flap));
    neck.rotation.x =
      tilt + 0.033 * breath + 0.066 * move + 0.081 * air * cos(flap - 0.3) + 0.064 * rest;
    neck.rotation.y = (0.109 * rest + 0.031) * sin(1.633 * t);
    head.rotation.x =
      -neck.rotation.x + 0.044 * sin(t * 2.74 - 0.32) + 0.052 * move * cos(2 * phase) + 0.076 * air;
    head.rotation.z = 0.056 * sin(t * 1.37) * rest;
    head.rotation.y = (0.093 + 0.127 * rest) * sin(t * 1.42 - 0.41);
    for (const wing of wings) wing.animate(air, flap, breath, move * sin(phase), tuck);
    tail.animate(t, flap, air, rest, move);
    for (const { i, front, z, length, thigh, shin, foot } of legs) {
      // Two-link inverse kinematics. During stance the paw moves back at the
      // travelling speed. Opposite diagonal paws recover together.
      const diagonal = front ? i : -i;
      const step = (phase + (diagonal > 0 ? 0 : PI)) % (2 * PI);
      const lift = move * Math.max(0, sin(step)) ** 2;
      const swing = step / PI;
      const offset = step < PI ? -1 + 2 * smoothstep(swing, 0, 1) : 3 - 2 * swing;
      const forward =
        stride * move * offset + rest * (front ? 0.118 : 0.179) + (front ? 0.025 : -0.021);
      const down = ground - z * sin(body.rotation.x) - 0.071 - 0.184 * lift;
      const knee =
        (front ? 1 : -1) * Math.acos(clamp(Math.hypot(forward, down) / (length * 2), 0, 1));
      const drift = 0.116 * sin(flap - 0.68 + (i > 0 ? 0.31 : 0));
      thigh.rotation.x = lerp(
        -Math.atan2(forward, down) + knee - body.rotation.x,
        (front ? 0.038 : 0.109) + drift,
        air,
      );
      shin.rotation.x = lerp(-2 * knee, front ? -1.189 : 0.991 + drift, air);
      foot.rotation.x = lerp(
        -body.rotation.x - thigh.rotation.x - shin.rotation.x + 0.36 * lift,
        front ? 1.337 : 1.07,
        air,
      );
    }
    showHeart(t, happy);
  }
  animate(0, 0, { speed: 0, sit: 0, happy: Infinity, roll: 0 });
  return {
    root,
    body,
    animate,
    saddleHeight: 0.315,
    dispose() {
      for (const wing of wings) wing.dispose();
      tail.dispose();
      disposeParts(root);
    },
  };
}
