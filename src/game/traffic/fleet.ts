/** Stable IDs and distances along the same roads for host, followers and late joiners. */
export const AMBIENT_FLEET = [
  { id: "city-loop", lane: 0, offset: 260, variant: "city-car", color: "#d7604b" },
  { id: "city-mpv", lane: 0, offset: 380, variant: "family-mpv", color: "#eeeae4" },
  { id: "city-north", lane: 1, offset: 240, variant: "sedan", color: "#547faa" },
  { id: "city-west", lane: 1, offset: 100, variant: "angkot", color: "#399481" },
  { id: "city-east", lane: 2, offset: 180, variant: "double-cabin", color: "#c1c5c8" },
  { id: "city-sport", lane: 2, offset: 340, variant: "sport", color: "#e4ab47" },
  { id: "city-ring", lane: 3, offset: 20, variant: "city-car", color: "#7fbfc7" },
  { id: "city-market", lane: 3, offset: 240, variant: "family-mpv", color: "#596375" },
] as const;
export const VEHICLE_IDS: readonly string[] = [...AMBIENT_FLEET.map((v) => v.id), "delivery"];
