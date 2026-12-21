export const DELIVERY_TEAMS = [
  ["npc-usep", "npc-ilham", "npc-pedestrian-1"],
  ["npc-ajo", "npc-burhan", "npc-irman"],
  ["npc-agus", "npc-rizko", "npc-ableh"],
] as const;

export function waitingSpot(team: number, member: number): [number, number, number] {
  return [10.6 + team * 2.9 + (member === 1 ? 0.85 : 0), 0, -1.2 + member * 1.9];
}

export const WORK_GREETINGS: Record<string, string> = {
  "npc-usep": "Halo! Tunggu aku balik ke toko, ya.",
  "npc-ilham": "Sebentar, tanganku penuh. Nanti kita lihat petanya!",
  "npc-pedestrian-1": "Hai! Habis angkut dus kita ngopi, ya.",
  "npc-ajo": "Pagi atau sore, yang penting semangat!",
  "npc-burhan": "Halo! Pelan-pelan dulu, ini ada telur.",
  "npc-irman": "Hai! Aku cek sekat dusnya dulu.",
  "npc-agus": "Ketemu lagi! Aku cek truk dulu, ya.",
  "npc-rizko": "Salam dari Radio Bak Belakang!",
  "npc-ableh": "Halo! Satu simpul lagi, beres!",
};
