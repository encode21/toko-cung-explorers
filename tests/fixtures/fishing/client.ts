// Only transport is mocked. PHP tests exercise authoritative persistence/odds separately.
const rods = [
  {
    id: "bamboo",
    tier: "Basic",
    rareChance: 20,
    rareBonus: 0,
    name: "Pancing Bambu",
    detail: "Santai · waktu tarik 3 detik",
    window: 3000,
  },
  {
    id: "river",
    tier: "Basic",
    rareChance: 20,
    rareBonus: 0,
    name: "Pancing Sungai",
    detail: "Cepat · waktu tarik 2 detik",
    window: 2000,
  },
];
const fish = [
  { id: "wader", name: "Wader Madu", tier: "Basic", minCm: 8, maxCm: 18 },
  { id: "nila", name: "Nila Pita", tier: "Basic", minCm: 14, maxCm: 30 },
  { id: "perch", name: "Perch Mint", tier: "Uncommon", minCm: 18, maxCm: 38 },
  { id: "koi", name: "Koi Senja", tier: "Rare", minCm: 26, maxCm: 60 },
  { id: "arwana", name: "Arwana Aurora", tier: "Epic", minCm: 48, maxCm: 85 },
  { id: "naga", name: "Naga Danau", tier: "Legendary", minCm: 80, maxCm: 130 },
  { id: "gupi", name: "Gupi Batik", tier: "Uncommon", minCm: 6, maxCm: 12 },
  { id: "maskoki", name: "Maskoki Merah", tier: "Uncommon", minCm: 12, maxCm: 24 },
  { id: "cupang", name: "Cupang Merak", tier: "Rare", minCm: 8, maxCm: 16 },
  { id: "diskus", name: "Diskus Jingga", tier: "Rare", minCm: 14, maxCm: 26 },
  { id: "lele", name: "Lele Ekor Merah", tier: "Rare", minCm: 45, maxCm: 95 },
  { id: "superred", name: "Arwana Super Red", tier: "Epic", minCm: 50, maxCm: 90 },
  { id: "tuna", name: "Tuna Sirip Kuning", tier: "Epic", minCm: 70, maxCm: 120 },
  { id: "todak", name: "Todak Perak", tier: "Epic", minCm: 80, maxCm: 130 },
  { id: "emas", name: "Ikan Mas Keramat", tier: "Legendary", minCm: 45, maxCm: 100 },
  { id: "palung", name: "Raja Palung", tier: "Legendary", minCm: 60, maxCm: 125 },
];
import type { FishingCast, FishCatch, FishingSnapshot } from "@/game/fishing/model";
type FixtureCast = FishingCast & { catch?: FishCatch; favorite?: boolean; caughtAt?: number };
type Fixture = { casts: Record<string, FixtureCast>; collection: FishingSnapshot["collection"] };
export async function fishingRequest(request: unknown) {
  const data = request as {
    action: string;
    favorite: boolean;
    castId: string;
    rodId: string;
    mode?: string;
    step: number;
    pulledAt: number;
    tapTimes?: number[];
  };
  const w = window as Window & {
    fishingBackend?: Fixture;
    fishingDelay?: number;
    loseFishingResponse?: boolean;
    rareFish?: boolean;
  };
  w.fishingBackend ??= { casts: {}, collection: [] };
  const db: Fixture = w.fishingBackend;
  const target: FishCatch = w.rareFish
    ? { fishId: "koi", tier: "Rare", sizeCm: 58.6 }
    : { fishId: "wader", tier: "Basic", sizeCm: 12.5 };
  await new Promise((r) => setTimeout(r, w.fishingDelay ?? 60));
  let cast = db.casts[data.castId] ?? null;
  if (data.action === "favorite") {
    if (!cast?.catch) throw Error("Ikan sudah tidak ada di tas.");
    cast.favorite = data.favorite;
    return { id: cast.id, favorite: cast.favorite };
  }
  if (data.action === "cast" && !cast) {
    const biteAt = Date.now() + 5200;
    const reelTarget = w.rareFish ? 6 : 4;
    const windowMs = rods.find((rod) => rod.id === data.rodId)?.window ?? 3000;
    cast = db.casts[data.castId] = {
      id: data.castId,
      rodId: data.rodId,
      status: "waiting",
      step: 0,
      ...(data.mode === "float"
        ? {
            shadow: { tier: target.tier, sizeCm: target.sizeCm, taps: 1, startAt: Date.now() },
            reelTarget,
          }
        : {}),
      biteAt,
      greenAt: Date.now() + 3000,
      tolerance: 100,
      expiresAt: biteAt + (data.mode === "float" ? windowMs + (reelTarget - 4) * 350 : 3000),
    };
  }
  if (cast?.status === "waiting" && data.action === "cancel") cast.status = "cancelled";
  if (cast?.status === "waiting" && data.action === "reel" && data.step === cast.step) {
    const taps = data.tapTimes ?? [];
    const hit = cast.shadow
      ? taps.length === cast.reelTarget &&
        taps.at(-1) === data.pulledAt &&
        taps.every(
          (time, i) =>
            Number.isInteger(time) &&
            time >= cast.biteAt &&
            time <= cast.expiresAt &&
            (i === 0 || time - taps[i - 1]! >= 70),
        )
      : Math.abs(data.pulledAt - cast.greenAt) <= cast.tolerance && Date.now() <= cast.expiresAt;
    if (!hit) cast.status = "missed";
    else if (cast.shadow || cast.step === 2) cast.status = "caught";
    else {
      cast.step++;
      cast.biteAt = Date.now() + 300;
      cast.greenAt = cast.biteAt + (cast.step === 1 ? 810 : 1050);
      cast.tolerance -= 12;
      cast.expiresAt = cast.biteAt + 2000 - cast.step * 200;
    }
    if (cast.status === "caught") {
      cast.caughtAt = Date.now();
      cast.catch = { ...target, proof: "test" };
      const old = db.collection.find((row) => row.fishId === target.fishId);
      if (old) old.count++;
      else
        db.collection.push({
          fishId: target.fishId,
          tier: target.tier,
          count: 1,
          bestCm: target.sizeCm,
          proof: "test",
        });
    }
    if (w.loseFishingResponse) {
      w.loseFishingResponse = false;
      throw Error("Respons terputus. Coba lagi.");
    }
  }
  return structuredClone({
    storage: "account",
    serverNow: Date.now(),
    rods,
    ownedRods: ["bamboo", "river"],
    fish,
    tiers: { Basic: 6000, Uncommon: 2500, Rare: 1000, Epic: 400, Legendary: 100 },
    collection: db.collection,
    inventory: Object.values(db.casts)
      .filter((c) => c.catch)
      .map((c) => ({
        ...c.catch,
        id: c.id,
        favorite: !!c.favorite,
        caughtAt: c.caughtAt,
      })),
    cast,
    catch: cast?.catch ?? null,
  });
}
