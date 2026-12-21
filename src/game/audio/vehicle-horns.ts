import type { RideModel } from "../vehicles/model";

// Fundamental tones (Hz), resonance (Hz) and length (seconds). A single
// diaphragm gives scooters a short beep, paired trumpets carry the larger cars.
type Horn = [tones: number[], resonance: number, duration: number];
export const HORNS: Record<RideModel, Horn> = {
  motorcycle: [[535], 1610, 0.19],
  scooter: [[470], 1410, 0.24],
  "sport-bike": [[425], 1250, 0.26],
  "cung-eclipse": [[415, 520], 1650, 0.22],
  "city-car": [[505], 1000, 0.25],
  sedan: [[410, 510], 1340, 0.27],
  "baja-ev": [[395, 485], 1180, 0.31],
  "family-mpv": [[360, 445], 960, 0.34],
  "luxury-van": [[330, 410], 820, 0.38],
  sport: [[375, 470], 1480, 0.29],
  "cung-supra": [[390, 490], 1510, 0.26],
  "cung-nsx": [[424, 530], 1380, 0.27],
  "cung-eclipse-gsx": [[398, 505], 1260, 0.25],
  "cung-rx7": [[440, 550], 1300, 0.25],
  "cung-taycan": [[385, 480], 1120, 0.28],
  "cung-mini": [[420, 525], 1390, 0.26],
  "cung-m4-csl": [[400, 500], 1060, 0.32],
  "cung-velocity": [[455, 572], 1450, 0.24],
  "cung-raptor": [[285, 355], 810, 0.38],
  "cung-imperial": [[310, 390], 710, 0.4],
  viar: [[480], 1820, 0.21],
  pickup: [[340, 415], 1110, 0.31],
  truck: [[220, 275], 650, 0.42],
  "double-cabin": [[300, 375], 915, 0.36],
  "bromo-jeep": [[325, 395], 1060, 0.35],
  bajaj: [[565], 1720, 0.17],
  angkot: [[365], 1190, 0.32],
  jeepney: [[270, 340], 920, 0.4],
  car: [[349, 440], 900, 0.32],
  mpv: [[355, 428], 1030, 0.35],
  convertible: [[430, 540], 1230, 0.28],
};

export function hornModel(model: unknown, bike: unknown): RideModel {
  return typeof model === "string" && Object.hasOwn(HORNS, model)
    ? (model as RideModel)
    : bike === true
      ? "motorcycle"
      : "car";
}
