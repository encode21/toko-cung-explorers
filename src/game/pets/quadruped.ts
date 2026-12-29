import { huskyGrowth, snow } from "./husky-coat";
import { lowestPoint } from "./ground-contact";
import { GroundGait } from "./gait";
import { pawChain } from "./paw";
import { Group, MathUtils } from "three";
import { barkPulse, trickHold } from "./tricks";
import type { CatPose } from "./cat-rig";
import { FlightStroke } from "./flight-stroke";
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
  const husky = kind === "husky" ? huskyGrowth[stage] : undefined;
  const fur = dragon ? midnight : coat[kind],
    limb = new Pieces();
  const x = side * (dragon ? 0.135 : 0.124) * (front && stage === 3 ? 1.12 : 1),
    z = (front ? 1 : -1) * spine * (dragon ? 0.346 : 0.288);
  const footY = dragon ? 0.047 : 0.053,
    length = (height - footY) * (husky ? (front ? 0.457 : 0.504) : front ? 0.524 : 0.555);
  const width =
    (husky && !front ? 0.92 : 1) *
    (front ? 0.094 : 0.115) *
    (stage === 2 ? 0.93 : stage === 3 ? (front ? 1.26 : 1.12) : 1);
  // One contour from the shoulder to the toes. Paint the socks and luminous
  // markings in the coat so they cannot slide off the shin during a trick.
  const sock = dragon ? midnight : husky ? snow : cream;
  const cuff = husky?.cuff ?? 1;
  limb.loft(
    fur,
    [
      [0, width * 1.27, 0, 0, 0],
      [0, width * 0.91, 0, width * 0.68, width * 0.82],
      [0, width * 0.19, 0, width * 0.923, width * 1.16],
      [0, -length * 0.283, 0, width * 0.944, width * 1.144],
      [0, -length * 0.64, 0, width * 0.789, width * 0.903],
      [0, -length * 0.89, 0, 0.066 * cuff, 0.068 * cuff],
      [0, -length * 1.158, 0, 0.056 * cuff, 0.061 * cuff],
      [0, -length * 1.43, 0, 0.049 * cuff, 0.052 * cuff],
      [0, -length * 1.65, 0, 0.047 * cuff, 0.05 * cuff],
      [0, -length * 1.915, 0, 0.051 * cuff, 0.051 * cuff],
      [0, -length * 2.02, 0, 0.043 * cuff, 0.044 * cuff],
      [0, -length * 2.09, 0, 0, 0],
    ],
    14,
    (x, y, z) => {
      const t = -y / length;
      if (husky) {
        const bib = front ? 0.43 + z * 2.1 - x * side * 1.82 : -0.11 + z * 1.11;
        if (t + bib > 0.53) return [sock, 0.08 + 0.92 * MathUtils.smoothstep(t + bib, 0.53, 1.61)];
        return ["#8691aa", 0.14 + 0.11 * MathUtils.smoothstep(t, -0.3, 0.63)];
      }
      if (!dragon) return t > 1.46 ? [sock, (t - 1.46) * 9] : undefined;
      if (front && Math.abs(Math.abs(t - 1.72) - 0.079) < 0.031) return ["#3cc4da", 1];
      // The diamonds sit on the outside of the shoulder.
      if (x * side > 0.07 && t < 0.72) {
        for (let j = 0; j < stage; j++) {
          const delta = Math.abs(y + 0.014 + 0.047 * j) + Math.abs(z - (j === 1 ? 0.052 : 0));
          if (delta < 0.04) return [j === 1 ? "#5dffff" : "#449bfd", 1 - delta / 0.06];
        }
      }
      return undefined;
    },
    { subdivisions: 3 },
  );
  const thigh = limb.attach(body, [x, 0, z]);
  const foot = new Pieces();
  if (husky) foot.ball(sock, [0, 0.006, 0.015], [0.068, footY + 0.006, 0.086]);
  else foot.ball(sock, [0, 0, 0.021], [0.066, footY, 0.084]);
  for (const j of [-1, 0, 1])
    foot.ball(
      sock,
      [j * 0.037, -0.012, 0.079 - Math.abs(j) * 0.011],
      husky ? [0.031, 0.039, 0.043] : [0.029, 0.032, 0.041],
    );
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
  const leg = pawChain(thigh, foot.mesh(), front, side, length);
  const spread = husky?.paw ?? [1.18, 1.1, 0.96, dragon ? 1.19 : 1.04][stage]!;
  leg.paw.scale.set(spread, 1, spread);
  return { ...leg, footY };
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
  const husky = kind === "husky" ? huskyGrowth[stage] : undefined;
  const dragon = kind === "naga",
    // Stocky hatchlings grow into lanky adolescents, then fill out through the shoulders.
    spine = husky?.spine ?? [0.77, 0.88, 1, 1][stage]!,
    height = (dragon ? 0.575 : 0.449) * [0.87, 0.94, 1.055, 1][stage]!;
  const root = new Group(),
    pivot = new Group(),
    b = new Pieces();
  root.scale.setScalar(size);
  root.add(pivot);
  if (dragon) dragonBody(b, mounted, stage);
  else furBody(b, kind, stage, accessory);
  if (!husky) wear(b, dragon, mounted, accessory);
  const body = new Group();
  body.position.y = height;
  pivot.add(body);
  // Compress the torso only. Leg joints and tail stay at the matching attachment points.
  const torso = b.mesh();
  torso.scale.z = spine;
  body.add(torso);
  const face: { head: Group; eyes: Group & { blink?(): void }; pant?: Group } = dragon
    ? dragonHead(body, stage)
    : furHead(body, kind, stage);
  const { head, eyes, pant: tongue } = face;
  const neck = head.position.y;
  head.position.z *= spine;
  head.scale.setScalar(husky?.head ?? [1.22, 1.11, 1.012, 1][stage]!);
  const { tail, tip } = dragon ? dragonTail(body, stage) : furTail(body, kind, stage);
  tail.position.z *= spine;
  const tailLength = husky?.tail ?? [0.49, 0.7, 0.9, 1][stage]!;
  tail.scale.set(Math.sqrt(tailLength), tailLength, tailLength);
  const poseWings = dragon ? dragonWings(body, stage) : null;
  const legs = sides.flatMap((i) => [
    leg(body, kind, height, i, true, stage, spine),
    leg(body, kind, height, i, false, stage, spine),
  ]);
  const showHeart = petHeart(root, height + (dragon ? 1.25 : 1.08), 0.18);
  const gait = new GroundGait(height);
  const stroke = dragon && mounted ? new FlightStroke() : null;
  let air = 0;
  return {
    root,
    body,
    saddleHeight: 0.338,
    dispose: () => {
      tail.skeleton.dispose();
      disposeParts(root);
    },
    animate(
      t: number,
      dt: number,
      { speed, sit, roll, happy, trick, flight }: CatPose,
      flying = false,
    ) {
      const dtSafe = Math.min(dt, 0.08);
      gait.advance(speed / root.scale.x, dtSafe);
      air = MathUtils.damp(air, flying && stroke ? 1 : 0, 7, dtSafe);
      const flap = stroke?.advance(dtSafe, 5, air, flying, flight) ?? 0;
      const power = stroke?.power ?? 1,
        glide = stroke?.glide ?? 0;
      const { wave: phase } = gait,
        moving = gait.moving * (1 - air);
      const rest = 1 - moving,
        nap = sit * rest * (1 - air);
      const breath = Math.sin(t * 2.93);
      const spin = MathUtils.smoothstep(roll, 0, 1) * 2 * Math.PI;
      pivot.rotation.z = spin;
      pivot.position.set(0, husky ? 0 : height * (1 - Math.cos(spin)), 0);
      const happyHop = happy < 0.75 ? 0.16 * Math.abs(Math.sin(happy * 8.38)) : 0;
      const y = height + 0.006 * breath + gait.bounce * (1 - air) - height * 0.294 * nap;
      body.position.y = y + happyHop + air * (0.061 + 0.063 * power * Math.sin(flap));
      body.rotation.x = -0.367 * nap + 0.063 * air + gait.pitch * (1 - air);
      head.rotation.y =
        (mounted ? 0.047 : 0.218) * rest * Math.sin(1.61 * t) + gait.shoulders * 0.38 * (1 - air);
      head.rotation.z = (0.134 - stage * 0.029) * rest * Math.cos(t * 1.78);
      head.rotation.x =
        0.275 * nap +
        0.041 * breath -
        0.56 * gait.pitch * (1 - air) +
        0.042 * moving * Math.sin(phase * 2 - 0.67) -
        0.078 * air;
      eyes.scale.y = 1 - 0.97 * Math.max(0, 1 - Math.abs(((t + 0.42) % 3.91) - 1.566) / 0.084);
      const wag = dragon ? 2.22 : 6.4;
      tail.rotation.y =
        (dragon ? 0.265 * (1 - 0.65 * glide) : 0.531 - 0.33 * moving) * Math.sin(wag * t) +
        gait.tail * 1.38 * (1 - air);
      tail.rotation.x =
        (dragon ? 0.161 : kind === "shiba" ? [-0.52, -0.21, 0.07, 0.308][stage]! : -0.11) +
        0.128 * (1 - 0.62 * glide) * Math.sin(t * 3) -
        moving * (dragon ? 0.218 : 0.323) +
        nap * 0.34 +
        moving * 0.124 * Math.sin(phase - 0.724);
      tip.rotation.y = gait.tip * (1 - air) + 0.295 * (1 - 0.6 * glide) * Math.sin(t * wag - 0.774);
      tip.rotation.x =
        moving * 0.148 * Math.sin(phase - 1.43) +
        0.135 * Math.sin(t * 3 - 1.051) +
        air * (0.16 - 0.13 * glide);
      const p = trick?.progress ?? 0,
        hold = trickHold(p);
      if (trick?.id === "search") {
        head.rotation.x += hold * (0.75 + 0.08 * Math.sin(33 * p));
        head.rotation.y += 0.35 * hold * Math.cos(13 * p);
        body.rotation.x += 0.32 * hold;
      }
      if (trick?.id === "bark") head.rotation.x -= 0.48 * barkPulse(p);
      if (trick?.id === "playDead") eyes.scale.y *= 1 - 0.98 * hold;
      eyes.blink?.();
      if (trick?.id === "stand") head.rotation.x += 0.52 * hold;
      if (husky) {
        // Curl the head and tail toward the chest when rolling onto the back.
        const fold = (1 - Math.cos(spin)) / 2;
        head.position.y = neck - 0.21 * fold;
        head.rotation.x += 0.6 * fold;
        tail.rotation.x -= 0.64 * fold;
      }
      if (tongue) {
        const bark = trick?.id === "bark" ? barkPulse(p) : 0;
        tongue.rotation.x =
          0.09 * Math.sin(7 * t) + moving * 0.16 * Math.sin(2 * phase) - 0.39 * bark;
        tongue.scale.y = 1 + 0.15 * moving - 0.4 * bark;
      }
      for (const { thigh, paw, front, side, footY, z, place } of legs) {
        const { lift } = gait.paw(front, side);
        const down =
          y -
          z * Math.sin(body.rotation.x) -
          footY -
          (0.247 + 0.09 * gait.run) * height * lift * (1 - air);
        // Space the broader Husky pads apart during opposing strides.
        const stance = husky ? (front ? 0.032 : -0.038) : front ? 0.014 : -0.02;
        const forward = nap * (front ? 0.03 : 0.164) + stance;
        if (!trick) {
          place(gait, body.rotation.x, down, forward, 0, air, stroke?.legTuck);
          continue;
        }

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
        place(
          gait,
          body.rotation.x,
          down,
          forward,
          0,
          air,
          stroke?.legTuck,
          tuck * (front ? -1.31 : -0.95) - offer * 0.43,
        );
        thigh.rotation.x += tuck * (front ? 0.54 : 0.44) - offer * 1.11;

        paw.rotation.x += offer * (0.88 + 0.18 * Math.sin(26 * p)) + 0.38 * tuck;
      }
      if (husky && (roll || trick?.id === "playDead" || trick?.id === "stand")) {
        // Ground the ears, flank or back paws in the tilted rig. Subtract the
        // lift already applied by animatePet for playDead and stand.
        const lean = trick?.id === "playDead" ? root.rotation.z : 0;
        const pitch = trick?.id === "stand" ? root.rotation.x : 0;
        const upX = Math.sin(lean),
          upY = Math.cos(lean) * Math.cos(pitch),
          upZ = -Math.sin(pitch);
        const lift = -lowestPoint(pivot, upX, upY, upZ) - 0.22 * upX - 0.32 * upZ;
        pivot.position.set(lift * upX, lift * upY, lift * upZ);
      }
      poseWings?.(air, breath, stroke);
      showHeart(t, happy);
    },
  };
}
