import type { AssetPart, Finish, Shape } from "@/game/assets/parts";

type Vec3 = AssetPart["p"];
type Rotation = Pick<AssetPart, "rx" | "ry" | "rz">;

// In metres, with the base at y=0 and front facing +Z. Wall mounts touch z=-depth/2.
// The catalogue renderer uses these same parts, including their local rotations.
export function part(
  p: Vec3,
  s: Vec3,
  color: string,
  finish: Finish = "wood",
  shape: Shape = "bevel",
  rotation?: Rotation,
): AssetPart {
  return { p, s, color, finish, shape, ...rotation };
}
