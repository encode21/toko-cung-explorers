import { Group, MathUtils } from "three";
import type { CatPose } from "./cat-rig";
import { FlightStroke } from "./flight-stroke";
import { GroundGait, softKnee } from "./gait";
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
  type V,
} from "./mecha-armor";
import { mechaTail, mechaWing } from "./mecha-flight";
import { Pieces, disposeParts, petHeart } from "./pieces";

const { sin, cos, PI } = Math;
const { damp, smoothstep, lerp } = MathUtils;
const hipHeights = [0.506, 0.624, 0.726, 0.826];

function chassis(stage: number, mounted: boolean) {
  const b = new Pieces();
  const waist = [0.244, 0.215, 0.201, 0.192][stage]!;
  b.loft(
    hull,
    [
      [0, 0, -0.642, 0.058, 0.072],
      [0, -0.004, -0.501, 0.223, 0.23],
      [0, 0.004, -0.35, 0.269, 0.246],
      [0, -0.007, -0.099, waist, 0.223],
      [0, -0.036, 0.096, waist + 0.004, 0.242],
      [0, -0.006, 0.327, 0.281, 0.307],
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
      [0, 0.154, 0, 0.055, 0.062],
      [0, 0.111, 0, 0.118, front ? 0.122 : 0.144],
      [0, 0.049, 0, 0.137, front ? 0.154 : 0.195],
      [0, -length * 0.32, front ? 0.013 : 0.042, 0.131, front ? 0.137 : 0.167],
      [0, -0.8 * length, 0.019, 0.084, 0.096],
      [0, -length, 0, 0.078, 0.081],
      [0, -length - 0.038, 0, 0.048, 0.041],
    ],
    10,
  );
  // The thigh plate rotates with the leg. The projecting rim covers the
  // moving socket without bridging it to the fixed chest armour.
  const rim = (x: number, y: number, z: number): V => [x * i, length * y, z];
  plate(
    upper,
    steel,
    [
      rim(0.101, 0.14, 0.114),
      rim(0.099, 0.21, -0.087),
      rim(0.12, -0.22, -0.123),
      rim(0.108, -0.59, -0.029),
      rim(0.115, -0.27, 0.111),
    ],
    rim(0.161, -0.18, 0),
    rim(0.049, -0.17, 0),
    ink,
  );
  lance(upper, edge, rim(0.143, -0.15, 0.041), rim(0.125, -0.53, -0.024), 0.012, 0.047);
  // Enclose the hinge behind the cuff at maximum tuck. Every layer is
  // baked into the shin mesh and remains concentric through the stride.
  guard.ball(ink, [0, 0, 0], [0.104, 0.093, 0.094]);
  for (const [offset, radius, paint] of [
    [0.096, 0.073, steel],
    [0.11, 0.051, edge],
    [0.123, 0.035, blue],
    [0.135, 0.023, ice],
  ] as const)
    guard.tube(paint, [i * offset, 0, 0], radius, radius, 0.019, [0, 0, PI / 2], 10);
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
  thigh.rotation.order = "ZXY";
  const shin = guard.attach(thigh, [0, -length, 0]);
  const foot = claws.attach(shin, [0, -length, 0]);
  foot.name = (front ? "Front" : "Rear") + (i > 0 ? "Left" : "Right") + "Paw";
  // Stretch the two meshes equally along their bones, preserving the foot's shape.
  const upperSkin = thigh.children[0]!,
    lowerSkin = shin.children[0]!;
  function fit(span: number) {
    upperSkin.scale.y = lowerSkin.scale.y = span / length;
    shin.position.y = foot.position.y = -span;
  }
  return { i, front, z, length, thigh, shin, foot, fit };
}

export function mechaRig(stage: number, wearsCollar: boolean, mounted: boolean, size: number) {
  const root = new Group(),
    pivot = new Group();
  root.name = "MechaDragon";
  root.add(pivot);
  root.scale.setScalar(size);
  const height = hipHeights[stage]!;
  const body = chassis(stage, mounted).attach(pivot, [0, height, 0]);
  const { neck, head, tilt } = mechaNeck(body, stage, wearsCollar, mounted);
  const wings = sides.map((i) => mechaWing(body, i, stage));
  const tail = mechaTail(body, stage);
  const legs = sides.flatMap((i) => [
    limb(body, stage, i, true, height),
    limb(body, stage, i, false, height),
  ]);
  const showHeart = petHeart(root, height + 0.953 + 0.103 * stage, 0.694);
  const gait = new GroundGait(height);
  const stroke = new FlightStroke();
  let air = 0,
    rest = 0;
  function animate(
    t: number,
    dt: number,
    { speed, sit, happy, roll, flight }: CatPose,
    flying = false,
  ) {
    const delta = Math.min(0.08, dt);
    gait.advance(speed / root.scale.x, delta);
    const { pace, wave: phase, run } = gait;
    // The chase takeoff threshold is independent of the adult's longer stride.
    const chasing = !mounted && pace * root.scale.x > 4.15 * size;
    air = damp(air, flying || chasing ? 1 : 0, 5, delta);
    const move = gait.moving * (1 - air);
    rest = damp(rest, sit * (1 - air) * (1 - move), 6, delta);
    const flap = stroke.advance(
      delta,
      5.32 + 0.76 * smoothstep(pace, 1, 6),
      air,
      mounted && flying,
      flight,
    );
    const breath = sin(2.26 * t),
      beat = stroke.power * sin(flap - 0.69);
    const happyLift = happy < 0.72 ? 0.142 * Math.abs(sin(happy * 8.73)) : 0;
    const spin = 2 * PI * smoothstep(roll, 0, 1),
      tuck = sin(0.5 * spin) ** 2;
    pivot.rotation.z = spin;
    pivot.position.y = height * (1 - cos(spin)) + 0.37 * tuck;
    const ground = height * (1 - 0.167 * rest) + 0.007 * breath + 0.41 * gait.bounce * (1 - air);
    // Lift the spine on the downstroke so the tips clear the ground during low flight.
    body.position.y = ground + air * (0.522 - 0.095 * beat) + happyLift;
    body.rotation.x =
      0.43 * gait.pitch * (1 - air) -
      0.082 * rest -
      air * (0.07 + 0.066 * stroke.power * cos(flap));
    neck.rotation.x =
      tilt +
      0.033 * breath +
      0.066 * move +
      0.081 * air * stroke.power * cos(flap - 0.3) +
      0.064 * rest;
    neck.rotation.y = (0.109 * rest + 0.031) * sin(1.633 * t);
    head.rotation.x =
      -neck.rotation.x + 0.044 * sin(t * 2.74 - 0.32) + 0.052 * move * cos(2 * phase) + 0.076 * air;
    head.rotation.z = 0.056 * sin(t * 1.37) * rest;
    head.rotation.y = (0.093 + 0.127 * rest) * sin(t * 1.42 - 0.41);
    for (const wing of wings) wing.animate(air, stroke, breath, move * sin(phase), tuck);
    tail.animate(t, stroke, air, rest, move);
    const pitch = body.rotation.x;
    // Let the chest rise before folding the legs during takeoff.
    const foldAir = smoothstep(air, 0.23, 0.95);
    for (const { i, front, z, length, thigh, shin, foot, fit } of legs) {
      const paw = gait.paw(front, i);
      const stride = paw.stride * (1 - air);
      const lift = paw.lift * (1 - air);
      const curl = paw.roll * (1 - air);
      // Long claws clear the floor by pivoting at the tip of the middle talon.
      const angle = 0.68 * curl;
      const rim = angle > 0 ? 0.184 + stage * 0.018 : -0.067;
      // Start clearing the long talons as soon as the foot rolls off at a gallop.
      const clearance = height * lift * lerp(0.14, 0.25 - 0.04 * lift, run);
      const drop = ground - clearance - 0.067 * cos(angle) - rim * sin(angle);
      const target =
        z +
        stride +
        rest * (front ? 0.118 : 0.179) +
        (front ? 0.025 : -0.021) +
        0.067 * sin(angle) +
        rim * (1 - cos(angle));
      thigh.position.z = z + 0.115 * stride;
      const forward = target * cos(pitch) + drop * sin(pitch) - thigh.position.z;
      const vertical = drop * cos(pitch) - target * sin(pitch);
      // Narrow tracks in front and a wider hind stance keep the feet apart
      // when a hind foot overtakes its forefoot.
      const lateral = i * move * (front ? -0.046 : 0.166);
      const spread = Math.atan2(lateral, vertical);
      thigh.rotation.z = spread;
      foot.rotation.z = -spread;
      const down = Math.hypot(vertical, lateral);
      const distance = Math.hypot(forward, down);
      const bend = softKnee(distance, length);
      const fold = 0.22 + lift * 0.56;
      const knee = (front ? 1 : -1) * lerp(bend, fold, 0.72 * move);
      fit(lerp(distance / (2 * cos(knee)), length, foldAir));
      const hip = -Math.atan2(forward, down) + knee;
      const drift = 0.116 * stroke.power * sin(flap - 0.68 + (i > 0 ? 0.31 : 0));
      const foldLeg = stroke.legTuck;
      // Draw the plated forearms beneath the shoulders and trail the rear claws.
      const shoulder = front ? 0.038 + 1.13 * foldLeg : 0.109 - 0.35 * foldLeg;
      const elbow = front ? -1.189 - 0.93 * foldLeg : 0.991 + 0.97 * foldLeg + drift;
      thigh.rotation.x = lerp(hip, shoulder + drift, foldAir);
      shin.rotation.x = lerp(-2 * knee, elbow, foldAir);
      foot.rotation.x = lerp(
        angle - pitch - hip + 2 * knee,
        front ? 1.337 + 0.66 * foldLeg : 1.07,
        foldAir,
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
