import { Group, MathUtils } from "three";
import { lowestPoint } from "./ground-contact";
import type { CatPose } from "./cat-rig";
import { barkPulse, trickHold } from "./tricks";
import { dogCoat } from "./dogCoats";
import { dogHead, type DogCoat } from "./dog-head";
import { Pieces, disposeParts, petHeart } from "./pieces";

const sides = [-1, 1];
const { smoothstep, damp } = MathUtils;

function torso(body: Group, coat: DogCoat, stage: number, spine: number, mounted: boolean) {
  const { kind, base, mark, accent } = coat,
    b = new Pieces();
  const sam = kind === "samoyed",
    dob = kind === "doberman";
  const belly = [1.35, 1.15, 0.948, 1][stage]!;
  const w = (dob ? 0.17 : sam ? 0.232 : 0.194) * [0.95, 0.965, 0.884, 1][stage]!;
  const waist = dob ? 0.121 : 0.176;
  b.loft(
    base,
    [
      [0, 0.046, -0.516, 0, 0],
      [0, 0.035, -0.45, w * 0.801, 0.145],
      [0, 0.032, -0.316, w, 0.184],
      [0, 0.068, -0.134, w * 0.814 * belly, waist * belly],
      [0, 0.026, 0.054, w * 0.975, 0.193],
      [0, -0.007, 0.24, w * 1.113, 0.229],
      [0, 0.025, 0.39, w, 0.216],
      [0, 0.055, 0.479, w * 0.7, 0.146],
      [0, 0.074, 0.511, 0, 0],
    ],
    24,
    (x, y, z) => {
      if (dob && y < -0.033 && z < 0.06) return [mark, (-y - 0.033) / 0.054];
      if (sam) {
        if (z > 0.319 + y * 0.305) return [mark, 1];
        const band = Math.abs(z - 0.19 * Math.round(z / 0.19) + Math.abs(x) * 0.24);
        if (y > 0.009 && band < 0.053) return [accent, (0.053 - band) * 31 * y * 8];
      }
      return undefined;
    },
  );
  if (dob)
    for (const i of sides)
      b.plume(
        mark,
        [i * 0.054, 0.022, 0.505],
        [i * 0.12, -0.017, 0.509],
        [i * 0.097, -0.082, 0.451],
        0.048,
        0.521,
        [1, 0, 0],
      );
  const torso = b.mesh();
  torso.scale.z = spine;
  body.add(torso);
  if (mounted) {
    const seat = new Pieces();
    seat.box("#914138", [0, 0.231, -0.072], [0.463, 0.124, 0.417], 0.054);
    seat.box("#432739", [0, 0.282, -0.072], [0.415, 0.096, 0.394], 0.044);
    for (const i of sides) {
      seat.box("#ebad3f", [i * 0.22, 0.224, -0.072], [0.035, 0.072, 0.41], 0.015);
      seat.ring("#ffd556", [i * 0.226, 0.169, 0.031], 0.047, 0.012, [0, Math.PI / 2, 0]);
    }
    body.add(seat.mesh());
  }
}

function collar(body: Group, coat: DogCoat, stage: number, spine: number, accessory: number) {
  const { base, mark, kind } = coat;
  const sam = kind === "samoyed",
    dob = kind === "doberman";
  const h = (dob ? 0.389 : sam ? 0.33 : 0.364) * [0.733, 0.851, 1.021, 1][stage]!;
  const w = dob ? 0.144 : sam ? 0.251 : 0.167,
    fur = sam ? mark : base;
  const b = new Pieces();
  b.loft(
    fur,
    [
      [0, -0.168, 0.041, 0, 0],
      [0, -0.082, 0.04, w * 0.883, w * 0.836],
      [0, 0.031, 0.024, w * 1.034, w * 1.014],
      [0, h * 0.419, h * 0.217, w, w],
      [0, h * 0.844, h * 0.472, w * 0.842, w * 0.878],
      [0, h, h * 0.56, w * 0.71, w * 0.739],
    ],
    22,
    (x, y, z) =>
      dob && z > y * 0.56 + 0.076 && Math.abs(x) < 0.06 && y > 0.184 ? [mark, 1] : undefined,
  );
  if (sam) {
    for (const i of sides)
      for (let j = 0; j <= stage; j++) {
        const z = 0.116 - j * 0.066;
        b.plume(
          mark,
          [0.139 * i, 0.212, z],
          [0.264 * i, 0.133, z + 0.038],
          [i * 0.231, -0.045, z + 0.03],
          0.056,
          0.825,
          [1, 0, 0],
        );
      }
    for (const i of [-1, 0, 1]) {
      b.plume(
        mark,
        [i * 0.095, 0.176, 0.216],
        [i * 0.137, 0.045, 0.305],
        [i * 0.125, -0.154 + Math.abs(i) * 0.043, 0.151],
        0.092,
        0.641,
        [1, 0, 0],
      );
    }
  }
  if (dob || accessory > 1) {
    const scarf = accessory === 3,
      chain = accessory === 1;
    const color = scarf ? "#ed304c" : chain ? "#211c2a" : "#0baf9e",
      metal = chain ? "#e5e7f2" : "#ffcf47";
    const y = h * 0.513,
      z = y * 0.56,
      r = w + 0.011;
    b.ring(color, [0, y, z], r, scarf ? 0.034 : chain ? 0.011 : 0.021, [Math.PI - 1.07, 0, 0]);
    if (scarf)
      b.plume(
        color,
        [0, y - 0.465 * r, z + 0.805 * r],
        [0, y - 0.11 - 0.434 * r, z + 1.04 * r],
        [0.069, y - 0.22 - 0.42 * r, z + 0.83 * r],
        0.085,
        0.35,
        [1, 0, 0],
      );
    b.ball(metal, [0, y - 0.49 * r, z + 0.89 * r], [0.024, 0.024, 0.021]);
    b.ring(
      metal,
      [0, y - 0.49 * r - 0.048, z + 0.91 * r],
      0.039,
      0.011,
      [0.07, 0, 0],
      chain ? 5.58 : Math.PI * 2,
    );
  }
  const neck = b.attach(body, [0, 0.016, 0.299 * spine]);
  neck.name = "Neck";
  return { neck, ...dogHead(neck, coat, stage, h) };
}

function tailRig(body: Group, coat: DogCoat, stage: number, spine: number) {
  const { base, mark, accent, kind } = coat;
  const dob = kind === "doberman",
    sam = kind === "samoyed",
    b = new Pieces(),
    tip = new Pieces();
  const fur = sam ? accent : base,
    r = dob ? 0.042 : 0.091;
  b.loft(
    fur,
    [
      [0, 0, 0, r, r],
      [0, 0.014, -0.087, r * 0.921, r * 1.015],
      [0, -0.055, -0.205, r * 0.892, r * 0.911],
      [0, -0.082, -0.261, r * 0.849, r * 0.811],
    ],
    14,
    (x, y, z) => (dob && y < z * 0.25 - 0.024 ? [mark, 1] : undefined),
  );
  tip.loft(
    fur,
    [
      [0, 0.017, 0.045, r * 0.74, r * 0.788],
      [0, 0, 0, r * 0.896, r * 0.953],
      [0, -0.044, -0.114, r * (dob ? 0.661 : 1.04), r * (dob ? 0.642 : 1.05)],
      [0, -0.049, -0.218, r * 0.57, r * 0.738],
      [0, -0.014, -0.312, 0, 0],
    ],
    14,
    (x, y, z) =>
      sam && z < -0.151 - Math.abs(x) * 0.78
        ? [mark, 1]
        : dob && y < -0.043
          ? [mark, 0.825]
          : undefined,
  );
  if (sam)
    for (const i of sides)
      tip.plume(
        mark,
        [i * 0.042, -0.082, -0.104],
        [i * 0.058, -0.122, -0.223],
        [i * 0.031, -0.069, -0.321],
        0.044,
      );
  const tail = b.attach(body, [0, 0.111, -0.43 * spine]);
  tail.name = "Tail";
  const end = tip.attach(tail, [0, -0.061, -0.227]);
  const s = [0.44, 0.694, 0.915, 1][stage]!;
  tail.scale.set(Math.sqrt(s), s, s);
  return { tail, end };
}

function leg(
  body: Group,
  coat: DogCoat,
  stage: number,
  height: number,
  spine: number,
  front: boolean,
  side: number,
) {
  const { kind, mark, base, accent } = coat,
    sam = kind === "samoyed",
    poodle = kind === "poodle";
  const length = (height - 0.049) * (front ? 0.509 : 0.517),
    z = (front ? 0.277 : -0.318) * spine;
  const w = (sam ? 0.119 : poodle ? 0.101 : 0.086) * (front ? 1 : 1.22) * (stage === 2 ? 0.938 : 1);
  const x = (sam ? 0.149 : poodle ? 0.131 : 0.116) * side;
  const b = new Pieces(),
    lower = new Pieces(),
    foot = new Pieces();
  const cuff = poodle ? 0.08 : sam ? 0.074 : 0.05;
  const sock = sam && front && side < 0 ? base : mark;
  b.loft(
    base,
    [
      [0, w * 1.38, 0, 0, 0],
      [0, w * 0.809, 0, w * 0.8, w * 0.884],
      [0, 0, 0, w, w * 1.272],
      [0, -length * 0.484, 0, w * 0.91, w * 1.1],
      [0, -length, 0.004, cuff * 1.11, cuff * 1.25],
      [0, -length - 0.06, 0, 0, 0],
    ],
    12,
  );
  const hock = front ? 0 : -0.046,
    calf = front ? 0.014 : hock;
  lower.loft(
    base,
    [
      [0, 0.059, 0, 0, 0],
      [0, 0, 0, cuff * 1.064, cuff * 1.173],
      [0, -length * 0.477, calf, cuff * 0.941, cuff],
      [0, -length * 0.768, hock * 0.619, cuff, cuff * 1.102],
      [0, -length + 0.014, 0, cuff * 0.735, cuff * 0.772],
      [0, -length, 0, cuff * 0.58, cuff * 0.54],
    ],
    14,
    (x, y, z) => {
      const edge = -(y + length * (poodle ? 0.897 : 0.358)) + 0.218 * x - 0.125 * z;
      if (edge > 0) return [sock, edge / 0.03];
      if (sam && y < -0.025 && y > -0.063 && z > -0.02) return [accent, 0.59];
      return undefined;
    },
  );
  foot.ball(mark, [0, 0, 0.021], [0.064, 0.049, 0.081]);
  for (const i of [-1, 0, 1])
    foot.ball(mark, [i * 0.038, -0.01, 0.074 - Math.abs(i) * 0.012], [0.029, 0.035, 0.041]);
  const thigh = b.attach(body, [x, 0, z]);
  const shin = lower.attach(thigh, [0, -length, 0]),
    calfMesh = shin.children[0]!;
  const paw = foot.attach(shin, [0, -length, 0]);
  paw.scale.setScalar([1.223, 1.102, 0.903, 1][stage]!);
  paw.name = (front ? "Front" : "Rear") + (side > 0 ? "Left" : "Right") + "Paw";
  return { thigh, shin, calfMesh, paw, side, front, length, z };
}

const colour = (c: number) => "#" + c.toString(16).padStart(6, "0");

export function dogRig(
  kind: DogCoat["kind"],
  stage: number,
  accessory: number,
  mounted: boolean,
  size: number,
  index = 0,
) {
  const colors = dogCoat(kind, index);
  const coat = {
    kind,
    base: colour(colors.base),
    mark: colour(colors.mark),
    accent: colour(colors.accent),
  };
  const root = new Group(),
    pivot = new Group(),
    body = new Group();
  root.scale.setScalar(size);
  root.add(pivot);
  pivot.add(body);
  const height =
    (kind === "doberman" ? 0.523 : kind === "poodle" ? 0.498 : 0.452) *
    [0.743, 0.89, 1.046, 1][stage]!;
  const spine = [0.68, 0.811, 0.984, 1][stage]!;
  // Short-legged puppies need less neck rotation to reach the ground.
  const sniffPitch = [0.504, 0.688, 0.746, 0.735][stage]!;
  const sitDrop = height * (kind === "samoyed" ? (stage === 0 ? 0.175 : 0.248) : 0.309);
  body.position.y = height;
  torso(body, coat, stage, spine, mounted);
  const { neck, head, mouth, gaze, left, right } = collar(body, coat, stage, spine, accessory);
  const { tail, end } = tailRig(body, coat, stage, spine);
  const legs = sides.flatMap((i) => [
    leg(body, coat, stage, height, spine, true, i),
    leg(body, coat, stage, height, spine, false, i),
  ]);
  const showHeart = petHeart(root, height + 0.921, 0.2);
  let pace = 0,
    phase = 0;
  return {
    root,
    body,
    saddleHeight: 0.33,
    dispose: () => disposeParts(root),
    animate(t: number, dt: number, { speed, sit, happy, roll, trick }: CatPose) {
      const delta = Math.min(dt, 0.08);
      pace = damp(pace, Math.abs(speed) / root.scale.x, 14, delta);
      const moving = Math.min(1, pace * 2),
        gallop = smoothstep(pace, 2.6, 5.4);
      const reach = height * (0.265 + 0.266 * Math.min(1, pace * 0.34));
      phase = (phase + delta * Math.min(4.2, pace / (4 * reach))) % 1;
      const a = phase * Math.PI * 2,
        breathing = Math.sin(2.74 * t),
        idle = 1 - moving;
      const p = trick?.progress ?? 0,
        envelope = trickHold(p);
      const offer = trick?.id === "paw" ? envelope : 0;
      const stand = trick?.id === "stand" ? envelope : 0;
      const jump = trick?.id === "jump" || trick?.id === "spin" ? envelope : 0;
      const dead = trick?.id === "playDead" ? envelope : 0;
      const sniff = trick?.id === "search" ? envelope : 0;
      const bark = trick?.id === "bark" ? barkPulse(p) : 0;
      const nap = sit * idle;
      const bend = 0.015 * Math.sin(a * 2) + gallop * 0.101 * Math.cos(a);
      const y =
        height +
        0.006 * breathing +
        moving * height * (0.052 * Math.sin(a) ** 2 + 0.105 * gallop * (0.5 + 0.5 * Math.sin(a))) -
        sitDrop * nap -
        height * 0.1 * sniff;
      const pitch = moving * bend - 0.412 * nap + 0.202 * sniff - 0.116 * bark;
      const spin = 2 * Math.PI * smoothstep(roll, 0, 1);
      pivot.rotation.z = spin;
      const tuck = 0.5 - 0.5 * Math.cos(spin);
      body.position.y = y + (happy < 0.75 ? 0.159 * Math.abs(Math.sin(happy * 8.38)) : 0);
      body.rotation.x = pitch;
      body.rotation.y = 0.047 * moving * Math.sin(a);
      neck.rotation.x =
        sniff * (sniffPitch + 0.041 * Math.sin(6 * Math.PI * p)) -
        0.077 * breathing -
        0.172 * bark +
        0.22 * tuck;
      neck.rotation.y = sniff * 0.227 * Math.sin(4 * Math.PI * p);
      head.rotation.x =
        0.31 * nap +
        0.814 * stand -
        0.28 * bark +
        0.088 * breathing +
        0.059 * moving * Math.sin(2 * a - 0.91) -
        0.156 * jump;
      head.rotation.y = (mounted ? 0.058 : 0.183) * idle * Math.sin(t * 1.46) + 0.168 * offer;
      head.rotation.z = (0.156 - stage * 0.03) * idle * Math.cos(t * 1.82) + 0.213 * offer;
      mouth.rotation.x =
        (kind === "samoyed" ? 0.117 : 0.026) + 0.521 * bark + 0.101 * moving + 0.05 * jump;
      const blink = Math.max(0, 1 - Math.abs(((t + 0.42) % 3.8) - 1.51) / 0.088);
      gaze.scale.y = 1 - 0.968 * Math.max(dead, blink);
      const flop = kind === "poodle" ? 0.34 : kind === "doberman" ? 0.199 : 0.082;
      left.rotation.z = flop * (0.25 * breathing + moving * Math.sin(2 * a - 0.51) + jump + bark);
      right.rotation.z = -flop * (0.25 * breathing + moving * Math.sin(2 * a - 0.27) + jump + bark);
      const wag = (4.85 + (kind === "samoyed" ? 0.25 : 0.7)) * t;
      tail.rotation.y =
        (1 - dead) * (0.485 * Math.sin(wag) + moving * 0.214 * Math.sin(a)) + 0.825 * nap;
      tail.rotation.x =
        0.091 * Math.sin(2.971 * t) * (1 - dead) + 0.173 * moving + 0.658 * nap + 1.054 * stand;
      end.rotation.y = 0.22 * Math.sin(wag - 0.827) * (1 - dead);
      end.rotation.x = 0.161 * Math.sin(2.971 * t - 0.942) * (1 - dead) + 0.18 * jump;
      for (const { side, front, thigh, shin, calfMesh, paw, length, z } of legs) {
        // Constant backward speed in stance, smooth recovery of diagonal paw pairs.
        const cycle = (phase + (front ? 0 : 0.5) + (side > 0 ? 0.5 - 0.42 * gallop : 0)) % 1;
        const lift = Math.max(0, -Math.sin(cycle * Math.PI * 2)) * moving;
        const stride =
          reach * moving * (cycle < 0.5 ? 1 - 4 * cycle : 2 * smoothstep(cycle, 0.5, 1) - 1);
        const give = front && side > 0 ? offer : 0;
        const fold = front ? stand : 0;
        const pad = 0.049 * paw.scale.y;
        let down =
          y -
          z * Math.sin(pitch) -
          pad -
          height *
            (0.286 * lift +
              (0.711 + 0.042 * Math.sin(p * 6 * Math.PI)) * give +
              0.592 * fold +
              0.41 * jump +
              0.317 * dead +
              0.287 * tuck);
        let forward =
          (front ? 0.018 : -0.018) +
          stride +
          nap * (front ? 0.046 : 0.192) +
          height * (0.644 * give + 0.167 * fold - jump * 0.293);
        // Keep the hind paws flat and directly below the body as it rears up.
        const rear = stand && !front ? -root.rotation.x : 0;
        if (rear) {
          const pivotZ = -0.32,
            along = z + forward - pivotZ - height * 0.394 * stand;
          down = y - pad * Math.cos(rear) + along * Math.sin(rear);
          forward = pad * Math.sin(rear) + along * Math.cos(rear) + pivotZ - z;
        }
        const distance = Math.hypot(forward, down);
        const angle = Math.acos(Math.min(1, distance / (2 * length))) * (front ? 1 : -1);
        thigh.rotation.x = -Math.atan2(forward, down) + angle - pitch;
        shin.rotation.x = -2 * angle;
        // Extend just the lower leg when a full stride would otherwise unplant the foot.
        const stretch = Math.max(1, distance / length - 1);
        calfMesh.scale.y = stretch;
        paw.position.y = -length * stretch;
        paw.rotation.x =
          rear -
          pitch -
          thigh.rotation.x -
          shin.rotation.x +
          0.401 * lift +
          0.554 * fold +
          0.51 * jump +
          give * 0.13 * Math.sin(p * 6 * Math.PI);
      }
      if (roll || dead) {
        const lean = dead ? root.rotation.z : 0;
        // The shared play-dead pose already lifts the pet by 0.22 * sin(lean).
        const lift =
          -lowestPoint(body, Math.sin(spin + lean), Math.cos(spin + lean), 0) -
          0.22 * Math.sin(lean);
        pivot.position.set(lift * Math.sin(lean), lift * Math.cos(lean), 0);
      } else pivot.position.set(0, 0, 0);
      showHeart(t, happy);
    },
  };
}
