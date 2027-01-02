import { Color, Vector3 } from "three";
import { artificialLightLevels, smoothRange, sunDirection } from "./model";

const overcast = new Color("#65778b");
const wetHorizon = new Color("#a3b3bf");
const wetSun = new Color("#deecff");
const shadowRight = new Vector3();
const shadowUp = new Vector3();

/** The 56 m shadow camera tracks the player in whole light-space texels. */
export function shadowFocus(target: Vector3, direction: Vector3, mapSize: number) {
  const step = 56 / mapSize;
  shadowRight.set(direction.z, 0, -direction.x).normalize();
  shadowUp.crossVectors(direction, shadowRight);
  const x = target.dot(shadowRight);
  const y = target.dot(shadowUp);
  target.addScaledVector(shadowRight, Math.round(x / step) * step - x);
  target.addScaledVector(shadowUp, Math.round(y / step) * step - y);
}

/** A loaded tablet redraws shadows 15 times a second, but only around a player at rest.
 * On the move the old map would leave their shadow behind and snap it back. */
export function shadowPace() {
  let age = 0,
    rest = 0,
    x = 0,
    y = 0,
    z = 0;
  return (player: readonly number[], delta: number, saving: boolean) => {
    // The stored position refreshes every 0.15 s, so wait for two unchanged samples.
    rest = Math.hypot(player[0]! - x, player[1]! - y, player[2]! - z) > 0.01 ? 0 : rest + delta;
    x = player[0]!;
    y = player[1]!;
    z = player[2]!;
    age += delta;
    if (saving && rest > 0.35 && age < 1 / 15) return false;
    age = 0;
    return true;
  };
}

// Shared uniforms for outdoor surfaces. No per-material frame callbacks.
export const rainLevel = { value: 0 };
export const streetLevel = { value: 0 };

// Continuous cyclic keyframes, not switches at time-period boundaries.
const keys = [
  [0, "#12243f", "#26394f", "#91aac8", "#5c708e", 0, 0.48, 0.12],
  [5, "#283f6a", "#bb8792", "#ffb77d", "#b68d9a", 0, 0.58, 0.16],
  [6, "#516895", "#ffbb7e", "#ffb168", "#ecab8e", 0.55, 0.8, 0.26],
  [8.5, "#549bdc", "#c8e3f4", "#ffe2b4", "#fff6e9", 2.24, 0.89, 0.22],
  [12, "#478ed4", "#c0e2fb", "#fff1d9", "#fffaf6", 2.7, 0.94, 0.23],
  [16, "#609ad0", "#dfdfd9", "#ffdbac", "#f6e2cc", 2.24, 0.87, 0.21],
  [17.5, "#625f9a", "#ffaa69", "#ffad60", "#ffab8a", 1.02, 0.74, 0.24],
  [18.25, "#394d7a", "#987e99", "#d79582", "#9991ac", 0, 0.53, 0.18],
  [19, "#1c3157", "#435376", "#9bb8df", "#707d99", 0, 0.5, 0.15],
  [22, "#12243f", "#26394f", "#91aac8", "#5c708e", 0, 0.48, 0.12],
  [24, "#12243f", "#26394f", "#91aac8", "#5c708e", 0, 0.48, 0.12],
] as const;
const frames = keys.map(([hour, top, horizon, sun, cloud, intensity, hemisphere, ambient]) => ({
  hour,
  top: new Color(top),
  horizon: new Color(horizon),
  sun: new Color(sun),
  cloud: new Color(cloud),
  intensity,
  hemisphere,
  ambient,
}));
export const sceneLighting = {
  top: new Color(),
  horizon: new Color(),
  sun: new Color(),
  cloud: new Color(),
  direction: new Vector3(),
  intensity: 0,
  hemisphere: 0.8,
  ambient: 0.3,
  street: 0,
  store: 0.22,
  sunVisibility: 0,
  moonVisibility: 0,
};
/** One interpolated output shared by sky, environment and all fixtures; no React frame renders. */
export function updateSceneLighting(minutes: number, rain = 0) {
  const hour = minutes / 60;
  const index = Math.max(0, frames.findIndex((f) => f.hour > hour) - 1);
  const a = frames[index]!,
    b = frames[index + 1]!;
  const t = smoothRange(a.hour, b.hour, hour);
  for (const key of ["top", "horizon", "sun", "cloud"] as const)
    sceneLighting[key].copy(a[key]).lerp(b[key], t);
  for (const key of ["intensity", "hemisphere", "ambient"] as const)
    sceneLighting[key] = a[key] + (b[key] - a[key]) * t;
  sceneLighting.direction.set(...sunDirection(minutes));
  const lights = artificialLightLevels(minutes);
  sceneLighting.street = lights.street;
  sceneLighting.store = lights.store;
  sceneLighting.sunVisibility = smoothRange(-0.04, 0.06, sceneLighting.direction.y);
  sceneLighting.moonVisibility = smoothRange(0.02, 0.18, -sceneLighting.direction.y);
  streetLevel.value = lights.street;
  rainLevel.value = rain;
  if (rain > 0) {
    // Clouds scatter daylight, but must not turn a midnight storm into daylight.
    const daylight = 1 - lights.street;
    sceneLighting.top.lerp(overcast, rain * daylight * 0.96);
    sceneLighting.horizon.lerp(wetHorizon, rain * daylight * 0.9);
    sceneLighting.cloud.lerp(overcast, rain * daylight * 0.91);
    sceneLighting.sun.lerp(wetSun, rain * 0.92);
    sceneLighting.intensity *= 1 - 0.72 * rain;
    sceneLighting.sunVisibility *= 1 - rain;
    sceneLighting.moonVisibility *= 1 - rain;
  }
}
