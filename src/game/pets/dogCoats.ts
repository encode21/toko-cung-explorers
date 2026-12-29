// Stable indices are shared by purchase, catalog, companions and the multiplayer pose.
// The first colour in each breed is also its Pet House display.
export const breeds = ["doberman", "poodle", "samoyed"] as const;
export type DogBreed = (typeof breeds)[number];
export function isBreed(kind: string): kind is DogBreed {
  return breeds.some((b) => b === kind);
}
type Coat = { name: string; base: number; mark: number; accent: number };
const coat = (name: string, base: number, mark: number, accent = base): Coat => ({
  name,
  base,
  mark,
  accent,
});
const snow = 0xfffaf1;
export const dogCoats: Record<DogBreed, Coat[]> = {
  doberman: [
    coat("Luna Gray", 0x403c46, 0xa69696, 0x2e2936),
    coat("Midnight", 0x262735, 0x9094ab, 0x131725),
    coat("Sakura", 0xffd1dc, snow, 0xed8ba1),
    coat("Mint", 0x89e3bf, snow, 0x4cb49e),
    coat("Mahoni", 0x562f2d, 0xc57041, 0x361921),
    coat("Arang", 0x353236, 0x59413c),
    coat("Hitam Tembaga", 0x292331, 0xb25b32),
    coat("Karamel", 0xce8143, 0xffd299),
    coat("Sage", 0x6a8b82, 0xebf6df),
    coat("Lavender", 0xdab8ee, snow),
    coat("Perak", 0xb8b9c3, snow),
    coat("Mutiara", 0xf4e3d2, snow),
    coat("Cokelat", 0x6d453b, 0xc99973),
    coat("Persik", 0xffb59b, 0xffe9d3),
    coat("Hitam", 0x22202a, 0x534657),
    coat("Biru Baja", 0x576882, 0xb39984),
    coat("Oniks", 0x292e3b, 0xf09747),
    coat("Madu", 0xf6ab4b, 0xffefd1),
    coat("Tuxedo", 0x303744, snow),
    coat("Batu Bara", 0x534454, 0xab7070),
  ],
  poodle: [
    coat("Putih", 0xfffdf7, 0xeee8e2, 0xfffbf5),
    coat("Permen", 0xffc5cf, 0xf598b0, 0xffdae6),
    coat("Persik", 0xffd288, 0xf0a780, 0xfff0c2),
    coat("Anggrek", 0xfceafd, 0xe796d6, 0xeea2e8),
    coat("Pistachio", 0xbcd979, 0x76b686, 0x8dce9c),
    coat("Aprikot", 0xf4c495, 0xd78e5b, 0xf8c183),
    coat("Moka", 0xb2764a, 0x844633, 0xfad9b8),
    coat("Panda", 0x363444, 0x1e2030, snow),
    coat("Matcha", 0xdaf3bd, 0x93cd7a, 0xabdf91),
    coat("Cokelat Tua", 0x53372c, 0x3c2a25, 0x705344),
    coat("Susu", 0xfbf8ed, 0xeed6bc, 0xe8d8cc),
    coat("Kopi Susu", snow, 0xba865b, 0xaa744e),
    coat("Abu", 0x989ca8, 0x6d7486, 0xafb0b7),
    coat("Krem", 0xfce4bc, 0xdebf9d, 0xffedce),
    coat("Awan", snow, 0x9fc8ea, 0xc5e8f5),
    coat("Kayu Manis", 0x99613b, 0x753f27, 0xa87046),
    coat("Karamel", 0xce905c, 0xb5764c, 0xe8ac70),
    coat("Champagne", 0xffe4a2, 0xe2b570, 0xffefbb),
    coat("Salju", 0xf4f7ff, 0xd9deef, 0xffffff),
    coat("Hitam", 0x2c293a, 0x211d28, 0x413c4b),
  ],
  samoyed: [
    coat("Blue Merle", 0x606472, snow, 0x3b404f),
    coat("Senja", 0x343852, 0xe0e2ff, 0x20213a),
    coat("Obsidian", 0x353341, 0x68697a, 0x241e2c),
    coat("Madu", 0xf1c894, snow, 0xd4965d),
    coat("Salju", snow, 0xffffff, 0xe1dedb),
    coat("Krem", 0xffe4ba, snow, 0xf0c495),
    coat("Mint", 0xb2ebcf, snow, 0x69cbb3),
    coat("Vanila", 0xffeda5, snow, 0xf5c565),
    coat("Cokelat Merle", 0x74433c, snow, 0x482a30),
    coat("Bunga", 0xf2adbd, snow, 0xcf789b),
    coat("Mutiara", 0xefe9ed, snow, 0xd8d1db),
    coat("Biskuit", 0xeac091, snow, 0xad6b4a),
    coat("Es", 0xe2f1fb, snow, 0xa7bfd5),
    coat("Merah", 0xb27149, snow, 0x874032),
    coat("Silver Merle", 0xb0b0b7, snow, 0x757783),
    coat("Latte", 0xab9487, snow, 0x75534b),
    coat("Panda", 0x34303a, snow, 0x241e2b),
    coat("Hitam", 0x2f3037, 0x3e4149, 0x1b1623),
    coat("Abu", 0x92939e, 0xbfc1ca, 0x686b7b),
    coat("Emas", 0xf4c982, 0xffe7b2, 0xca8747),
  ],
};
export const dogCoat = (kind: DogBreed, index = 0) => dogCoats[kind][index] ?? dogCoats[kind][0]!;
