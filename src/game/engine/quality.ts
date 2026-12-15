/**
 * Deteksi perangkat berdaya rendah (ponsel/tablet) satu kali saat modul dimuat.
 * Dipakai untuk menurunkan beban render: shadow, resolusi, lampu, dan detail dunia.
 */
function detectLowQuality() {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  // Some embedded WebViews (app World) misreport `pointer: coarse`, so touch/mobile UA counts too.
  const coarse =
    window.matchMedia("(pointer: coarse)").matches ||
    nav.maxTouchPoints > 0 ||
    /Android|iPhone|iPad|iPod/i.test(nav.userAgent);
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 820;
  const fewCores = (nav.hardwareConcurrency ?? 8) <= 6;
  const lowMemory = (nav.deviceMemory ?? 8) <= 4;
  return (coarse && smallScreen) || (coarse && (fewCores || lowMemory));
}

export const LOW_QUALITY = detectLowQuality();

export type RenderTier = "LOW" | "MEDIUM" | "HIGH";

/** Single gate for Canvas/physics/shadow features driven by adaptive tier. */
export function budgetIsLow(tier: RenderTier) {
  return tier === "LOW";
}

/** Hard shadows only; smaller maps on MEDIUM to cut fill-rate. */
export function shadowMapSize(tier: RenderTier) {
  return tier === "HIGH" ? 1024 : 512;
}

/**
 * Canvas owns pixel ratio so a parent render cannot undo the adaptive tier.
 * LOW keeps 1.25: at 1 a 2–3× phone screen (no MSAA on low devices) looked blurry and jagged.
 * Shadows, Environment and draw distance stay cut on LOW, so the extra fill-rate is the only cost.
 */
export function renderDpr(tier: RenderTier, sharp = true): [number, number] {
  return [0, tier === "HIGH" ? 1.5 : tier === "LOW" && !sharp ? 1 : 1.25];
}

/** The larger mountain needs a distant sea horizon; city draw distance stays compact. */
export function outdoorViewDistance(mountain: boolean, low: boolean) {
  return mountain
    ? { far: low ? 560 : 780, fogNear: low ? 120 : 180, fogFar: low ? 520 : 720 }
    : { far: low ? 260 : 420, fogNear: low ? 86 : 110, fogFar: low ? 248 : 335 };
}

/** Ambil hanya sebagian elemen dekorasi saat perangkat lemah. */
export function thin<T>(items: readonly T[], keepEvery = 2): readonly T[] {
  return LOW_QUALITY ? items.filter((_, i) => i % keepEvery === 0) : items;
}
