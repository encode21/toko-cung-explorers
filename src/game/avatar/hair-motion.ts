import * as T from "three";
import { HAIR_GRADIENTS } from "../../identity/avatar.ts";
import type { RenderTier } from "../engine/quality.ts";
import type { GraphicsQuality } from "../../state/game-settings.ts";

// Phones run at 30 fps even when the GPU has headroom. Only upgrade nearby hair,
// leaving the global mobile budget (resolution, lights, environment) untouched.
export function hairTier(
  graphics: GraphicsQuality,
  budget: { tier: RenderTier; fps: number; sharp: boolean },
  capped: boolean,
  capable: boolean,
  distanceSq: number,
): RenderTier {
  if (distanceSq > 14 ** 2 || graphics === "LOW") return "LOW";
  let level = graphics === "AUTO" ? budget.tier : graphics;
  if (graphics === "AUTO" && capped) {
    if (!budget.sharp || budget.fps < 27) return "LOW";
    level = capable && budget.fps >= 29 ? "HIGH" : "MEDIUM";
  }
  return level === "HIGH" && distanceSq > 8 ** 2 ? "MEDIUM" : level;
}

// One shared grayscale texture for regular tints and a finite set of optional
// dye maps. Bake the edge shadows and broken glints once, off the frame loop.
const maps = new Map<string, T.DataTexture>();
function hairGrain(color: string) {
  const dye = HAIR_GRADIENTS[color];
  const key = dye ? color : "plain";
  const cached = maps.get(key);
  if (cached) return cached;
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const base = new T.Color(dye ? color : "#ffffff").convertLinearToSRGB();
  const tip = new T.Color(dye?.tip ?? "#ffffff").convertLinearToSRGB();
  const tint = new T.Color();
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1) + 0.012 * Math.sin(6 * t + x * 0.031),
        edge = Math.abs(u - 0.5);
      const sheen = Math.exp(-(((u - 0.46) / 0.17) ** 2));
      const fiber = Math.sin(111 * u) + 0.7 * Math.cos(184 * u) + 0.5 * Math.sin(262 * u);
      const band = t - 0.406 - 0.051 * Math.sin(10 * u) - 0.008 * fiber;
      const glint = Math.exp(-(band ** 2) / 0.0016) * (0.22 + 0.78 * Math.cos(26 * u) ** 6);
      const streak =
        0.8 + 0.16 * sheen + 0.014 * fiber - 0.26 * T.MathUtils.smoothstep(edge, 0.12, 0.265);
      const fade = T.MathUtils.smoothstep(
        t + 0.018 * fiber + 0.073 * Math.sin(u * 16),
        0.455,
        0.95,
      );
      tint
        .copy(base)
        .lerp(tip, fade)
        .multiplyScalar(streak * (0.84 + 0.16 * Math.sin(Math.PI * t)));
      tint.addScalar(
        (dye ? 0.245 : 0.16) * glint + 0.095 * sheen * Math.exp((-band * band) / 0.018),
      );
      const i = 4 * (y * size + x);
      pixels[i] = Math.min(255, 255 * tint.r);
      pixels[i + 1] = Math.min(255, 255 * tint.g);
      pixels[i + 2] = Math.min(255, 255 * tint.b);
      pixels[i + 3] = 255;
    }
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  maps.set(key, texture);
  return texture;
}

export function applyHairColor(
  material: T.MeshStandardMaterial,
  shade: string,
  silhouette: boolean,
) {
  if (!material.map) material.needsUpdate = true;
  material.map = hairGrain(silhouette ? "" : shade);
  if (silhouette) return;
  // Dye textures contain the two authored colors. Plain hair takes its tint from the profile.
  material.color.set(HAIR_GRADIENTS[shade] ? "#ffffff" : shade).multiplyScalar(1.4);
  material.emissive.set(shade).multiplyScalar(0.1);
}

export function createHairMotion(head: T.Object3D) {
  const orientation = new T.Quaternion(),
    previous = new T.Quaternion();
  let locks: T.Mesh | undefined, wisps: T.Mesh | undefined;
  let time = 0,
    swing = 0,
    velocity = 0,
    trail = 0,
    active = false;
  return {
    select(style: string, hat: boolean) {
      const name = (hat ? "HairHat_" : "HairLocks_") + style;
      locks = head.getObjectByName(name) as T.Mesh | undefined;
      wisps = head.getObjectByName(name + "_Wisps") as T.Mesh | undefined;
      if (wisps) wisps.visible = false;
      active = false;
    },
    update(dt: number, speed: number, tier: RenderTier) {
      const weights = locks?.morphTargetInfluences;
      if (!weights) return;
      if (tier === "LOW") {
        if (active) {
          weights.fill(0);
          if (wisps) wisps.visible = false;
          active = false;
        }
        return;
      }
      head.getWorldQuaternion(orientation);
      if (!active) {
        previous.copy(orientation);
        swing = velocity = trail = 0;
        active = true;
      }
      time += dt;
      const turn = previous.invert().multiply(orientation);
      const yaw = T.MathUtils.clamp((2 * turn.y * Math.sign(turn.w)) / Math.max(dt, 0.001), -6, 6);
      previous.copy(orientation);
      const run = T.MathUtils.clamp(speed / 7.4, 0, 1);
      const breeze = Math.sin(time * 2.8) * 0.105 + Math.sin(time * 10.8) * run * 0.27;
      // Analytic damped spring. Head turns pull tips behind the roots, then settle.
      const target = breeze + yaw * 0.143;
      const offset = swing - target;
      const decay = Math.exp(-8 * dt);
      const sin = Math.sin(12 * dt),
        cos = Math.cos(12 * dt);
      swing = target + decay * (offset * cos + ((velocity + 8 * offset) * sin) / 12);
      velocity = decay * (velocity * cos - ((8 * velocity + 208 * offset) * sin) / 12);
      trail = T.MathUtils.damp(trail, run * (0.8 + 0.17 * Math.sin(time * 21)), 9, dt);
      weights[0] = T.MathUtils.clamp(swing, -1, 1);
      weights[1] = trail;
      if (wisps) {
        wisps.visible = tier === "HIGH";
        if (wisps.visible) {
          const fine = wisps.morphTargetInfluences!;
          fine[0] = weights[0] + 0.16 * Math.sin(time * 5.4);
          fine[1] = trail + 0.08 * Math.cos(time * 6.1);
        }
      }
    },
  };
}
