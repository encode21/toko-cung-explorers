import type { LoaderArt } from "./travel-loader.ts";

type Photo = { file: string; alt: string };
const photo = (file: string, alt: string): Photo => ({ file: `/assets/travel/${file}.webp`, alt });

const CITY = photo("kota", "Monas dan taman kota yang bersalju");
const places: Partial<Record<LoaderArt, Photo>> = {
  kota: CITY,
  sword: photo("kaldera", "Koko Cung di Gua Kaldera"),
  gun: photo("cawang", "Koko Cung di depan Markas Cawang"),
  gang: photo("gang", "Koko Cung di gang kampung"),
  warung: photo("warung", "Koko Cung di depan warung"),
  garasi: photo("garasi", "Koko Cung di garasi"),
  grosir: photo("grosir", "Koko Cung di depan Toko Cung"),
  klub: photo("klub", "Lantai dansa Cung Underground"),
  misi: photo("misi", "Koko Cung di Principal Dungeon"),
  showroom: photo("showroom", "Koko Cung di Cung Motor"),
  bandara: photo("bandara", "Koko Cung di Bandara Soekarno-Hatta"),
  seribu: photo("seribu", "Dermaga dan resor di Kepulauan Seribu"),
  mandalika: photo("mandalika", "Koko Cung di Sirkuit Mandalika"),
  bromo: photo("bromo", "Pura Luhur Poten di lautan pasir Bromo"),
  gunung: photo("gunung", "Air terjun Gunung Cung"),
};
const rooms: Record<string, Photo> = {
  cinema: photo("cinema", "Koko Cung di lobi Bioskop Cung"),
  arcade: photo("arcade", "Koko Cung di antara mesin Cung Arcade"),
  bowling: photo("bowling", "Koko Cung di lintasan Cung Bowling"),
  pets: photo("pets", "Atrium Cung Pet House"),
  niaga: photo("niaga", "Koko Cung di Cung Niaga"),
  ragunan: photo("ragunan", "Koko Cung di Ragunan"),
  tennis: photo("tennis", "Koko Cung di lapangan tenis GBK"),
  gbk: photo("gbk", "Koko Cung di Stadion Utama GBK"),
  basketball: photo("basketball", "Koko Cung di Hall Basket GBK"),
  istora: photo("istora", "Koko Cung di Istora Senayan"),
  akuatik: photo("akuatik", "Koko Cung di Stadion Akuatik GBK"),
  madya: photo("madya", "Koko Cung di Stadion Madya GBK"),
};
const PADEL = photo("padel", "Koko Cung di lapangan padel");

/** The postcard shows where the player is heading. `key` is the scene key, once it is known. */
export function travelPhoto(art: LoaderArt, key = ""): Photo {
  const room = rooms[key.split("/").pop()!];
  if (room && (art === "venue" || art === "showroom")) return room;
  if (art === "venue") return key.includes("/hall/") ? CITY : PADEL;
  return places[art] ?? CITY;
}
/** The two trips players make most often are ready before the first one. */
export const COMMON_PHOTOS = [CITY.file, places.gang!.file];
