import type { AssetPart, Finish } from "@/game/assets/parts";
import { part } from "./decor-part";

export const porcelain = "#fffaf1";
export const chrome = "#c5d3da";
export const steel = "#778998";
export const brass = "#e5b059";
export const oak = "#bf7950";
export const water = "#81e3ed";
export const sides = [-1, 1];
export const front = { rx: Math.PI / 2 };
export const across = { rz: Math.PI / 2 };

export function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  finish: Finish = "plastic",
) {
  return part([x, y, z], [w, h, d], c, finish, "box");
}

// Coordinates mark the foot of the tap. The spout reaches towards the user.
export function tap(x: number, y: number, z: number, c = chrome): AssetPart[] {
  return [
    part([x, y + 0.016, z], [0.083, 0.032, 0.083], c, "metal", "cylinder"),
    part([x, y + 0.107, z], [0.038, 0.214, 0.038], c, "metal", "cylinder"),
    part([x, y + 0.208, z + 0.088], [0.2, 0.2, 0.27], c, "metal", "arch", { ry: Math.PI / 2 }),
    part([x, y + 0.183, z + 0.176], [0.044, 0.065, 0.044], c, "metal", "cylinder"),
    part([x, y + 0.149, z + 0.176], [0.037, 0.011, 0.037], steel, "metal", "cylinder"),
    part([x + 0.036, y + 0.094, z], [0.069, 0.027, 0.027], c, "metal", "cylinder", across),
    part([x + 0.071, y + 0.124, z], [0.023, 0.084, 0.031], c, "metal"),
  ];
}

export function roll(x: number, y: number, z: number, c: string, band?: string): AssetPart[] {
  return [
    part([x, y, z], [0.126, 0.292, 0.126], c, "fabric", "cylinder", front),
    part([x, y, z + 0.147], [0.084, 0.084, 0.05], "#d7c7b2", "fabric", "rim"),
    part([x, y, z + 0.148], [0.035, 0.035, 0.021], "#b6a994", "fabric", "ring"),
    ...(band
      ? [part([x, y, z + 0.005], [0.132, 0.055, 0.132], band, "fabric", "cylinder", front)]
      : []),
  ];
}

export function vase(x: number, y: number, z: number, c: string, bloom?: string): AssetPart[] {
  return [
    part([x, y + 0.068, z], [0.116, 0.136, 0.116], c, "paint", "taper"),
    part([x, y + 0.13, z], [0.127, 0.024, 0.127], c, "paint", "cylinder"),
    part([x, y + 0.182, z], [0.018, 0.106, 0.018], "#608e57", "plastic", "cylinder"),
    ...sides.map((s) =>
      part(
        [x + 0.044 * s, y + 0.199, z],
        [0.062, 0.13, 0.045],
        s > 0 ? "#58936b" : "#83ba67",
        "plastic",
        "sphere",
        { rz: -s * 0.76 },
      ),
    ),
    ...(bloom
      ? [
          part([x, y + 0.251, z], [0.103, 0.095, 0.104], bloom, "plastic", "sphere"),
          part([x, y + 0.254, z + 0.048], [0.045, 0.041, 0.024], "#ffdb62", "plastic", "sphere"),
        ]
      : [part([x, y + 0.223, z], [0.058, 0.14, 0.06], "#519664", "plastic", "sphere")]),
  ];
}
