import {
  Color,
  DataArrayTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Matrix4,
  MeshStandardMaterial,
  RepeatWrapping,
  Vector3,
  type BufferGeometry,
} from "three";
import { bounds, fields, type ArenaMap } from "../../../relay/arena-world.mjs";

// Rows of surfaces.webp, see art/arena/surfaces.py. Glass and lamps need no texture.
export const METAL = 2,
  WOOD = 3,
  GLASS = 6;
const CONCRETE = 0,
  ASPHALT = 1,
  ROCK = 4,
  BRICK = 5,
  BROKEN = -1,
  LAMP = 7,
  WATER = 8;
const SIZE = 512,
  ROWS = 6;
const made: [RegExp, number][] = [
  [/^(bus|car|container|stack|jeep|rail|freight)$/, METAL],
  [
    /^(crates?|desk|shelf|sofa|bed|piano|walk|banister|gadang|tongkonan|joglo|honai|melayu|perahu)$/,
    WOOD,
  ],
  [/^(rock|ledge|boulder|hill|candi|stupa)$/, ROCK],
  [/^(shop|masonry)$/, BRICK],
];
const madeOf = (kind: string) => made.find(([kinds]) => kinds.test(kind))?.[1] ?? CONCRETE;
const land: Record<string, { floor: number; rim: number }> = {
  downtown: { floor: ASPHALT, rim: CONCRETE },
  redrock: { floor: ASPHALT, rim: ROCK },
  crackdown: { floor: ASPHALT, rim: CONCRETE },
  nusantara: { floor: ASPHALT, rim: ROCK },
  luxville: { floor: CONCRETE, rim: CONCRETE },
  burninghall: { floor: CONCRETE, rim: CONCRETE },
  // Cobbles.
  oldtown: { floor: BRICK, rim: CONCRETE },
};

export type Pane = { at: Set<number>; corners: Vector3[]; broken: boolean };
/** Every sheet of glass in a model by itself, with its triangles in the world. */
const glazing = new WeakMap<BufferGeometry, Pane[]>();
export const panesOf = (geometry: BufferGeometry) => glazing.get(geometry) ?? [];
/** A broken pane turns into the dark opening behind it. */
export function setBroken(geometry: BufferGeometry, pane: Pane, broken: boolean) {
  const surface = geometry.getAttribute("surface");
  for (const i of pane.at) surface.setX(i, broken ? BROKEN : GLASS);
  surface.needsUpdate = true;
  pane.broken = broken;
}
// Keep permanent triangles first. Only the short tail of the index buffer changes on a breach.
const cover = new WeakMap<BufferGeometry, { start: number; parts: Map<number, Uint32Array> }>();
function groupCover(geometry: BufferGeometry) {
  const uv = geometry.getAttribute("uv");
  const index = geometry.index!;
  const parts = new Map<number, number[]>();
  let start = 0;
  for (let i = 0; i < index.count; i += 3) {
    const id = Math.round(uv.getX(index.getX(i)) * 256) - 1;
    if (id < 0) {
      for (let j = 0; j < 3; j++) index.setX(start++, index.getX(i + j));
    } else {
      const part = parts.get(id) ?? [];
      part.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
      parts.set(id, part);
    }
  }
  geometry.deleteAttribute("uv");
  cover.set(geometry, {
    start,
    parts: new Map(Array.from(parts, ([id, part]) => [id, new Uint32Array(part)])),
  });
  setCover(geometry);
}
export function setCover(geometry: BufferGeometry, broken: number[] = []) {
  const sections = cover.get(geometry);
  if (!sections) return;
  const index = geometry.index!;
  let offset = sections.start;
  for (const [id, part] of sections.parts) {
    if (broken.includes(id)) continue;
    index.array.set(part, offset);
    offset += part.length;
  }
  geometry.setDrawRange(0, offset);
  index.clearUpdateRanges();
  if (offset > sections.start) index.addUpdateRange(sections.start, offset - sections.start);
  index.needsUpdate = true;
}
/**
 * Cawang grows with the team, so it has one model per size. Public assets are cached as
 * immutable: raise the version with every rebuild, or old walls stand on new colliders.
 */
export const modelOf = (field: string, size: number) =>
  "/assets/arena/field-" +
  (Object.hasOwn(fields, field) ? field : "cawang" + Math.min(5, Math.max(1, size))) +
  (field === "redrock" ? ".glb?v=5" : ".glb?v=4");
export function markSurfaces(geometry: BufferGeometry, world: Matrix4, field: string, size = 2) {
  if (geometry.getAttribute("surface")) return;
  const { boxes, wall, depth } = bounds(true, size, 0, false, field) as ArenaMap;
  const { floor, rim } = land[field] ?? { floor: CONCRETE, rim: CONCRETE };
  const inside = !!fields[field]?.indoor;
  const position = geometry.getAttribute("position"),
    color = geometry.getAttribute("color"),
    index = geometry.index;
  const surface = new Float32Array(position.count);
  const corners = [new Vector3(), new Vector3(), new Vector3()];
  const tint = new Color();
  const panes: Pane[] = [];
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const at = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    corners.forEach((v, k) => v.fromBufferAttribute(position, at[k]!).applyMatrix4(world));
    const [a, b, c] = corners as [Vector3, Vector3, Vector3];
    const x = (a.x + b.x + c.x) / 3,
      z = (a.z + b.z + c.z) / 3;
    // The ceilings and door frames of a house stand on no collider.
    let kind = inside ? CONCRETE : METAL;
    tint.fromBufferAttribute(color as never, at[0]!);
    if (Math.max(a.y, b.y, c.y) < 0.13) {
      kind = floor;
      // The floor of the islands is water, planks, and beach or grass.
      if (field === "nusantara" && tint.b > tint.r * 2) kind = WATER;
      else if (field === "nusantara" && tint.r > tint.g * 1.4) kind = WOOD;
      // Parquet. Carpets are redder and keep the soft look.
      else if (inside && tint.r > tint.g * 1.6 && tint.g > tint.b * 1.4) kind = WOOD;
    } else if (tint.r > 0.97 && tint.g > 0.7 && tint.b < 0.65) kind = LAMP;
    else if (tint.b > tint.r * 2.2 && tint.b < 0.06) kind = GLASS;
    else {
      // Signs, awnings and pipes hang a little outside their box.
      let near = 0.85;
      for (const box of boxes) {
        const off = Math.max(Math.abs(x - box.x) - box.w / 2, Math.abs(z - box.z) - box.d / 2);
        if (off < near) [near, kind] = [off, madeOf(box.kind)];
      }
      if (near === 0.85 && (Math.abs(x) > wall - 1 || Math.abs(z) > depth - 1)) kind = rim;
    }
    for (const k of at) surface[k] = kind;
    if (kind !== GLASS) continue;
    // Triangles of one sheet follow each other and share corners.
    let pane = panes.at(-1);
    if (!pane || !at.some((k) => pane!.at.has(k)))
      panes.push((pane = { at: new Set(), corners: [], broken: false }));
    for (const k of at) pane.at.add(k);
    pane.corners.push(a.clone(), b.clone(), c.clone());
  }
  glazing.set(geometry, panes);
  geometry.setAttribute("surface", new Float32BufferAttribute(surface, 1));
  if (field === "redrock") groupCover(geometry);
}

let strip: Promise<DataArrayTexture> | undefined;
let users = 0;
/** Lets go of the 14 MB once the arena is closed. A new round within seconds keeps it. */
function release() {
  users--;
  setTimeout(() => {
    if (users || !strip) return;
    void strip.then(
      (texture) => texture.dispose(),
      () => undefined,
    );
    strip = undefined;
  }, 5000);
}
function load() {
  return (strip ??= fetch("/assets/arena/surfaces.webp")
    .then((r) => r.blob())
    .then((blob) => createImageBitmap(blob, { colorSpaceConversion: "none" }))
    .then((image) => {
      const canvas = document.createElement("canvas");
      canvas.width = SIZE;
      canvas.height = SIZE * ROWS;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      image.close();
      const { data } = context.getImageData(0, 0, SIZE, SIZE * ROWS);
      const texture = new DataArrayTexture(new Uint8Array(data.buffer), SIZE, SIZE, ROWS);
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.magFilter = LinearFilter;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      return texture;
    })
    .catch((error: unknown) => {
      strip = undefined;
      throw error;
    }));
}
/** Plain grey until the real one arrives, so a slow connection never holds up a match. */
const blank = new DataArrayTexture(
  new Uint8Array(4 * ROWS).map((_, i) => [128, 128, 180, 255][i % 4]!),
  1,
  1,
  ROWS,
);
blank.needsUpdate = true;

/** Concrete, asphalt, metal, wood, rock, brick and glass in one material and one draw call. */
export function surfaceMaterial() {
  const material = new MeshStandardMaterial({ vertexColors: true });
  const surfaces = { value: blank };
  users++;
  material.addEventListener("dispose", release);
  void load().then(
    (texture) => (surfaces.value = texture),
    () => undefined,
  );
  material.customProgramCacheKey = () => "gun-surface";
  material.onBeforeCompile = (shader) => {
    shader.uniforms["surfaces"] = surfaces;
    shader.vertexShader =
      "attribute float surface;\nflat varying float kind;\nvarying vec3 spot;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nkind = surface;\nspot = (modelMatrix * vec4(position, 1.)).xyz;",
      );
    shader.fragmentShader =
      "uniform sampler2DArray surfaces;\nflat varying float kind;\nvarying vec3 spot;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
      vec3 side = abs(cross(dFdx(spot), dFdy(spot)));
      bool flatOn = side.y > max(side.x, side.z), sideways = side.x > side.z;
      vec2 at = flatOn ? spot.xz : sideways ? spot.zy : spot.xy;
      bool wet = kind > 7.5;
      // Grass is soft: no cracks, hardly any relief.
      bool grass = !wet && diffuseColor.g > diffuseColor.r * 1.25 && diffuseColor.g > diffuseColor.b * 1.6 && kind != 2. && kind != 3.;
      float repeat = kind < .5 ? .3 : kind < 1.5 ? .5 : kind < 2.5 ? .4 : kind < 3.5 ? .55 : kind < 4.5 ? .21 : .5;
      vec3 grain = texture(surfaces, vec3(at * repeat, clamp(kind, 0., 5.))).rgb;
      if (grass) grain = mix(vec3(.502, .502, .62), grain, .3);
      // A second, much wider sample hides the tiling and leaves stains.
      float stain = texture(surfaces, vec3(at * .047 + .31, 4.)).b;
      bool glassy = kind > 5.5 && !wet;
      float worn = 0.;
      if (kind < -.5) diffuseColor.rgb *= .3;
      if (wet) diffuseColor.rgb *= .7 + stain * .6;
      else if (!glassy) {
        diffuseColor.rgb *= (.5 + grain.b * .78) * (.72 + stain * .56);
        if (kind > 1.5 && kind < 2.5) {
          worn = 1. - smoothstep(.4, .72, grain.b);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .5, vec3(.13, .065, .035), .5), worn * .62);
        }
        // Splashed dirt gathers at the foot of every wall.
        if (!flatOn) diffuseColor.rgb *= 1. - .38 * exp(-max(spot.y, 0.) * 2.4) * (.5 + stain);
      }`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          /* glsl */ `
      float roughnessFactor = wet ? .13 : glassy ? .07 : kind < 1.5 ? .97 - grain.b * .2 : kind < 2.5 ? mix(.36, .85, worn)
        : kind < 3.5 ? .95 - grain.b * .32 : .93;`,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          /* glsl */ `
      float metalnessFactor = 0.;
      #ifdef USE_ENVMAP
        if (kind > 1.5 && kind < 2.5) metalnessFactor = .5 * (1. - worn);
      #endif`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
      if (!glassy) {
        vec2 lean = (grain.rg - .502) * 1.5;
        // Ripples: a few crossing waves instead of a texture.
        if (wet) lean = vec2(cos(at.x * 3.1 + at.y * 1.7) + cos(at.x * 7.3 - at.y * 4.1) * .6, cos(at.y * 3.7 - at.x * 1.3) + cos(at.y * 8.1 + at.x * 3.3) * .6) * .035;
        vec3 across = !flatOn && sideways ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
        vec3 upward = flatOn ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
        normal = normalize(normal + mat3(viewMatrix) * (across * lean.x + upward * lean.y));
      }`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          "if (kind > 6.5 && !wet) totalEmissiveRadiance += diffuseColor.rgb * 3.;",
        );
  };
  return material;
}
