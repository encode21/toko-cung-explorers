import {
  DataTexture,
  EquirectangularReflectionMapping,
  HalfFloatType,
  DataUtils,
  type Group,
  Mesh,
  type MeshStandardMaterial,
  RGBAFormat,
} from "three";
import { VEHICLE_DEFINITIONS } from "../../vehicles/definitions.ts";

export const COUPE_ASSETS = {
  sport: "/assets/vehicles/garage/gtr-r34.glb",
  "cung-velocity": "/assets/vehicles/showroom/mclaren-600lt.glb",
} as const;

export type CoupeModel = keyof typeof COUPE_ASSETS;

export function isCoupeModel(model: string): model is CoupeModel {
  return Object.hasOwn(COUPE_ASSETS, model);
}

// A local HDR reflection map: cool sky, a dark horizon, and overhead strip
// lights. Only these cars sample this probe, including in the garage canvas.
function reflectionMap() {
  const w = 512,
    h = 256,
    data = new Uint16Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = (i / w) * Math.PI * 2,
        y = j / h;
      const x = Math.cos(a),
        z = Math.sin(a);
      const block = 0.514 + 0.058 * Math.sin(Math.floor(i / 15) * 7.2) + 0.051;
      const skyline = y < block ? (i % 15 <= 1 ? 0.35 : 0.067) : 1.12 - (y - 0.5) * 1.66;
      const light =
        (Math.abs(y - 0.755 + 0.079 * x * x) < 0.018 && Math.abs(z) > 0.34) ||
        (Math.abs(y - 0.643 - 0.016 * z) < 0.008 && Math.abs(x) > 0.3) ||
        (Math.abs(y - 0.859 + 0.021 * z) < 0.022 && Math.abs(x) > 0.58);
      const cards =
        (Math.abs(x) > 0.29 && Math.abs(x) < 0.46) || (Math.abs(z) > 0.52 && Math.abs(z) < 0.74);
      const b = light
        ? 7.4
        : y < 0.405
          ? 0.051 + 0.18 * y
          : y < 0.497
            ? 0.028
            : y < 0.585 && cards
              ? 1.29
              : skyline;
      const k = (j * w + i) * 4;
      data[k] = DataUtils.toHalfFloat(b * 0.863);
      data[k + 1] = DataUtils.toHalfFloat(b * 0.946);
      data[k + 2] = DataUtils.toHalfFloat(b * 1.11);
      data[k + 3] = DataUtils.toHalfFloat(1);
    }
  const tex = new DataTexture(data, w, h, RGBAFormat, HalfFloatType);
  tex.mapping = EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

let studio: DataTexture | undefined;
export type Lamps = { front: MeshStandardMaterial; rear: MeshStandardMaterial };

/** The cached GLB owns its geometries and textures. Each ride needs separate
 * transforms, colour, brake lights and damage materials. */
export function makeCoupe(source: Group, model: CoupeModel, color: string, lamps?: Lamps) {
  const spec = VEHICLE_DEFINITIONS[model];
  const root = source.clone(true);
  const materials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  const reflections = (studio ??= reflectionMap());
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const from = obj.material as MeshStandardMaterial;
    obj.castShadow = !from.transparent;
    obj.receiveShadow = true;
    if (lamps && (from.name === "led" || from.name === "stop")) {
      obj.material = from.name === "led" ? lamps.front : lamps.rear;
      return;
    }
    let finish = materials.get(from);
    if (!finish) {
      finish = from.clone();
      finish.envMap = reflections;
      if (finish.transparent) finish.depthWrite = false;
      // Saved GT-Rs with the old silver swatch inherit the new stock paint.
      if (from.name === "paint" && !(model === "sport" && color.toLowerCase() === "#dce5e7"))
        finish.color.set(color);
      if (from.name === "rubber" || from.name === "trim") finish.envMapIntensity = 0.16;
      if (from.name === "rim") finish.envMapIntensity = 0.48;
      if (from.name === "carbon" || from.name === "paint") finish.envMapIntensity = 0.74;
      materials.set(from, finish);
    }
    obj.material = finish;
  });
  const doors = spec.seats.map((_, i) => root.getObjectByName("gt-door-" + i)!);
  const wheels = spec.wheels.map((_, i) => root.getObjectByName("gt-wheel-" + i)!);
  const calipers = spec.wheels.map((_, i) => root.getObjectByName("gt-caliper-" + i)!);
  // Z stays zero, so steering remains independent of tyre rotation.
  for (const w of wheels) w.rotation.order = "YZX";
  // The showroom stays lit at night. Only adjust reflections on road vehicles.
  const strengths = Array.from(materials.values(), (m) => [m, m.envMapIntensity] as const);
  let previous = 0;
  function setNight(level: number) {
    if (previous === level) return;
    previous = level;
    for (const [m, base] of strengths) m.envMapIntensity = base * (1 - 0.78 * level);
  }
  return {
    root,
    doors,
    wheels,
    calipers,
    setNight,
    dispose() {
      for (const m of materials.values()) m.dispose();
    },
  };
}
