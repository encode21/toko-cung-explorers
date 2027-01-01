import {
  Color,
  DataTexture,
  RGFormat,
  LinearFilter,
  ShaderChunk,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { highland, lowSun, morning, windTime } from "../time/atmosphere";
import { sceneLighting as light } from "../time/lighting";
import { smoothRange } from "../time/model";
import {
  forkX,
  forkZ,
  malangX,
  biome,
  nearest,
  paths,
  routes,
  segments,
  touringAmbience,
} from "./model";

const pearl = new Color("#fff0d7");
const honey = new Color("#ffe4ad");
const mistColor = new Color("#f5e7d2");
const clearSky = new Color("#7eafd6");
const moon = new Color("#587296");

// Fade between the city, foothills and high passes. The world clock and the
// shadow caster stay in sync with the sky, even when riding back down.
export { highland, lowSun };
export const weatherVeil = { value: 1 };

/** Fog drifts over the road in banks some 300 m long, with clear air between them. */
export const fogBank = (x: number, z: number, time = windTime.value) =>
  smoothRange(
    -0.1,
    1.1,
    Math.sin(x * 0.0093 + z * 0.0041 + time * 0.021) +
      0.5 * Math.sin(z * 0.0127 - x * 0.0036 - time * 0.013),
  );

export function touringLight(active: boolean, x: number, y: number, z: number, rain: number) {
  if (x < -7400 && Math.abs(z - 2180) <= 32) {
    x += 16945;
    z += 5104;
    active = true;
  }
  // The piers and the lake lie beyond the reach of the road lookup.
  const route =
    active && z > 892
      ? (nearest(x, z)?.segment.route ?? (touringAmbience(x, z) ? "main" : undefined))
      : undefined;
  // The clock puts the sun at 12–20° during the peak, with soft shoulders.
  const elevation = light.direction.y;
  const dawn =
    light.direction.x > 0
      ? smoothRange(0.055, 0.208, elevation) *
        (1 - smoothRange(0.342, 0.56, elevation)) *
        (1 - smoothRange(0, 0.45, rain))
      : 0;
  const height =
    route === "main" || route === "high" || route === "coast"
      ? smoothRange(8, 68, y) * smoothRange(0, 320, Math.hypot(x - forkX, z - forkZ))
      : route === "pakis"
        ? smoothRange(120, 360, x - malangX) * dawn
        : 0;
  highland.value = height;
  const golden = height * light.sunVisibility * (1 - smoothRange(0.23, 0.86, elevation));
  lowSun.value = golden;
  morning.value = dawn * height;
  // Fade the old veil by weather and sun angle alone. Descending to the
  // coast must not bring back a camera-relative cloud wall at sunrise.
  weatherVeil.value = 1 - dawn;
  if (!height) return 0;
  const blue = height * light.moonVisibility;
  light.horizon.lerp(pearl, 0.73 * golden).lerp(moon, 0.47 * blue);
  light.cloud.lerp(pearl, 0.51 * golden);
  light.sun.lerp(honey, 0.72 * golden);
  light.intensity *= 1 + 1.45 * golden;
  light.hemisphere += 0.31 * golden + 0.18 * blue;
  light.ambient += 0.1 * golden;
  light.horizon.lerp(mistColor, morning.value);
  light.cloud.lerp(pearl, 0.54 * morning.value);
  light.top.lerp(clearSky, morning.value * 0.84);
  light.sun.lerp(pearl, morning.value * 0.63);
  light.intensity *= 1 + 0.24 * morning.value;
  return (
    0.3 * fogBank(x, z) * height +
    0.04 * height +
    0.21 * golden +
    0.13 * blue +
    0.09 * height * rain
  );
}

// Taper shadows over the outer metres of the sun camera instead of
// clipping them to its rectangular footprint in an aerial shot.
export function fadeShadow(shader: WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_fragment_begin>",
    ShaderChunk.lights_fragment_begin
      .replace("directionalLightShadow.shadowRadius", "directionalLightShadow.shadowRadius * 2.4")
      .replace(
        "directionalLightShadow.shadowIntensity",
        `directionalLightShadow.shadowIntensity *
       (1. - smoothstep(.34,.5,max(abs(vDirectionalShadowCoord[ i ].x-.5),abs(vDirectionalShadowCoord[ i ].y-.5))))`,
      ),
  );
}

// Fixed survey points for each basin. No deck over the city or the open sea.
// The coast route has inland climbs at either end. The lake has lower banks.
const basins = [
  {
    route: "main",
    anchors: [
      120, 193, 260, 315, 370, 450, 524, 602, 659, 725, 791, 857, 913, 974, 1035, 1083, 1132, 1200,
      1283, 1340, 1398, 1472,
    ],
  },
  {
    route: "high",
    anchors: [
      37, 108, 171, 225, 293, 350, 417, 481, 543, 600, 661, 722, 776, 846, 925, 995, 1055, 1115,
      1194, 1258,
    ],
  },
  { route: "coast", anchors: [43, 93, 184, 247, 1105, 1178, 1245] },
  { route: "pakis", anchors: [98, 154, 209] },
] as const;
export function valleyMap() {
  // One RG8 texel per 12 m. R = world level in 2.5 m units, G = coverage.
  const size = 960,
    height = 800;
  const pixels = new Uint8Array(size * height * 2);
  function around(x: number, z: number, r: number, write: (k: number, d: number) => void) {
    const u = (x + 2520) / 12 - 0.5,
      v = (z - 800) / 12 - 0.5;
    const n = r / 12;
    for (let j = Math.max(0, Math.ceil(v - n)); j <= Math.min(height - 1, v + n); j++)
      for (let i = Math.max(0, Math.ceil(u - n)); i <= Math.min(size - 1, u + n); i++) {
        const d = Math.hypot(u - i, v - j) * 12;
        if (d < r) write(2 * (i + j * size), d);
      }
  }
  for (const { route, anchors } of basins) {
    for (const i of anchors) {
      const [x, y, z] = paths[route][i]!;
      const [u, , v] = paths[route][i + 1]!;
      const len = Math.hypot(u - x, v - z);
      const tea = route === "main" && biome(segments[i]!) === "tea";
      const level = Math.round((y - (tea ? 2 : 10)) / 2.5);
      around(x, z, 370, (k, d) => {
        // The tea road cuts across the slope. Fog spills into the lower
        // orchard and fades out before the bank on the uphill side.
        const dx = (((k / 2) % size) + 0.5) * 12 - 2520 - x;
        const dz = (Math.floor(k / 2 / size) + 0.5) * 12 + 800 - z;
        const across = (dx * (v - z) - dz * (u - x)) / len;
        const flank = tea ? smoothRange(-8, 31, across) : 1;
        const w = Math.round(255 * flank * (1 - smoothRange(117, 291, d)));
        if (w > pixels[k + 1]!) {
          // Soften the saddle between neighbouring decks of different heights.
          pixels[k] = level;
          pixels[k + 1] = w - pixels[k + 1]!;
        } else pixels[k + 1] = pixels[k + 1]! - w;
      });
    }
  }
  // Clear shoulders and crossings, including roads running below a nearby pass.
  for (const route of routes) {
    for (const [x, , z] of paths[route]) {
      around(x, z, 42, (k, d) => {
        pixels[k + 1] = Math.min(pixels[k + 1]!, Math.round(255 * smoothRange(15, 34, d)));
      });
    }
  }
  const map = new DataTexture(pixels, size, height, RGFormat);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
