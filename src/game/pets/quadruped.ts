import { Group, MathUtils } from "three";
import { barkPulse, trickHold } from "./tricks";
import type { CatPose } from "./cat-rig";
import { Pieces, disposeParts, petHeart } from "./pieces";
import { dragonBody, dragonHead, dragonTail, dragonWings, midnight } from "./dragon";
import { coat, cream, furBody, furHead, furTail, type Furry } from "./fur";

type Kind = Furry | "naga";
const sides = [-1, 1];

function leg(
  body: Group,
  kind: Kind,
  height: number,
  side: number,
  front: boolean,
  stage: number,
  spine: number,
) {
  const dragon = kind === "naga";
  const fur = dragon ? midnight : coat[kind],
    upper = new Pieces(),
    lower = new Pieces();
  const x = side * 0.135 * (front && stage === 3 ? 1.12 : 1),
    z = (front ? 1 : -1) * spine * (dragon ? 0.346 : 0.288);
  const footY = dragon ? 0.047 : 0.053,
    length = (height - footY) * (front ? 0.524 : 0.555);
  const width =
    (front ? 0.094 : 0.115) * (stage === 2 ? 0.93 : stage === 3 ? (front ? 1.26 : 1.12) : 1);
  upper.loft(
    fur,
    [
      [0, width * 1.35, 0, 0, 0],
      [0, width * 0.667, 0, width * 0.882, width * 1.21],
      [0, -0.041, 0, width, width * 1.348],
      [0, -length * 0.692, 0.007, width * 0.75, width * 0.827],
      [0, -length, 0, 0.058, 0.059],
      [0, -length - 0.048, 0, 0, 0],
    ],
    10,
  );
  if (dragon) {
    for (let j = 0; j < stage; j++) {
      const r = 0.039 - 0.006 * j;
      upper.box(
        j === 1 ? "#5dffff" : "#449bfd",
        [side * (width - 0.002), -0.014 - 0.047 * j, j === 1 ? 0.052 : 0],
        [0.012, r, r],
        0.001,
        [0.755, 0, 0],
      );
    }
  }
  const thigh = upper.attach(body, [x, 0, z]);
  const sock = dragon ? midnight : cream;
  lower.loft(
    fur,
    [
      [0, 0.046, 0, 0, 0],
      [0, 0.001, 0, 0.06, 0.063],
      [0, -length * 0.462, front ? 0.01 : -0.029, 0.047, 0.051],
      [0, -length, 0, 0.04, 0.046],
    ],
    10,
  );
  if (!dragon)
    lower.loft(
      sock,
      [
        [0, -length * 0.52, front ? 0.011 : -0.029, 0.048, 0.052],
        [0, -length * 0.841, 0, 0.056, 0.052],
        [0, -length, 0, 0.054, 0.047],
      ],
      10,
    );
  else if (front)
    for (const a of [0.65, 0.79])
      lower.tube("#3cc4da", [0, -length * a, 0.005], 0.048, 0.046, 0.014, [-0.36, 0, 0], 10);
  const foot = new Pieces();
  foot.ball(sock, [0, 0, 0.021], [0.066, footY, 0.084]);
  for (const j of [-1, 0, 1])
    foot.ball(sock, [j * 0.037, -0.012, 0.079 - Math.abs(j) * 0.011], [0.029, 0.032, 0.041]);
  if (dragon && stage >= 2) {
    for (const j of [-1, 0, 1]) {
      const z = 0.107 - Math.abs(j) * 0.011;
      foot.plume(
        "#c8efff",
        [j * 0.037, 0, z - 0.02],
        [j * 0.04, 0.022, z + 0.023],
        [j * 0.041, -0.026, z + (stage === 3 ? 0.058 : 0.033)],
        0.017,
        0.83,
      );
    }
  }
  const shin = lower.attach(thigh, [0, -length, 0]);
  const paw = foot.attach(shin, [0, -length, 0]);
  const spread = [1.18, 1.1, 0.96, dragon ? 1.19 : 1.04][stage]!;
  paw.scale.set(spread, 1, spread);
  paw.name = (front ? "Front" : "Rear") + (side > 0 ? "Left" : "Right") + "Paw";
  return { thigh, shin, paw, front, side, length, footY, z };
}

function wear(b: Pieces, dragon: boolean, mounted: boolean, accessory: number) {
  if (accessory > 1) {
    const y = dragon ? 0.304 : 0.188,
      z = dragon ? 0.4 : 0.322;
    const r = dragon ? 0.178 : 0.208,
      red = accessory === 3;
    b.ring(red ? "#ed304c" : "#09a899", [0, y, z], r, red ? 0.038 : 0.027, [1.254, 0, 0]);
    if (red)
      b.plume(
        "#ed304c",
        [0, y - 0.047, z + r],
        [0, y - 0.123, z + r + 0.027],
        [0.063, y - 0.216, z + r + 0.035],
        0.081,
        0.31,
        [1, 0, 0],
      );
    b.ball("#ffca49", [0, y - 0.085, z + r + 0.018], [0.042, 0.045, 0.029]);
  }
  if (mounted) {
    b.box("#994539", [0, 0.235, -0.072], [0.442, 0.136, 0.44], 0.052);
    b.box("#522f3b", [0, 0.291, -0.072], [0.407, 0.093, 0.416], 0.043);
    for (const i of sides) {
      b.box("#f9bf52", [i * 0.201, 0.22, -0.072], [0.046, 0.076, 0.429], 0.021);
      b.ball("#ffcd55", [i * 0.21, 0.212, 0.107], [0.045, 0.05, 0.047]);
    }
  }
}

export function quadrupedRig(
  kind: Kind,
  stage: number,
  accessory: number,
  mounted: boolean,
  size: number,
) {
  const dragon = kind === "naga",
    // Stocky hatchlings grow into lanky adolescents, then fill out through the shoulders.
    spine = [0.77, 0.88, 1, 1][stage]!,
    height = (dragon ? 0.575 : 0.449) * [0.87, 0.94, 1.055, 1][stage]!;
  const root = new Group(),
    pivot = new Group(),
    b = new Pieces();
  root.scale.setScalar(size);
  root.add(pivot);
  if (dragon) dragonBody(b, mounted, stage);
  else furBody(b, kind, stage);
  wear(b, dragon, mounted, accessory);
  const body = new Group();
  body.position.y = height;
  pivot.add(body);
  // Compress the torso only. Leg joints and tail stay at the matching attachment points.
  const torso = b.mesh();
  torso.scale.z = spine;
  body.add(torso);
  const { head, eyes } = dragon ? dragonHead(body, stage) : furHead(body, kind, stage);
  head.position.z *= spine;
  head.scale.setScalar([1.22, 1.11, 1.012, 1][stage]!);
  const { tail, tip } = dragon ? dragonTail(body, stage) : furTail(body, kind, stage);
  tail.position.z *= spine;
  const tailLength = [0.49, 0.7, 0.9, 1][stage]!;
  tail.scale.set(Math.sqrt(tailLength), tailLength, tailLength);
  const wings = dragon && mounted ? dragonWings(body) : [];
  const legs = sides.flatMap((i) => [
    leg(body, kind, height, i, true, stage, spine),
    leg(body, kind, height, i, false, stage, spine),
  ]);
  const showHeart = petHeart(root, height + (dragon ? 1.25 : 1.08), 0.18);
  let phase = 0,
    pace = 0,
    air = 0;
  return {
    root,
    body,
    saddleHeight: 0.338,
    dispose: () => disposeParts(root),
    animate(t: number, dt: number, { speed, sit, roll, happy, trick }: CatPose, flying = false) {
      const dtSafe = Math.min(dt, 0.08);
      pace = MathUtils.damp(pace, Math.abs(speed) / root.scale.x, 14, dtSafe);
      air = MathUtils.damp(air, flying && wings.length ? 1 : 0, 7, dtSafe);
      const running = Math.min(1, pace * 0.35),
        moving = Math.min(1, pace * 2) * (1 - air);
      const rest = 1 - moving,
        nap = sit * rest * (1 - air);
      // Alternate diagonal pairs in a trot and gather both hind legs for a bound at speed.
      const bound = MathUtils.smoothstep(pace, 2.2, 5.5);
      const reach = height * (0.228 + 0.302 * running) * moving;
      phase =
        (phase + dtSafe * Math.min(26, (Math.PI * pace) / Math.max(0.08, 2 * reach)) * moving) %
        (Math.PI * 2);
      const bounce = (1 - bound) * Math.sin(phase) ** 2 + bound * (0.5 + 0.5 * Math.sin(phase));
      const breath = Math.sin(t * 2.93);
      const spin = MathUtils.smoothstep(roll, 0, 1) * 2 * Math.PI;
      pivot.rotation.z = spin;
      pivot.position.y = height * (1 - Math.cos(spin));
      const happyHop = happy < 0.75 ? 0.16 * Math.abs(Math.sin(happy * 8.38)) : 0;
      const y =
        height +
        0.006 * breath +
        height * (0.059 + 0.092 * bound) * moving * bounce -
        height * 0.294 * nap;
      body.position.y = y + happyHop + air * (0.061 + 0.063 * Math.sin(t * 5));
      body.rotation.x =
        -0.367 * nap +
        0.063 * air +
        moving * (0.032 * Math.sin(2 * phase) + 0.115 * bound * Math.cos(phase));
      body.rotation.y = 0.048 * moving * Math.sin(phase);
      body.scale.y = 1 + 0.012 * breath * rest;
      head.rotation.y = (mounted ? 0.047 : 0.218) * rest * Math.sin(1.61 * t);
      head.rotation.z = (0.134 - stage * 0.029) * rest * Math.cos(t * 1.78);
      head.rotation.x =
        0.275 * nap + 0.041 * breath + 0.083 * moving * Math.sin(phase * 2 - 0.67) - 0.078 * air;
      eyes.scale.y = 1 - 0.97 * Math.max(0, 1 - Math.abs(((t + 0.42) % 3.91) - 1.566) / 0.084);
      const wag = dragon ? 2.22 : 6.4;
      tail.rotation.y =
        (dragon ? 0.265 : 0.531) * Math.sin(wag * t) + moving * 0.142 * Math.sin(phase);
      tail.rotation.x =
        (dragon ? 0.161 : kind === "shiba" ? [-0.52, -0.21, 0.07, 0.308][stage]! : -0.219) +
        0.128 * Math.sin(t * 3) -
        moving * (dragon ? 0.218 : 0.323) +
        nap * 0.34;
      tip.rotation.y = 0.295 * Math.sin(t * wag - 0.774);
      tip.rotation.x = 0.135 * Math.sin(t * 3 - 1.051) + air * 0.16;
      const p = trick?.progress ?? 0,
        hold = trickHold(p);
      if (trick?.id === "search") {
        head.rotation.x += hold * (0.75 + 0.08 * Math.sin(33 * p));
        head.rotation.y += 0.35 * hold * Math.cos(13 * p);
        body.rotation.x += 0.32 * hold;
      }
      if (trick?.id === "bark") head.rotation.x -= 0.48 * barkPulse(p);
      if (trick?.id === "playDead") eyes.scale.y *= 1 - 0.98 * hold;
      if (trick?.id === "stand") head.rotation.x += 0.52 * hold;
      for (const { thigh, shin, paw, front, side, length, footY, z } of legs) {
        const step = phase + (front ? 0 : Math.PI) + (side === 1 ? Math.PI - 2.477 * bound : 0);
        const lift = Math.max(0, Math.sin(step));
        const stride = -Math.cos(step) * reach;
        // Solve each knee in the plane of travel, compensating for spine pitch at the hip.
        const down =
          (y - z * Math.sin(body.rotation.x) - footY) / body.scale.y -
          0.29 * height * lift * moving;
        const forward = stride + nap * (front ? 0.03 : 0.164) + (front ? 0.014 : -0.02);
        const bend =
          Math.acos(MathUtils.clamp(Math.hypot(down, forward) / (2 * length), 0, 1)) *
          (front ? 1 : -1);
        const angle = -Math.atan2(forward, down) + bend - body.rotation.x;
        thigh.rotation.x = MathUtils.lerp(angle, front ? 0.236 : 1.18, air);
        shin.rotation.x = MathUtils.lerp(-2 * bend, front ? 0.857 : -0.506, air);
        // Keep the sole flat through stance, then fold the paw during recovery.
        paw.rotation.x = MathUtils.lerp(
          -body.rotation.x - thigh.rotation.x - shin.rotation.x + 0.5 * lift * moving,
          -0.44,
          air,
        );
        if (trick) {
          const offer =
            trick.id === "paw" && front && side > 0
              ? MathUtils.smoothstep(p, 0.15, 0.38) * (1 - MathUtils.smoothstep(p, 0.65, 0.875))
              : 0;
          const tuck =
            trick.id === "playDead" || (trick.id === "stand" && front)
              ? hold
              : trick.id === "jump" || trick.id === "spin"
                ? Math.sin(Math.PI * MathUtils.smoothstep(p, 0.14, 0.81))
                : 0;
          thigh.rotation.x += tuck * (front ? 0.54 : 0.44) - offer * 1.11;
          shin.rotation.x += tuck * (front ? -1.31 : -0.95) - offer * 0.43;
          paw.rotation.x += offer * (0.88 + 0.18 * Math.sin(26 * p)) + 0.38 * tuck;
        }
      }
      wings.forEach((wing, j) => {
        const i = j === 0 ? -1 : 1;
        wing.visible = air > 0.015;
        wing.scale.setScalar(air * 1.36);
        wing.rotation.y = i * ((1 - air) * 1.14 + 0.148 * Math.sin(t * 5 + 0.882));
        wing.rotation.z = i * (0.166 + 0.697 * Math.sin(t * 5));
      });
      showHeart(t, happy);
    },
  };
}
