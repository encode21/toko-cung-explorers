import { create } from "zustand";
import { worldRequest } from "@/services/world/client";

/** Passport stamps earned by visiting a place, keyed to the map destination they mark. */
export const PLACE_STAMPS: Record<string, { name: string; destination: string }> = {
  monas: { name: "Monas", destination: "venue-monas" },
  gbk: { name: "GBK", destination: "venue-gbk" },
  ragunan: { name: "Ragunan", destination: "venue-ragunan" },
  pasar: { name: "Pasar Cung", destination: "venue-market" },
  beach: { name: "Pantai Cung", destination: "venue-beach" },
  penanjakan: { name: "Penanjakan 1", destination: "venue-bromo" },
  airport: { name: "Bandara", destination: "venue-airport" },
  "tour-mas": { name: "Gunung Mas", destination: "venue-touring" },
  "tour-tea": { name: "Ciwidey", destination: "venue-touring" },
  "tour-lake": { name: "Situ Patenggang", destination: "venue-touring" },
  "tour-pass": { name: "Gardu Pandang Batu", destination: "venue-touring" },
  "tour-bay": { name: "Teluk Selatan", destination: "venue-touring" },
  "tour-malang": { name: "Alun-Alun Malang", destination: "venue-touring" },
};

/** Earned stamp codes; null until the passport has been read once.
 * shortcut: not cleared on account switch in the same tab; clear it if account switching lands. */
export const usePlaceStamps = create<{ earned: string[] | null; offered: string[] }>(() => ({
  earned: null,
  offered: [],
}));

export function rememberStamps(stamps: { code: string; count: number; target: number }[]) {
  usePlaceStamps.setState({
    earned: stamps.filter((s) => s.count >= s.target).map((s) => s.code),
    // An older server may not offer every place stamp yet; never promise one it cannot award.
    offered: stamps.map((s) => s.code),
  });
}

export function addStamp(code: string) {
  const earned = usePlaceStamps.getState().earned;
  if (earned && !earned.includes(code)) usePlaceStamps.setState({ earned: [...earned, code] });
}

let loading = false;
export async function loadPlaceStamps() {
  if (loading || usePlaceStamps.getState().earned) return;
  loading = true;
  try {
    rememberStamps(
      (
        await worldRequest<{ stamps: { code: string; count: number; target: number }[] }>(
          "adventure",
          { action: "read" },
        )
      ).stamps,
    );
  } catch {
    // Guests and offline play simply show no stamp hints.
  } finally {
    loading = false;
  }
}

/** Map destinations whose place stamp is still missing. */
export function unstampedDestinations(earned: string[] | null, offered: string[]) {
  if (!earned) return new Set<string>();
  return new Set(
    Object.entries(PLACE_STAMPS)
      .filter(([code]) => offered.includes(code) && !earned.includes(code))
      .map(([, p]) => p.destination),
  );
}
