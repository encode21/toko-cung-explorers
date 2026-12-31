import * as T from "three";
import type { Detail } from "./groom.ts";
import { levels, packed } from "./illuga-data.ts";

// Separate hair-only atlas. The first frame, offline previews and LOW use
// the same baked colors sampled at the vertices instead of blocking the rig.
let map: T.Texture | undefined;
let loaded: Promise<void> | undefined;
export const atlasReady = { value: false };
export function illugaMap() {
  if (!map) {
    if (typeof document === "undefined") map = new T.Texture();
    else {
      let ready: () => void;
      loaded = new Promise<void>((resolve) => {
        ready = resolve;
      });
      map = new T.TextureLoader().load(
        "/assets/characters/illuga-hair-v1.webp",
        () => {
          atlasReady.value = true;
          ready();
        },
        undefined,
        () => ready(),
      );
    }
    map.name = "Salon · Illuga";
    map.flipY = false;
    map.colorSpace = T.SRGBColorSpace;
  }
  return map;
}

export async function preloadIllugaHair() {
  illugaMap();
  await loaded;
}

// Decode only on first wear. Avoid the temporary array of 98k one-character
// strings produced by passing the decoded string to Uint8Array.from.
function unpack() {
  const raw = atob(packed),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new DataView(bytes.buffer);
}
let table: DataView | undefined;
export function illugaGeometry(hat: boolean, lod: Detail) {
  const data = (table ??= unpack());
  const [start, count] = levels[lod];
  const indices: number[] = [],
    points: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    axes: number[] = [],
    normals: number[] = [],
    sway: number[] = [],
    trail: number[] = [];
  const colorspace = new T.Color();
  const remap = new Map<number, number>();
  const vertex = (id: number) => {
    const prior = remap.get(id);
    if (prior !== undefined) return prior;
    const i = id * 17;
    const x = data.getInt16(i, true) / 32767,
      y = data.getInt16(i + 2, true) / 32767,
      z = data.getInt16(i + 4, true) / 32767;
    const tuck = hat ? T.MathUtils.smoothstep(y, 0.12, 0.23) : 0;
    const fit = 1 - 0.085 * tuck;
    points.push(x * fit, hat ? Math.min(0.225, y) : y, z * fit);
    uv.push(data.getUint16(i + 6, true) / 65535, data.getUint16(i + 8, true) / 65535);
    colorspace.setRGB(
      data.getUint8(i + 10) / 255,
      data.getUint8(i + 11) / 255,
      data.getUint8(i + 12) / 255,
      T.SRGBColorSpace,
    );
    colors.push(colorspace.r, colorspace.g, colorspace.b);
    axes.push(0, -1, 0, 1);
    normals.push(
      data.getInt8(i + 14) / 127,
      data.getInt8(i + 15) / 127,
      data.getInt8(i + 16) / 127,
    );
    if (lod !== 2) {
      // Collapse free hair bone weights into the salon motion channels. The
      // fringe and the nape trail yaw in opposite directions around the pivot.
      const free = (data.getUint8(i + 13) / 255) * (1 - tuck);
      sway.push(-z * 0.091 * free, 0, 0);
      trail.push(0, 0.014 * free, -0.029 * free);
    }
    const index = remap.size;
    remap.set(id, index);
    return index;
  };
  for (let i = start; i < start + count * 2; i += 6) {
    const a = data.getUint16(i, true),
      b = data.getUint16(i + 2, true),
      c = data.getUint16(i + 4, true);
    if (hat && [a, b, c].every((j) => data.getInt16(17 * j + 2, true) > 0.225 * 32767)) continue;
    indices.push(vertex(a), vertex(b), vertex(c));
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("hairAxis", new T.Float32BufferAttribute(axes, 4));
  if (lod !== 2) {
    const s = new T.Float32BufferAttribute(sway, 3),
      t = new T.Float32BufferAttribute(trail, 3);
    s.name = "sway";
    t.name = "trail";
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [s, t];
  }
  return g;
}
