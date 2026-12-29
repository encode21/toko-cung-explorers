/**
 * Deteksi perangkat berdaya rendah (ponsel/tablet) satu kali saat modul dimuat.
 * Dipakai untuk menurunkan beban render: shadow, resolusi, lampu, dan detail dunia.
 */
function detectDevice() {
  if (typeof window === "undefined")
    return { low: false, constrained: false, tabletPixels: 0, fastTablet: false, ipad: false };
  const nav = navigator as Navigator & { deviceMemory?: number };
  // iPadOS can identify as a Mac with a fine pointer when a trackpad is attached.
  const ipad =
    /iPad/i.test(nav.userAgent) || (nav.maxTouchPoints > 1 && /Macintosh/i.test(nav.userAgent));
  // Some embedded WebViews (app World) misreport `pointer: coarse`, so touch/mobile UA counts too.
  const mobile =
    window.matchMedia("(pointer: coarse)").matches ||
    ipad ||
    /Android|iPhone|iPod/i.test(nav.userAgent);
  const coarse = mobile || nav.maxTouchPoints > 0;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 820;
  const fewCores = (nav.hardwareConcurrency ?? 8) <= 6;
  const lowMemory = (nav.deviceMemory ?? 8) <= 4;
  // Use the screen for a tablet, since the browser bar can shorten the game viewport.
  const width = window.screen?.width || window.innerWidth;
  const height = window.screen?.height || window.innerHeight;
  const tabletPixels = coarse && Math.min(width, height) >= 600 ? width * height : 0;
  // Touch support alone on a large mouse-first laptop should not select mobile assets.
  const fastTablet =
    !!tabletPixels && (mobile || smallScreen) && nav.hardwareConcurrency >= 8 && !lowMemory;
  return {
    // A large mobile viewport still needs mobile assets and a single-sample framebuffer.
    low: coarse && (smallScreen || fewCores || lowMemory || fastTablet),
    constrained: coarse && (lowMemory || nav.hardwareConcurrency <= 4),
    tabletPixels,
    ipad,
    fastTablet,
  };
}

const device = detectDevice();
export const CONSTRAINED = device.constrained;
export const LOW_QUALITY = device.low;
export const MOBILE_TABLET = device.low && device.tabletPixels > 0;
export const COMPACT_TRAFFIC = CONSTRAINED || device.ipad || MOBILE_TABLET;
// A tablet can use mobile assets and still run at 60.
export const FAST_TABLET = device.fastTablet;
export const LOW_POWER = LOW_QUALITY && !FAST_TABLET;
export const AUTO_FPS = LOW_POWER ? 30 : 60;
export type FrameRate = "AUTO" | 30 | 45 | 60;
export const targetFps = (rate: FrameRate) => (rate === "AUTO" ? AUTO_FPS : rate);

/** Advance one deadline at most per vsync. Keep fractional intervals on 90/120 Hz displays. */
export function frameLimiter() {
  let due = 0;
  let previous = 0;
  return (now: number, fps: number) => {
    const interval = 1000 / fps;
    if (fps !== previous || now - due >= interval) due = now;
    previous = fps;
    if (now + 1 < due) return false;
    due += interval;
    return true;
  };
}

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
 * Keep LOW sharp by default, but spare low-memory and four-core phones the larger buffer on entry.
 */
export function renderDpr(
  tier: RenderTier,
  sharp = true,
  pixels = device.tabletPixels,
): [number, number] {
  const lowCap = device.constrained ? (sharp ? 1 : 0.85) : sharp ? 1.25 : 1;
  const cap = tier === "HIGH" ? 1.5 : tier === "LOW" ? lowCap : 1.25;
  if (!pixels) return [0, cap];
  let budget = sharp ? 1_500_000 : 1_050_000;
  if (FAST_TABLET && tier === "MEDIUM") budget = sharp ? 1_200_000 : 900_000;
  if (FAST_TABLET && tier === "LOW") budget = sharp ? 1_050_000 : 750_000;
  return [0, Math.min(cap, sharp ? 1.25 : 1, Math.sqrt(budget / pixels))];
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
