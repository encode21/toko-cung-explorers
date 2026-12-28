import { DECK_Y, SERIBU_BOATS, SERIBU_DOCK } from "./model.ts";

export const SPEEDBOAT_ACCENT = "#e53857";
export const SPEEDBOAT_DOCKS = {
  city: {
    boarding: [-551.5, 0.2, -42],
    spawn: [-551.5, 1.08, -44.5],
    x: -553,
    z: -38,
    yaw: -Math.PI / 2,
  },
  seribu: {
    ...SERIBU_DOCK,
    x: SERIBU_DOCK.boarding[0] - 3.5,
    z: SERIBU_DOCK.boarding[2],
    yaw: 0,
  },
} as const;
export type SpeedboatPort = keyof typeof SPEEDBOAT_DOCKS;

// Short boarding radius on the crosswalk keeps the open-sea side available for fishing.
export type SpeedboatBerth = {
  boarding: readonly [number, number, number];
  accent: string;
  radius: number;
};
function mainBerth(port: SpeedboatPort): SpeedboatBerth {
  return { boarding: SPEEDBOAT_DOCKS[port].boarding, accent: SPEEDBOAT_ACCENT, radius: 2.25 };
}
export const SPEEDBOAT_BERTHS: Record<SpeedboatPort, SpeedboatBerth[]> = {
  city: [mainBerth("city")],
  seribu: [
    mainBerth("seribu"),
    ...SERIBU_BOATS.map(({ x, z, accent }) => ({
      boarding: [x, DECK_Y, z - 7] as const,
      accent,
      radius: 1.55,
    })),
  ],
};

// Keep casts off the hull, including the outboards and a little clearance for the line.
export function nearMooredSpeedboat(x: number, z: number) {
  const { city, seribu } = SPEEDBOAT_DOCKS;
  return (
    (Math.abs(x - city.x) < 5.3 && Math.abs(z - city.z) < 2.2) ||
    (Math.abs(x - seribu.x) < 2.2 && Math.abs(z - seribu.z) < 5.3)
  );
}
