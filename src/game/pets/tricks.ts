import { MathUtils } from "three";
import type { CatPose } from "./cat-rig";
import type { companionRig } from "./companion";
import { isCat } from "./catCoats";
import { isBreed } from "./dogCoats";
import type { PetKind } from "./model";

export const tricks = {
  come: ["Kemarilah", 1.85],
  search: ["Cari", 2.3],
  sit: ["Duduk", 2.2],
  jump: ["Lompat", 1.24],
  playDead: ["Dor!", 2.24],
  spin: ["Berputar", 1.56],
  stand: ["Berdiri", 1.96],
  roll: ["Berguling", 1.1],
  paw: ["Tangan", 2.08],
  bark: ["Gonggong", 1.52],
  look: ["Lihat sini", 2.28],
  hover: ["Melayang", 2.8],
  glide: ["Meluncur", 2.4],
} as const;
export type PetTrick = keyof typeof tricks;
export type TrickPlay = { id: PetTrick; started: number };
export type TrickFrame = { id: PetTrick; progress: number };

const commands = Object.keys(tricks) as PetTrick[];
const dogTricks = commands.filter((id) => id !== "look" && id !== "hover" && id !== "glide");
const catTricks: PetTrick[] = [
  "come",
  "sit",
  "jump",
  "playDead",
  "look",
  "search",
  "spin",
  "stand",
  "roll",
  "paw",
];
const nilaTricks: PetTrick[] = [
  ...catTricks.filter((id) => id !== "stand" && id !== "paw"),
  "hover",
  "glide",
];
export function tricksFor(kind: PetKind): PetTrick[] {
  if (kind === "nila") return nilaTricks;
  if (isCat(kind)) return catTricks;
  if (isBreed(kind) || kind === "husky" || kind === "shiba") return dogTricks;
  const paws = kind === "naga";
  return dogTricks.filter(
    (id) =>
      id !== "bark" &&
      (paws || (id !== "paw" && id !== "playDead" && id !== "stand" && id !== "search")) &&
      (kind !== "naga_merah" || id !== "sit"),
  );
}

export function trickFrame(play: TrickPlay | null, now: number): TrickFrame | undefined {
  if (!play) return;
  const progress = (now - play.started) / (1000 * tricks[play.id][1]);
  return progress >= 0 && progress < 1 ? { id: play.id, progress } : undefined;
}

const ease = MathUtils.smoothstep;
export function trickHold(p: number) {
  return ease(p, 0, 0.25) * (1 - ease(p, 0.72, 1));
}
export const barkBeats = [0.355, 0.68] as const;
export function barkPulse(p: number) {
  const pulse = (at: number) => 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.abs(p - at) * 4.6));
  return pulse(barkBeats[0]) + pulse(barkBeats[1]);
}

// Pose the same rig in the modal and in the world. Parents set the unmodified position
// each frame so a cancelled trick cannot leave a pet tipped over or above the ground.
export function animatePet(
  rig: ReturnType<typeof companionRig>,
  t: number,
  dt: number,
  yaw: number,
  idle: CatPose,
  frame?: TrickFrame,
  flight = false,
) {
  const root = rig.root;
  root.rotation.set(0, yaw, 0, "YXZ");
  if (!frame) return rig.animate(t, dt, idle, flight);
  const { id, progress: p } = frame,
    amount = trickHold(p),
    size = root.scale.x;
  const pose: CatPose = { ...idle, happy: Infinity, trick: frame };
  switch (id) {
    case "come": {
      // A short eager run-up and a hop of recognition.
      const distance = 0.26 * Math.sin(p * Math.PI) ** 2;
      pose.speed = amount * 1.65 * size;
      root.translateZ(distance * size);
      root.position.y += 0.14 * size * Math.sin(Math.PI * ease(p, 0.37, 0.75));
      break;
    }
    case "glide":
      root.translateZ(0.35 * size * Math.sin(p * Math.PI) ** 2);
      break;
    case "search":
      root.rotation.y += 0.62 * amount * Math.sin(p * Math.PI * 3);
      break;
    case "sit":
    case "paw":
      pose.sit = amount;
      break;
    case "jump":
    case "spin": {
      // Authored jumps already include vertical movement.
      if (id === "jump" && root.userData["jumpClip"]) break;
      const u = MathUtils.clamp((p - 0.14) / 0.67, 0, 1);
      const lift = 4 * u * (1 - u);
      root.position.y += size * lift * (id === "jump" ? 0.59 : 0.31);
      root.rotation.x = 0.24 * lift * (2 * u - 1);
      if (id === "spin") root.rotation.y += 2 * Math.PI * ease(p, 0.07, 0.91);
      else
        pose.sit =
          0.4 * (Math.sin(Math.PI * ease(p, 0, 0.16)) + Math.sin(Math.PI * ease(p, 0.78, 1)));
      break;
    }
    case "playDead": {
      // Cats roll onto their backs around the spine inside the rig.
      if (root.userData["feline"]) break;
      const a = 1.58 * amount;
      root.rotation.z = a;
      root.position.y += size * 0.22 * Math.sin(a);
      const side = size * 0.4 * Math.sin(a);
      root.position.x += side * Math.cos(yaw);
      root.position.z -= side * Math.sin(yaw);
      break;
    }
    case "stand": {
      if (root.userData["rearFromHips"]) break;
      const a = 0.96 * amount;
      root.rotation.x = -a;
      root.position.y += 0.32 * size * Math.sin(a);
      const retreat = 0.32 * size * (1 - Math.cos(a));
      root.position.x -= Math.sin(yaw) * retreat;
      root.position.z -= Math.cos(yaw) * retreat;
      break;
    }
    case "roll":
      pose.roll = p;
      break;
    case "bark":
      root.rotation.x = -0.067 * barkPulse(p);
      root.position.y += size * 0.023 * barkPulse(p);
      break;
  }
  rig.animate(t, dt, pose);
}
