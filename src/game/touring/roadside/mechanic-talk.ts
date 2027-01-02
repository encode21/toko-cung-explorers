import { useRoadside } from "./store";

const CHAT = [
  "Ban udah tipis tuh, Mas. Jangan ngebut ya.",
  "Di sini sering paku. Entah siapa yang nebar.",
  "Dari Jakarta? Jauh juga mainnya.",
  "Kopi di warung sebelah enak, coba deh.",
  "Kemarin ada rombongan moge lewat, rame banget.",
  "Kalau hujan hati-hati, tikungan depan licin.",
  "Saya buka dari subuh, tutup kalau ngantuk.",
  "Tekanan angin dicek sebelum nanjak, ya.",
  "Motor bebek paling bandel, tambal terus jalan lagi.",
  "Mau ke Bromo? Bawa jaket, dingin!",
  "Anak saya juga pengin touring kayak gini.",
  "Kalau ketemu sapi, jangan diklakson.",
];
const WORK = [
  ["Wah, pakunya masih nancep nih.", "Dicabut dulu, pelan-pelan.", "Ditambal biar rapet."],
  ["Yang ini juga kena, sabar ya.", "Gosok dulu biar lengket.", "Tinggal dipompa."],
] as const;

export const say = (shop: string, text: string, seconds = 4) =>
  useRoadside.setState({ chat: { shop, text, until: performance.now() + seconds * 1000 } });
/** `part` runs from 0 to 1 at one wheel. */
export const workLine = (tyre: number, part: number) =>
  WORK[tyre % 2]![Math.min(2, Math.floor(part * 3))]!;
let last = -1;
export function askMechanic(shop: string) {
  // Never the same line twice in a row.
  last = (last + 1 + Math.floor(Math.random() * (CHAT.length - 1))) % CHAT.length;
  say(shop, CHAT[last]!);
}
