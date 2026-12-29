import { type Bone, Group, MathUtils, MeshBasicMaterial } from "three";
import type { CatPose } from "./cat-rig";
import { articulate, Pieces, disposeParts, petHeart } from "./pieces";

const hide = "#465977",
  back = "#283858",
  belly = "#96afc3",
  charcoal = "#121928",
  claw = "#202438",
  amber = "#ffc63c";
const sides = [-1, 1];
const tau = Math.PI * 2;
const starLight = new MeshBasicMaterial({
  vertexColors: true,
  toneMapped: false,
});

// A round, short-faced hatchling grows lanky before the adult shoulders fill out.
// The gait scales with the leg bones so smaller feet keep contact during stance.
const growth = [
  {
    snout: 0.34,
    head: 1.25,
    neck: 0.59,
    legs: 0.64,
    torso: 1.16,
    tail: 0.47,
    quill: 0,
  },
  {
    snout: 0.6,
    head: 1.14,
    neck: 0.78,
    legs: 0.81,
    torso: 1.04,
    tail: 0.68,
    quill: 0.38,
  },
  {
    snout: 0.86,
    head: 1.04,
    neck: 0.98,
    legs: 1,
    torso: 0.92,
    tail: 0.88,
    quill: 0.69,
  },
  { snout: 1, head: 1, neck: 1, legs: 1, torso: 1.06, tail: 1, quill: 1 },
];
const blue = "#538fb3";

// One continuous profile from the tail tip to the skull. Neck and tail
// motion blend into the trunk above the breast and behind the hips.
function torso(body: Group, mounted: boolean, stage: number) {
  const hideMesh = new Pieces();
  const { torso: chest, neck, tail } = growth[stage]!;
  const base = mounted ? 0.3 : 0.254;
  const rump = -0.219;
  hideMesh.loft(
    hide,
    [
      [0, 0.275, rump - 1.092 * tail, 0, 0],
      [0, 0.252, rump - 0.946 * tail, 0.029, 0.03],
      [0, 0.162, rump - 0.743 * tail, 0.056, 0.053],
      [0, 0.096, rump - 0.486 * tail, 0.087, 0.081],
      [0, 0.067, rump - 0.227 * tail, 0.12, 0.113],
      [0, 0.028, rump, 0.158, 0.16],
      [0, 0.006, -0.1, 0.207 * chest, 0.198 * chest],
      [0, -0.005, 0.029, 0.214 * chest, 0.222 * chest],
      [0, 0.014, 0.142, 0.198 * chest, 0.203 * chest],
      [0, 0.063 * neck, base - 0.008, 0.17, 0.186],
      [0, 0.136 * neck, base + 0.075, 0.146, 0.157],
      [0, 0.233 * neck, base + 0.137, 0.126, 0.139],
      [0, 0.355 * neck, base + 0.177, 0.115, 0.128],
      [0, 0.05 + 0.444 * neck, base + 0.199, 0.128, 0.136],
      [0, 0.05 + 0.528 * neck, base + 0.261, 0.086, 0.096],
      [0, 0.05 + 0.574 * neck, base + 0.292, 0, 0],
    ],
    18,
    (x, y, z) => {
      const tailZ = (z - rump) / tail;
      if (tailZ < -0.17 && stage > 0) {
        const stripe = Math.sin(31 * tailZ + 6 * (y - 0.022));
        if (stripe > 0.35) return [blue, 0.29 * stage * stripe];
      }
      const lower = Math.min(y + 0.11, 0.215 + base - z);
      if (lower < 0) return [belly, MathUtils.smoothstep(-lower, 0, 0.092)];
      if (tailZ < 0)
        return [back, MathUtils.smoothstep(y, 0.05 - tailZ * 0.157, 0.16 - tailZ * 0.161)];
      const ridge =
        0.135 - (0.026 + 0.037 * stage) * Math.cos(31 * z - y * 6) - 0.048 * Math.abs(x);
      return [
        back,
        MathUtils.smoothstep(y, ridge - 0.028, ridge + 0.023) *
          (1 - MathUtils.smoothstep(z, base + 0.064, base + 0.138)),
      ];
    },
  );
  const { skin, bones } = articulate(
    hideMesh,
    [
      [0, 0.022, rump],
      [0, 0, 0],
      [0, 0.05, base],
    ],
    (_x, y, z) =>
      MathUtils.smoothstep(z, rump - 0.08, -0.093) +
      MathUtils.smoothstep(y + z * 0.76, base * 0.76 + 0.021, base * 0.76 + 0.275),
    1.75,
  );
  skin.name = "RaptorSpine";
  bones[0]!.name = "Tail";
  body.add(skin);
  // Two phase-offset waves travel through the free tail, tapering out at the pelvis.
  const geo = skin.geometry,
    verts = geo.getAttribute("position"),
    normals = geo.getAttribute("normal");
  geo.morphTargetsRelative = true;
  geo.morphAttributes.normal = [];
  geo.morphAttributes.position = [0, Math.PI / 2].map((phase) => {
    const offset = verts.clone(),
      tilt = normals.clone();
    for (let j = 0; j < verts.count; j++) {
      const d = Math.max(0, (rump - verts.getZ(j)) / tail);
      const a = phase - 2.88 * d,
        b = phase - 3.63 * d;
      const sway = 0.282 * d * Math.sin(a),
        rise = 0.087 * d * Math.cos(b);
      offset.setXYZ(j, tail * d * sway, tail * d * rise, 0);
      // The wave displaces x and y as a function of z. Its slope changes
      // the normal's z component, so highlights follow the swinging tail.
      const dx = 2 * sway - 0.282 * 2.88 * d * d * Math.cos(a);
      const dy = 2 * rise + 0.087 * 3.63 * d * d * Math.sin(b);
      tilt.setXYZ(j, 0, 0, normals.getX(j) * dx + normals.getY(j) * dy);
    }
    geo.morphAttributes.normal!.push(tilt);
    return offset;
  });
  skin.updateMorphTargets();
  if (mounted) {
    const b = new Pieces();
    b.ball("#265162", [0, 0.16, -0.066], [0.24, 0.081, 0.255]);
    b.ball("#a75b36", [0, 0.205, -0.063], [0.218, 0.057, 0.226]);
    b.ball("#743b32", [0, 0.247, -0.23], [0.19, 0.063, 0.07]);
    for (const i of sides) b.ball(amber, [i * 0.235, 0.161, -0.067], [0.012, 0.027, 0.027]);
    body.add(b.mesh());
  }
  return { skin, tail: bones[0]!, neckJoint: bones[2]! };
}

function neckRig(joint: Bone, accessory: number, stage: number) {
  const b = new Pieces();
  if (stage === 3) {
    for (let j = 0; j < 3; j++) {
      const y = 0.43 - 0.086 * j;
      b.plume(
        j === 0 ? blue : back,
        [0, y, 0.133],
        [0, y + 0.043, -0.056],
        [0, y + 0.006, -0.156 + 0.043 * j],
        0.043,
        0.59,
        [1, 0, 0],
      );
    }
  }
  if (accessory > 1) {
    b.ring(
      accessory === 3 ? "#df4149" : "#18b5a4",
      [0, 0.245, 0.169],
      0.135,
      accessory === 3 ? 0.034 : 0.017,
      [1.77, 0, 0],
    );
    b.ball(amber, [0, 0.172, 0.32], [0.04, 0.043, 0.031]);
    if (accessory === 3)
      b.plume(
        "#d6303b",
        [0.12, 0.248, 0.108],
        [0.196, 0.204, 0.049],
        [0.215, 0.111, -0.059],
        0.057,
      );
  }
  const neck = new Group();
  joint.add(neck);
  if (stage === 3 || accessory > 1) neck.add(b.mesh());
  neck.scale.y = growth[stage]!.neck;
  neck.name = "Neck";
  return neck;
}

function face(neck: Group, stage: number) {
  const { snout, head: headSize, quill } = growth[stage]!;
  // Keep the skull and eye sockets round as the two jaws elongate together.
  const nose = (z: number) => 0.21 + (z - 0.21) * snout;
  const young = 1 - stage / 3;
  const skull = new Pieces(),
    eyes = new Pieces(),
    chin = new Pieces();
  skull.loft(
    hide,
    [
      [0, 0.043, -0.157, 0.03, 0.028],
      [0, 0.069, -0.081, 0.149, 0.151],
      [0, 0.065 + young * 0.012, 0.064, 0.212, 0.198 + young * 0.026],
      [0, 0.036, 0.211, 0.186, 0.166],
      [0, 0.007, nose(0.329), 0.159, 0.113],
      [0, -0.008, nose(0.469), 0.146, 0.104],
      [0, -0.042, nose(0.584), 0.123, 0.081],
      [0, -0.06, nose(0.64), 0.073, 0.052],
      [0, -0.068, nose(0.655), 0, 0],
    ],
    16,
    (_, y, z) =>
      y < -0.071
        ? [charcoal, MathUtils.smoothstep(-y, 0.071, 0.103)]
        : [back, 0.46 * MathUtils.smoothstep(y + 0.21 * z, 0.147, 0.269)],
  );
  // Lower jaw pivots at the cheek. The dark edge of the mouth stays with the upper snout.
  chin.loft(
    belly,
    [
      [0, 0.025, -0.108, 0.072, 0.039],
      [0, 0.001, 0.013, 0.173, 0.092],
      [0, -0.011, 0.163, 0.171, 0.075],
      [0, -0.031, 0.326, 0.128, 0.048],
      [0, -0.043, 0.485, 0.113, 0.041],
      [0, -0.041, 0.536, 0.083, 0.03],
      [0, -0.04, 0.561, 0.02, 0.014],
    ],
    14,
  );
  chin.ball("#8a424d", [0, -0.013, 0.317], [0.091, 0.021, 0.169]);
  // The short down tuft splits into swept layers of blue-black flight feathers.
  for (let j = 0; j <= stage; j++) {
    const reach = 0.1 + quill * 0.24;
    skull.plume(
      j === 0 ? blue : back,
      [0, 0.198 - 0.037 * j, 0.084],
      [0, 0.333 - 0.057 * j, -0.012 - reach * 0.48],
      [0, 0.261 - 0.077 * j + young * 0.095, -reach + 0.026 * j],
      0.047 + 0.022 * quill,
      0.6,
      [1, 0, 0],
    );
  }
  for (const i of sides) {
    skull.ball(
      charcoal,
      [i * (0.107 - 0.015 * young), -0.022, nose(0.592) + 0.036 * young],
      [0.014, 0.013, 0.038 * (1 - young * 0.44)],
      [0.42, -i * 0.48, 0],
    );
    // A dark swept mask behind each amber eye, with a small raised brow.
    skull.plume(
      back,
      [i * 0.101, 0.16, -0.054],
      [i * 0.245, 0.138, 0.123],
      [i * 0.135, 0.068, nose(0.316)],
      0.076,
      0.38,
    );
    if (stage > 0) {
      skull.plume(
        back,
        [i * 0.166, 0.131 + 0.052 * young, 0.245],
        [i * 0.25, 0.198, 0.115],
        [i * 0.131, 0.21, -0.088 - quill * 0.116],
        0.049 * quill,
        0.87,
      );
    }
    const tilt: [number, number, number] = [0.07 + 0.32 * quill, -i * 0.345, 0];
    eyes.ball(charcoal, [i * 0.197, 0, 0.142], [0.032, 0.063, 0.102], tilt);
    eyes.ball(amber, [i * 0.216, 0.003, 0.159], [0.024, 0.049, 0.062], tilt);
    eyes.ball("#151725", [i * 0.237, 0.004, 0.171], [0.009, 0.048, 0.019 + young * 0.022], tilt);
    eyes.ball("#fffde2", [i * 0.243, 0.025, 0.185], [0.009, 0.011, 0.011 + young * 0.01]);
    skull.plume(
      charcoal,
      [i * 0.145, -0.047, 0.114],
      [i * 0.176, -0.081, nose(0.246)],
      [i * 0.124, -0.105, nose(0.478)],
      0.012,
      0.6,
    );
    for (let j = 0; j < stage; j++) {
      const z = nose(0.365 + j * 0.077);
      const x = i * (0.137 - j * 0.009);
      skull.plume(
        "#fff0ce",
        [x, -0.091, z],
        [x, -0.134, z + 0.01],
        [x * 0.94, -0.115 - quill * (j === 0 ? 0.084 : 0.049), z - 0.021],
        0.018,
        0.76,
        [0, 0, 1],
      );
    }
  }
  const head = skull.attach(neck, [0, 0.46, 0.21]);
  head.name = "Head";
  head.scale.set(headSize, headSize / neck.scale.y, headSize);
  const gaze = eyes.attach(head, [0, 0.111, 0]),
    jaw = chin.attach(head, [0, -0.096 + 0.014 * young, 0.068]);
  jaw.scale.z = (nose(0.629) - jaw.position.z) / 0.561;
  jaw.name = "Jaw";
  return { head, gaze, jaw };
}

function forelimb(body: Group, side: number, stage: number) {
  const b = new Pieces(),
    hand = new Pieces();
  b.loft(
    hide,
    [
      [-side * 0.036, 0.057, -0.041, 0, 0],
      [-side * 0.008, 0, -0.008, 0.071, 0.076],
      [0, -0.07, 0.032, 0.059, 0.056],
      [side * 0.023, -0.127, 0.142, 0.041, 0.041],
      [side * 0.033, -0.158, 0.247, 0.042, 0.036],
      [side * 0.033, -0.26, 0.277, 0.049, 0.054],
      [side * 0.033, -0.304, 0.274, 0.035, 0.033],
      [side * 0.033, -0.325, 0.275, 0, 0],
    ],
    9,
  );
  for (const j of [-1, 0, 1]) {
    hand.plume(
      claw,
      [j * 0.025, 0.01, 0],
      [j * 0.055, -0.084, 0.028],
      [j * 0.053, -0.118 + Math.abs(j) * 0.024, -0.056],
      0.024,
      0.77,
      [0, 0, 1],
    );
  }
  for (let j = 0; j < stage; j++) {
    const z = 0.053 + j * 0.076;
    b.plume(
      j === 0 ? blue : back,
      [side * 0.033, -0.113, z],
      [side * 0.117, -0.087, z - 0.084],
      [side * 0.121, -0.179, z - 0.16 - 0.09 * growth[stage]!.quill],
      0.039,
      0.43,
    );
  }
  const arm = b.attach(body, [side * 0.117, -0.012, 0.293]);
  arm.scale.setScalar(0.59 + stage * 0.14);
  const wrist = hand.attach(arm, [side * 0.033, -0.284, 0.277]);
  return { arm, wrist, side };
}

function hindlimb(pivot: Group, side: number, ratio: number) {
  const femur = 0.382 * ratio,
    tibia = 0.333 * ratio,
    heel = 0.256 * ratio;
  // Keep the skin continuous at both the knee and the hock, including
  // the tightly folded stride when the trailing foot leaves the ground.
  const leg = new Pieces(),
    toes = new Pieces();
  const joint = femur + tibia;
  const girth = 0.44 + 0.56 * ratio;
  leg.loft(
    hide,
    [
      [0, 0.138 * ratio, 0, 0, 0],
      [0, 0.082 * ratio, 0, 0.095 * girth, 0.127 * girth],
      [0, -0.051 * ratio, 0, 0.132 * girth, 0.164 * girth],
      [0, -0.18 * ratio, 0.011, 0.117 * girth, 0.141 * girth],
      [0, -0.306 * ratio, 0.005, 0.084 * girth, 0.093 * girth],
      [0, -femur, 0, 0.081 * girth, 0.092 * girth],
      [0, -femur - 0.119 * ratio, 0, 0.078 * girth, 0.087 * girth],
      [0, -femur - 0.247 * ratio, 0, 0.046, 0.049],
      [0, -joint, 0, 0.064, 0.068],
      [0, -joint - 0.088 * ratio, 0, 0.044, 0.048],
      [0, -joint - 0.158 * ratio, 0, 0.039, 0.043],
      [0, -joint - heel, 0, 0.061, 0.063],
      [0, -joint - heel - 0.03, 0.006, 0.024, 0.029],
    ],
    14,
  );
  const { skin, bones } = articulate(
    leg,
    [
      [0, 0, 0],
      [0, -femur, 0],
      [0, -joint, 0],
    ],
    (_x, y) =>
      MathUtils.smoothstep(-y, femur - 0.13 * ratio, femur + 0.125 * ratio) +
      MathUtils.smoothstep(-y, joint - 0.086 * ratio, joint + 0.09 * ratio),
    1.5,
  );
  skin.name = side === 1 ? "LegLeft" : "LegRight";
  const upper = bones[0]!,
    lower = bones[1]!,
    ankle = bones[2]!;
  pivot.add(skin);
  toes.ball(hide, [0, 0.057, 0.036], [0.091, 0.055, 0.109]);
  for (const j of [-1, 0, 1]) {
    const lifted = j === -side;
    const z = 0.124 - 0.029 * Math.abs(j);
    const y = lifted ? 0.117 : 0.056;
    toes.ball(
      hide,
      [j * 0.064, lifted ? 0.081 : 0.05, z - 0.031],
      [0.047, 0.045, 0.083],
      [lifted ? -0.54 : 0, j * 0.26, 0],
    );
    toes.loft(
      claw,
      [
        [j * 0.064, y - 0.014, z - 0.019, 0.025, 0.025],
        [j * 0.078, y + 0.009, z + 0.026, 0.038, 0.039],
        [j * 0.094, y + 0.006, z + 0.079, 0.028, 0.026],
        [j * 0.101, lifted ? 0.043 : 0.006, z + 0.123, 0.001, 0.001],
      ],
      8,
    );
  }
  const foot = toes.attach(pivot, [0, 0, 0]);
  foot.name = side === 1 ? "FootLeft" : "FootRight";
  const x = side * 0.151;
  function stride(
    body: Group,
    cycle: number,
    duty: number,
    span: number,
    moving: number,
    rush: number,
  ) {
    const u = (cycle + (side === 1 ? 0.5 : 0)) % 1;
    // Match the ground velocity at both ends of the airborne return.
    const swing = Math.max(0, (u - duty) / (1 - duty));
    const flight = Math.sin(swing * Math.PI) ** 2;
    const step =
      u < duty
        ? 0.5 - u / duty
        : MathUtils.smoothstep(swing, 0, 1) -
          0.5 +
          ((1 - duty) / duty) * swing * (1 - swing) * (2 * swing - 1);
    const lift = moving * flight;
    const z = -0.062 + span * step + side * 0.051 * (1 - moving);
    const y = lift * (0.115 + 0.043 * rush);
    foot.position.set(x, y, z);
    foot.rotation.x = lift * 0.315 * Math.sin(tau * swing);
    // Work up from each planted foot to its heel, then solve the knee in the sagittal plane.
    const incline = 0.34 + step * span * 0.76 + lift * 0.34;
    ankle.rotation.x = -incline;
    const az = z - heel * Math.sin(incline),
      ay = y + 0.065 + heel * Math.cos(incline);
    ankle.position.set(x, ay, az);
    const hy = body.position.y,
      hz = -0.046;
    const d = Math.hypot(az - hz, hy - ay);
    const knee =
      Math.atan2(az - hz, hy - ay) +
      Math.acos(MathUtils.clamp((femur * femur + d * d - tibia * tibia) / (2 * femur * d), -1, 1));
    const ky = hy - femur * Math.cos(knee),
      kz = hz + femur * Math.sin(knee);
    upper.position.set(x, hy, hz);
    upper.rotation.x = -knee;
    lower.position.set(x, ky, kz);
    lower.rotation.x = -Math.atan2(az - kz, ky - ay);
    lower.scale.y = Math.hypot(az - kz, ky - ay) / tibia;
  }
  return { stride, skin };
}

function shimmer(body: Group, index: number) {
  const b = new Pieces();
  const color = ["#ff91da", "#fff596", "#7bfbff"][index]!;
  for (const i of sides) {
    b.tube(color, [0, i * 0.03, 0], i < 0 ? 0.021 : 0, i > 0 ? 0.021 : 0, 0.06, [0, 0, 0], 4);
    b.tube(
      color,
      [0, 0, i * 0.029],
      i < 0 ? 0.019 : 0,
      i > 0 ? 0.019 : 0,
      0.058,
      [Math.PI / 2, 0, 0],
      4,
    );
    b.tube(
      color,
      [i * 0.029, 0, 0],
      i < 0 ? 0.019 : 0,
      i > 0 ? 0.019 : 0,
      0.058,
      [0, 0, -Math.PI / 2],
      4,
    );
  }
  const star = b.mesh(starLight);
  body.add(star);
  return star;
}

export function raptorRig(stage: number, accessory: number, mounted: boolean, size: number) {
  const root = new Group(),
    pivot = new Group();
  root.scale.setScalar(size);
  root.add(pivot);
  const shape = growth[stage]!;
  const hip = 0.065 + 0.693 * shape.legs;
  const body = new Group();
  body.position.y = hip;
  pivot.add(body);
  const { skin, tail, neckJoint } = torso(body, mounted, stage);
  const neck = neckRig(neckJoint, accessory, stage);
  const { head, gaze, jaw } = face(neck, stage);
  const legs = sides.map((i) => hindlimb(pivot, i, shape.legs)),
    arms = sides.map((i) => forelimb(body, i, stage));
  const stars = [0, 1, 2].map((i) => shimmer(body, i));
  const showHeart = petHeart(root, hip + 0.46 * shape.neck + 0.55, 0.58);
  let cycle = 0,
    pace = 0;
  return {
    root,
    body,
    saddleHeight: 0.267,
    dispose: () => {
      skin.skeleton.dispose();
      for (const leg of legs) leg.skin.skeleton.dispose();
      disposeParts(root);
    },
    animate(t: number, dt: number, { speed, sit, roll, happy }: CatPose) {
      showHeart(t, happy);
      const delta = Math.min(dt, 0.08);
      pace = MathUtils.damp(pace, Math.min(9, Math.abs(speed) / root.scale.x), 13, delta);
      const moving = Math.min(1, pace / 1.15),
        rush = MathUtils.smoothstep(pace, 1.1, 5.8);
      const rest = sit * (1 - moving);
      const stance = 0.593 - 0.235 * rush;
      const stride = (0.707 + 0.12 * rush) * shape.legs;
      cycle = (cycle + (delta * pace * stance) / (stride * Math.max(0.08, moving))) % 1;
      const phase = cycle * tau,
        step = Math.sin(phase),
        bounce = Math.cos(phase * 2 - stance * tau);
      const joy = happy < 1 ? Math.sin(Math.PI * happy) ** 2 : 0;
      const breath = Math.sin(t * 2.29);
      const flip = tau * MathUtils.smoothstep(roll, 0, 1);
      pivot.rotation.z = flip;
      pivot.position.y = 0.83 * (1 - Math.cos(flip));
      body.position.y =
        hip +
        0.009 * breath -
        0.067 * rest -
        0.046 * rush +
        0.042 * joy +
        moving * (0.021 - 0.065 * rush) * bounce;
      body.rotation.set(
        0.094 * rush + 0.016 * breath - 0.077 * joy,
        0.051 * moving * step,
        0.028 * moving * step,
      );
      for (const leg of legs) leg.stride(body, cycle, stance, stride * moving, moving, rush);
      for (const { side, arm, wrist } of arms) {
        arm.rotation.x =
          0.056 * breath +
          side * moving * 0.336 * Math.sin(phase - 0.37) +
          0.148 * rush -
          0.368 * joy;
        wrist.rotation.x =
          0.12 * Math.sin(t * 2.29 - 0.48) + side * 0.28 * moving * Math.sin(phase - 1.09);
      }
      const glance = (Math.sin(1.34 * t) + 0.47 * Math.sin(2.13 * t)) * (1 - 0.82 * moving);
      neckJoint.rotation.set(
        0.289 * rush + 0.044 * breath + 0.064 * rest - 0.094 * joy,
        0.11 * glance,
        0,
      );
      head.rotation.set(
        -0.86 * (neckJoint.rotation.x + body.rotation.x) +
          0.032 * moving * bounce +
          0.042 * Math.sin(t * 1.64),
        0.19 * glance,
        0.085 * Math.sin(1.71 * t) * rest + 0.117 * joy,
      );
      gaze.scale.y =
        (1.52 - 0.21 * stage) *
        (1 - 0.972 * MathUtils.smoothstep(0.119 - Math.abs(((t + 0.83) % 3.87) - 1), 0, 0.119));
      jaw.rotation.x = 0.015 * shape.quill + 0.009 * breath + 0.067 * rush + 0.146 * joy;
      const sway = t * 2.18 + 0.42 * moving * step,
        flex = 1 - 0.43 * rush;
      skin.morphTargetInfluences![0] = flex * Math.cos(sway);
      skin.morphTargetInfluences![1] = flex * Math.sin(sway);
      tail.rotation.x = -body.rotation.x + 0.041 * breath;
      for (const [j, star] of stars.entries()) {
        const u = (t * 0.7 + j / 3) % 1;
        const pulse = Math.max(0, Math.sin((Math.PI * u) / 0.59)) ** 2;
        star.visible = pulse > 0.02;
        star.position.set(
          j === 1 ? 0.264 : -0.257,
          0.068 + u * 0.32,
          0.083 - shape.tail * (j * 0.271 + u * 0.238),
        );
        star.scale.setScalar(pulse);
        star.rotation.set(0, t * 1.36 + j, 0.35 * Math.sin(t * 2.19));
      }
    },
  };
}
