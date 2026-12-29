export type CatKind = "oyen" | "persia" | "kucing" | "nila";
export function isCat(kind: string): kind is CatKind {
  return kind === "oyen" || kind === "persia" || kind === "kucing" || kind === "nila";
}
// World models and their interaction markers share the same reduction.
// Eggs and the fixed-camera previews keep their original scale.
export const CAT_WORLD_SCALE = 0.68;

export type CatCoat = {
  name: string;
  pattern: "solid" | "siam" | "tabby" | "calico" | "tuxedo" | "bicolor" | "persia";
  base: number;
  mark: number;
  accent: number;
  eye: number;
  otherEye: number;
};

const snow = 0xfffdf7,
  green = 0x9fda35,
  gold = 0xffce2f,
  blue = 0x3fcaf7;
function coat(
  name: string,
  pattern: CatCoat["pattern"],
  base: number,
  mark: number,
  accent: number,
  eye: number,
  otherEye = eye,
): CatCoat {
  return { name, pattern, base, mark, accent, eye, otherEye };
}

// The egg's coat index is persisted on purchase and shared in multiplayer. Only append new coats.
export const catCoats: readonly CatCoat[] = [
  coat("Anggora Turki", "solid", 0xffffff, 0xffffff, 0xffffff, blue, gold),
  coat("Bombay", "solid", 0x272434, 0x272434, 0x272434, gold),
  coat("Biru Rusia", "solid", 0x71788c, 0x71788c, 0x71788c, green),
  coat("Siam", "siam", 0xfff7ec, 0x584040, 0xfff7ec, blue),
  coat("Tabby Perak", "tabby", 0xc8c8cf, 0x3b3441, snow, green),
  coat("Tabby Cokelat", "tabby", 0xe79352, 0x864029, snow, 0xe6b644),
  coat("Tabby Oranye", "tabby", 0xffb268, 0xef7936, snow, green),
  coat("Belang Tiga", "calico", snow, 0x322e37, 0xffa649, 0xb3cd69),
  coat("Tuksedo", "tuxedo", 0x2b2834, 0x2b2834, snow, gold),
  coat("Tabby Putih", "bicolor", 0x928476, 0x443736, snow, gold),
];
const oyen = coat("Oyen", "tabby", 0xffa03e, 0xd65c1f, snow, 0x6bcc90);
const persia = coat("Persia", "persia", 0xfff9ed, 0x855044, snow, 0x62daf7);
const nila = coat("Nila", "solid", 0x4e679d, 0x49eedc, snow, 0x29d5e2);
export function catCoat(kind: CatKind, index = 0): CatCoat {
  if (kind === "nila") return nila;
  if (kind === "oyen") return oyen;
  if (kind === "persia") return persia;
  return catCoats[index] ?? catCoats[0]!;
}
