import { Group, MathUtils } from "three";
import { catCoat, type CatCoat, type CatKind } from "./catCoats";
import type { CatPose } from "./cat-rig";
import { Pieces, disposeParts, petHeart } from "./pieces";
import { felineHead, hex } from "./feline-head";
import { trickHold } from "./tricks";
import { lowestPoint } from "./ground-contact";

const sides = [-1, 1];

function torso(
  body: Group,
  coat: CatCoat,
  stage: number,
  spine: number,
  accessory: number,
  mounted: boolean,
) {
  const { pattern } = coat;
  const p = new Pieces(),
    white = hex(coat.accent),
    dark = hex(coat.mark),
    fur = hex(coat.base);
  const persian = pattern === "persia";
  const w = (persian ? 0.244 : 0.208) * [1.067, 1, 0.911, 1][stage]!;
  p.loft(
    fur,
    [
      [0, 0.024, -0.427, 0, 0],
      [0, 0.032, -0.398, w * 0.488, 0.104],
      [0, 0.031, -0.341, w * 0.838, 0.184],
      [0, 0.021, -0.274, w * 0.968, 0.216],
      [0, 0.019, -0.208, w, 0.221],
      [0, 0.011, -0.138, w, 0.221],
      [0, 0.009, -0.069, w, 0.217],
      [0, 0.006, 0, w, 0.221],
      [0, 0.011, 0.071, w, 0.224],
      [0, 0.024, 0.135, w, 0.223],
      [0, 0.033, 0.207, w, 0.229],
      [0, 0.033, 0.261, w * 0.94, 0.205],
      [0, 0.034, 0.319, w * 0.772, 0.181],
      [0, 0.035, 0.377, w * 0.543, 0.128],
      [0, 0.036, 0.421, 0, 0],
    ],
    36,
    (x, y, z) => {
      if (pattern === "solid" || pattern === "siam") return undefined;
      if (pattern === "calico") {
        if (Math.hypot(z + 0.226, y - 0.143, x * 0.5) < 0.16) return [dark, 1];
        if (Math.hypot(z - 0.127, y - 0.145, x * 0.307) < 0.143) return [white, 1];
        return undefined;
      }
      if (
        (z > 0.29 && Math.abs(x) < 0.17 + Math.min(0, y * 0.981)) ||
        ((pattern === "tuxedo" || pattern === "bicolor") && y < -0.061)
      )
        return [white, 1];
      if (pattern === "tabby" || pattern === "bicolor") {
        const along = z + (0.041 * Math.abs(x)) / w;
        const d = Math.min(Math.abs(along + 0.18), Math.abs(along), Math.abs(along - 0.18));
        const edge = 0.053 - Math.hypot(d, Math.max(0, 0.018 - y));
        if (edge > 0) return [dark, edge / 0.017];
      }
      return undefined;
    },
  );
  const chest = p.mesh();
  chest.scale.z = spine;
  body.add(chest);
  if (persian) {
    p.ball(white, [0, 0.101, 0.219 * spine], [0.262, 0.231, 0.212]);
    for (const i of sides)
      for (let j = 0; j < 3; j++) {
        const z = (0.293 - j * 0.082) * spine;
        p.plume(
          white,
          [i * 0.143, 0.173, z],
          [i * 0.244, 0.094, z + 0.049],
          [i * 0.263, -0.07, z - 0.043],
          0.073,
          0.709,
          [1, 0, 0],
        );
      }
  }
  if (accessory > 1) {
    const scarf = accessory === 3,
      col = scarf ? "#ee3152" : "#0bbfae",
      z = 0.245 * spine,
      r = persian ? 0.242 : 0.206;
    p.ring(col, [0, 0.099, z], r, scarf ? 0.038 : 0.027, [1.972, 0, 0]);
    if (scarf)
      p.plume(
        col,
        [0, 0.028, z + r - 0.041],
        [0, -0.069, z + r + 0.029],
        [0.056, -0.161, z + r - 0.004],
        0.079,
        0.375,
        [1, 0, 0],
      );
    p.ball("#ffcc49", [0, 0.071 - r * 0.38, z + r], [0.043, 0.046, 0.031]);
  }
  if (mounted) {
    p.box("#8a423a", [0, 0.239, -0.072], [0.443, 0.119, 0.34], 0.048);
    p.box("#582b39", [0, 0.292, -0.072], [0.421, 0.091, 0.307], 0.044);
    for (const i of sides)
      p.box("#f7b44e", [i * 0.205, 0.203, -0.072], [0.051, 0.068, 0.361], 0.023);
  }
  if (mounted || accessory > 1 || persian) body.add(p.mesh());
}

function pawRig(
  body: Group,
  coat: CatCoat,
  stage: number,
  height: number,
  spine: number,
  i: number,
  front: boolean,
) {
  const { pattern } = coat;
  const p = new Pieces(),
    toe = new Pieces();
  const shaded = pattern === "siam" || pattern === "persia",
    tabby = pattern === "tabby";
  const mark = hex(coat.mark);
  const sock = shaded ? mark : pattern === "calico" ? hex(coat.base) : hex(coat.accent);
  const base = pattern === "bicolor" ? sock : hex(coat.base);
  const x = i * (front ? 0.105 : 0.117),
    z = (front ? 0.213 : -0.258) * spine;
  const w = (front ? 0.083 : 0.094) * [1.08, 1, 0.918, 1][stage]!;
  const len = (height - 0.043) * (front ? 0.51 : 0.533);
  p.loft(
    base,
    [
      [0, 0.12, 0, 0, 0],
      [0, 0.06, 0, w * 0.91, w * 0.94],
      [0, -0.02, 0, w * 1.087, w * 1.194],
      [0, -len * 0.712, 0, w, w * 1.089],
      [0, -len, 0, w * 0.91, w * 0.943],
      [0, -len * 1.227, 0, w * 0.881, w * 0.926],
      [0, -len * 1.452, 0, w * 0.831, w * 0.891],
      [0, -len * 1.712, 0, w * 0.769, w * 0.784],
      [0, -len * 2, -0.001, w * 0.678, w * 0.701],
    ],
    15,
    (_x, y) => {
      const t = -y / len - 1;
      if (t > 0.749) return [sock, 1];
      if (tabby && (Math.abs(t - 0.211) < 0.131 || Math.abs(t - 0.561) < 0.112)) return [mark, 1];
      if (shaded && t > 0.23) return [mark, (t - 0.23) * 2];
      return undefined;
    },
  );
  toe.ball(sock, [0, 0, 0.014], [0.067, 0.043, 0.079]);
  for (const j of [-1, 0, 1])
    toe.ball(sock, [0.036 * j, -0.006, 0.061 - 0.011 * Math.abs(j)], [0.028, 0.03, 0.032]);
  // Toe beans face the camera during Dor! and the paw trick.
  toe.ball("#ff9caa", [0, -0.041, 0.01], [0.032, 0.004, 0.024]);
  for (const j of [-1, 0, 1])
    toe.ball("#ff9caa", [0.031 * j, -0.035, 0.057 - 0.01 * Math.abs(j)], [0.012, 0.004, 0.013]);
  const thigh = new Group(),
    ankle = new Group(),
    calf = p.mesh();

  body.add(thigh);
  thigh.position.set(x, 0, z);
  thigh.add(calf, ankle);
  ankle.position.y = -len;
  const shoe = toe.attach(ankle, [0, -len, 0]);
  // Blend the foreleg and shin through the knee. The stripes travel with the
  // same continuous surface as the limb while the paw is planted independently.
  const verts = calf.geometry.getAttribute("position"),
    normals = calf.geometry.getAttribute("normal");
  const bind = verts.clone(),
    bindNormal = normals.clone();
  const blend = Float32Array.from({ length: verts.count }, (_, n) =>
    MathUtils.smoothstep(-bind.getY(n) / len, 0.48, 1.53),
  );
  let lastAngle = NaN,
    lastExtension = NaN;
  const bend = (angle: number, extension: number) => {
    if (Math.abs(angle - lastAngle) < 0.0005 && Math.abs(extension - lastExtension) < 0.0005)
      return;
    lastAngle = angle;
    lastExtension = extension;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (let n = 0; n < verts.count; n++) {
      const w = blend[n]!;
      if (!w) continue;
      const y = bind.getY(n) + len,
        z = bind.getZ(n),
        ny = bindNormal.getY(n),
        nz = bindNormal.getZ(n);
      verts.setY(n, y + w * (c * y * extension - s * z - y) - len);
      verts.setZ(n, z + w * (s * y * extension + c * z - z));
      normals.setY(n, ny + w * (c * ny - s * nz - ny));
      normals.setZ(n, nz + w * (s * ny + c * nz - nz));
    }
    verts.needsUpdate = normals.needsUpdate = true;
  };
  shoe.scale.setScalar([1.087, 1.056, 0.908, 1][stage]!);
  shoe.name = (front ? "Front" : "Rear") + (i > 0 ? "Left" : "Right") + "Paw";
  return { front, i, z, len, thigh, ankle, bend, shoe };
}

function tailRig(body: Group, coat: CatCoat, stage: number, spine: number) {
  const { pattern } = coat,
    striped = pattern === "tabby" || pattern === "bicolor";
  const base = hex(coat.base),
    mark = hex(coat.mark);
  const r = pattern === "persia" ? 0.088 : 0.038;
  const colour = pattern === "siam" || pattern === "persia" || pattern === "calico" ? mark : base;
  const tail = new Pieces();
  tail.loft(
    colour,
    [
      [0, 0, 0, r, r],
      [0, 0.028, -0.096, r, r],
      [0, 0.077, -0.154, r, r],
      [0, 0.148, -0.196, r, r],
      [0, 0.208, -0.218, r, r],
      [0, 0.257, -0.228, r, r],
      [0, 0.314, -0.238, r, r],
      [0, 0.37, -0.24, r, r],
      [0, 0.437, -0.238, r, r],
      [0, 0.501, -0.23, r, r],
      [0, 0.501 + r * 0.625, -0.226, r * 0.801, r * 0.801],
      [0, 0.501 + r * 0.908, -0.222, r * 0.432, r * 0.432],
      [0, 0.501 + r, -0.22, 0, 0],
    ],
    14,
    (_x, y, z) =>
      striped &&
      (Math.abs(y - 0.114) < 0.027 ||
        Math.abs(y - 0.225) < 0.028 ||
        z > -0.095 ||
        Math.abs(y - 0.316) < 0.026 ||
        Math.abs(y - 0.411) < 0.025 ||
        y > 0.484)
        ? [mark, 1]
        : undefined,
  );
  const root = new Group(),
    hair = tail.mesh();
  body.add(root);
  root.position.set(0, 0.116, -0.333 * spine);
  root.add(hair);
  // Sweep a single coat from root to tip. The slope of the curve also
  // corrects the normals so the moving tip has no visible joint.
  const verts = hair.geometry.getAttribute("position"),
    normals = hair.geometry.getAttribute("normal");
  const bind = verts.clone(),
    bindNormal = normals.clone();
  const wag = (dx: number, dz: number) => {
    for (let n = 0; n < verts.count; n++) {
      const h = bind.getY(n) - 0.077;
      if (h <= 0) continue;
      const offset = 1.27 * h * h;
      verts.setX(n, bind.getX(n) + dx * offset);
      verts.setZ(n, bind.getZ(n) + dz * offset);
      normals.setY(
        n,
        bindNormal.getY(n) - 2.54 * h * (dx * bindNormal.getX(n) + dz * bindNormal.getZ(n)),
      );
    }
    verts.needsUpdate = normals.needsUpdate = true;
  };
  const s = [0.569, 0.811, 0.976, 1][stage]!;
  root.scale.set(Math.sqrt(s), s, s);
  root.name = "Tail";
  return { tail: root, wag };
}

export function felineRig(
  kind: CatKind,
  stage: number,
  accessory: number,
  mounted: boolean,
  size: number,
  index = 0,
) {
  const coat = catCoat(kind, index),
    root = new Group(),
    pivot = new Group(),
    body = new Group();
  root.userData["feline"] = true;
  root.scale.setScalar(size);
  root.add(pivot);
  pivot.add(body);
  const spine = [0.683, 0.825, 0.982, 1][stage]!;
  const height = [0.313, 0.341, 0.397, 0.368][stage]!;
  body.position.y = height;
  torso(body, coat, stage, spine, accessory, mounted);
  const neck = [0.246, 0.241, 0.237, 0.235][stage]!;
  const { head, gaze, ears } = felineHead(
    body,
    coat,
    stage,
    0.316 * spine + (mounted ? 0.069 : 0),
    neck,
  );
  const { tail, wag } = tailRig(body, coat, stage, spine);
  const paws = sides.flatMap((i) => [
    pawRig(body, coat, stage, height, spine, i, true),
    pawRig(body, coat, stage, height, spine, i, false),
  ]);
  const heart = petHeart(root, height + 0.863, 0.118);
  let pace = 0,
    phase = 0;
  return {
    root,
    body,
    saddleHeight: 0.336,
    dispose: () => disposeParts(root),
    animate(t: number, dt: number, { speed, sit, happy, roll, trick }: CatPose) {
      const delta = Math.min(0.08, dt),
        p = trick?.progress ?? 0,
        k = trick?.id;
      const hold = trickHold(p);
      const look = k === "look" ? hold : 0,
        offer = k === "paw" ? hold : 0,
        stand = k === "stand" ? hold : 0;
      const leap = k === "jump" || k === "spin" ? hold : 0,
        sniff = k === "search" ? hold : 0;
      const dead = k === "playDead" ? hold : 0;
      pace = MathUtils.damp(pace, Math.abs(speed) / root.scale.x, 16, delta);
      const moving = Math.min(1, pace * 2),
        run = MathUtils.smoothstep(pace, 2.5, 5),
        quiet = 1 - moving;
      const reach = height * (0.298 + 0.268 * Math.min(1, pace * 0.41));
      phase = (phase + delta * Math.min(4.6, pace / (4 * reach))) % 1;
      const wave = 2 * Math.PI * phase,
        breath = Math.sin(t * 3.16),
        nap = quiet * sit;
      const spin = Math.PI * (2 * MathUtils.smoothstep(roll, 0, 1) + dead);
      const fold = 0.5 - 0.5 * Math.cos(spin);
      const pitch =
        moving * (0.038 * Math.sin(wave * 2) + run * 0.086 * Math.cos(wave)) -
        0.318 * nap -
        0.079 * look +
        0.132 * sniff;
      const y =
        height +
        0.005 * breath -
        (stage < 2 ? 0.061 : 0.088) * nap -
        0.031 * sniff +
        height * moving * (0.074 * Math.sin(wave) ** 2 + 0.074 * run * (1 + Math.sin(wave)));
      pivot.rotation.z = spin;
      body.position.y = y + (happy < 0.75 ? 0.15 * Math.abs(Math.sin(8.38 * happy)) : 0);
      body.rotation.x = pitch;
      body.rotation.y = 0.029 * moving * Math.sin(wave);
      head.position.y = neck + 0.019 * look - 0.106 * sniff - 0.28 * fold;
      head.position.z = 0.316 * spine + (mounted ? 0.069 : 0) + 0.087 * sniff + 0.107 * fold;
      head.rotation.x =
        0.211 * nap -
        0.472 * look +
        0.624 * stand +
        0.574 * sniff +
        0.635 * fold +
        0.036 * breath +
        0.065 * moving * Math.sin(wave * 2 - 0.71);
      head.rotation.y =
        (mounted ? 0.034 : 0.175) * quiet * Math.sin(t * 1.32) +
        look * (0.199 - 0.089 * Math.sin(p * 6.28)) +
        0.164 * offer;
      head.rotation.z =
        quiet * (0.14 - 0.024 * stage) * Math.sin(t * 1.72) +
        0.254 * look * Math.sin(p * Math.PI * 2) +
        0.133 * offer;
      const blink = Math.max(0, 1 - Math.abs(((t + 0.381) % 3.897) - 1.643) / 0.103);
      gaze.scale.y = 1 - 0.966 * blink * (1 - look) * (1 - dead);
      for (const [j, ear] of ears.entries()) {
        const side = j === 0 ? -1 : 1;
        ear.rotation.z =
          side *
          (0.105 * look +
            0.152 * leap -
            1.243 * fold -
            0.222 * (1 - fold) * Math.max(0, Math.sin(t * 3.76 + j * 1.36)) ** 12);
        ear.rotation.x = 0.116 * moving * Math.sin(2 * wave - 0.35) + 0.09 * breath + 0.638 * fold;
      }
      tail.rotation.y = 0.46 * Math.sin(2.48 * t) + 0.176 * moving * Math.sin(wave) + 0.815 * nap;
      tail.rotation.x =
        0.105 * Math.sin(2.82 * t) - 0.118 * moving + 0.14 * look - 1.142 * fold + 0.49 * nap;
      tail.rotation.z = 0.313 * Math.sin(2.48 * t - 0.127);
      wag(-0.318 * Math.sin(2.48 * t - 0.938), 0.156 * Math.sin(2.82 * t - 0.948) - 0.237 * fold);
      for (const { front, i, z, len, thigh, ankle, bend, shoe } of paws) {
        const step = (phase + (front ? 0 : 0.5) + (i === 1 ? 0.5 - 0.408 * run : 0)) % 1;
        const lift = moving * Math.max(0, -Math.sin(step * 2 * Math.PI));
        const stride =
          moving * reach * (step < 0.5 ? 1 - 4 * step : 2 * MathUtils.smoothstep(step, 0.5, 1) - 1);
        const give = front && i > 0 ? offer : 0;
        const catchUp = front ? stand : 0;
        const pad = 0.045 * shoe.scale.y;
        let down =
          y -
          pad -
          z * Math.sin(pitch) -
          height * (0.283 * lift + 0.56 * give + 0.471 * catchUp + 0.27 * leap + 0.153 * fold);
        let forward =
          stride +
          (front ? 0.009 : -0.012) +
          nap * (front ? 0.042 : 0.166) +
          (front ? 0.092 * look : 0) +
          height * (0.536 * give + 0.176 * catchUp - 0.185 * leap) +
          0.034 * dead * Math.sin(17 * p + i * 2);
        const rear = stand && !front ? -root.rotation.x : 0;
        if (rear) {
          const along = z + forward + 0.32 - 0.369 * height * stand;
          down = y - pad * Math.cos(rear) + along * Math.sin(rear);
          forward = pad * Math.sin(rear) + along * Math.cos(rear) - 0.32 - z;
        }
        const distance = Math.hypot(forward, down),
          angle = Math.acos(Math.min(1, distance / (2 * len))) * (front ? 1 : -1);
        thigh.rotation.x = -Math.atan2(forward, down) + angle - pitch;
        ankle.rotation.x = -2 * angle;
        const extension = Math.max(1, distance / len - 1);
        bend(ankle.rotation.x, extension);
        shoe.position.y = -len * extension;
        shoe.rotation.x =
          rear -
          pitch -
          thigh.rotation.x -
          ankle.rotation.x +
          0.463 * lift +
          0.254 * leap +
          0.46 * give +
          0.192 * fold;
      }
      pivot.position.y = spin ? -lowestPoint(body, Math.sin(spin), Math.cos(spin), 0) : 0;
      heart(t, happy);
    },
  };
}
