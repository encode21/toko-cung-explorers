import {
  DataTexture,
  EquirectangularReflectionMapping,
  HalfFloatType,
  DataUtils,
  type Group,
  type MeshStandardMaterial,
  RGBAFormat,
} from "three";
import { COMPACT_TRAFFIC, MOBILE_TABLET } from "../../engine/quality.ts";
import { VEHICLE_DEFINITIONS, visualDefinition } from "../../vehicles/definitions.ts";
import { tabletGlbUrl, vehicleGlbUrl } from "../../vehicles/glb-url.ts";
import { isWoodenTruck } from "../../vehicles/engkel.ts";
import { isShowroomModel, SHOWROOM_MODELS } from "../../showroom/models.ts";
import { fullKitPath, installedKit, R34_PARTS } from "../../vehicles/tuning.ts";
import { wheelFitting } from "./wheel-sizing.ts";
import { mattePaint } from "./paint.ts";
import { makeBrakeKit } from "./brakes.ts";
import { fitGlbWheels, isVehicleMesh, makeRims, type WheelSetup } from "./rims.ts";

export const CAR_ASSETS = {
  "baja-ev": "/assets/vehicles/garage/mazda-3-hatchback-2020.glb",
  "family-mpv": "/assets/vehicles/garage/toyota-innova-zenix-2023.glb",
  "cung-imperial": "/assets/vehicles/showroom/rolls-royce-dawn-2016.glb",
  "cung-supra": "/assets/vehicles/showroom/toyota-supra-mk4.glb",
  "cung-nsx": "/assets/vehicles/showroom/honda-nsx-r.glb",
  "cung-eclipse-gsx": "/assets/vehicles/showroom/mitsubishi-eclipse-gsx.glb",
  "cung-rx7": "/assets/vehicles/showroom/mazda-rx7.glb?v=2",
  "cung-taycan": "/assets/vehicles/showroom/taycan.glb",
  "cung-mini": "/assets/vehicles/showroom/mini-cooper-s.glb",
  "cung-m4-csl": "/assets/vehicles/showroom/bmw-m4-csl-2023.glb",
  "cung-raptor": "/assets/vehicles/showroom/ford-f150-raptor.glb",
  angkot: "/assets/vehicles/fleet/mikrotrans.glb",
  truck: "/assets/vehicles/fleet/engkel.glb",
  "city-car": "/assets/vehicles/garage/wuling-air-ev.glb?v=2",
  "luxury-van": "/assets/vehicles/garage/toyota-alphard-2025.glb",
  sedan: "/assets/vehicles/garage/civic-type-r.glb",
  sport: "/assets/vehicles/garage/gtr-r34.glb?v=vspec-3",
  "cung-velocity": "/assets/vehicles/showroom/mclaren-spider.glb",
} as const;

const previousStock = {
  "family-mpv": "#c3c8cc",
  "baja-ev": "#b1b5b8",
  "cung-imperial": "#202126",
  "cung-m4-csl": null,
  "cung-supra": null,
  "cung-nsx": null,
  "cung-eclipse-gsx": null,
  "cung-rx7": null,
  "cung-taycan": null,
  "cung-mini": null,
  "cung-raptor": null,
  angkot: null,
  truck: null,
  "city-car": "#d2483a",
  "luxury-van": "#14171b",
  sport: "#dce5e7",
  sedan: "#1f2c47",
  "cung-velocity": "#75d922",
};
export const ENGKEL_BAK = vehicleGlbUrl("/assets/vehicles/fleet/engkel-bak.glb");
export const CIVIC_LITE = "/assets/vehicles/garage/civic-type-r-lite.glb";
export type GlbCarModel = keyof typeof CAR_ASSETS;
export const LITE_CAR_ASSETS: Partial<Record<GlbCarModel, string>> = {
  sport: "/assets/vehicles/garage/gtr-r34-lite.glb?v=vspec-3",
  sedan: CIVIC_LITE,
  "cung-supra": "/assets/vehicles/showroom/toyota-supra-mk4-lite.glb",
  "cung-nsx": "/assets/vehicles/showroom/honda-nsx-r-lite.glb",
  "cung-eclipse-gsx": "/assets/vehicles/showroom/mitsubishi-eclipse-gsx-lite.glb",
  "cung-rx7": "/assets/vehicles/showroom/mazda-rx7-lite.glb?v=2",
  "cung-taycan": "/assets/vehicles/showroom/taycan-lite.glb",
  "cung-mini": "/assets/vehicles/showroom/mini-cooper-s-lite.glb",
  "baja-ev": "/assets/vehicles/garage/mazda-3-hatchback-2020-lite.glb",
  "family-mpv": "/assets/vehicles/garage/toyota-innova-zenix-2023-lite.glb",
  "city-car": "/assets/vehicles/garage/wuling-air-ev-lite.glb?v=2",
  "luxury-van": "/assets/vehicles/garage/toyota-alphard-2025-lite.glb",
};

export function carPath(
  model: GlbCarModel,
  lowQuality: boolean,
  bodyKit?: number,
  stockColor = "",
) {
  if (isWoodenTruck(model, stockColor)) return ENGKEL_BAK;
  const kit = installedKit(model, bodyKit);
  const path = kit
    ? fullKitPath(kit.asset, "glb", lowQuality)
    : (lowQuality && LITE_CAR_ASSETS[model]) || CAR_ASSETS[model];
  return vehicleGlbUrl(path);
}

export function isGlbCar(model: string): model is GlbCarModel {
  return Object.hasOwn(CAR_ASSETS, model);
}

export const TRAFFIC_MODELS: readonly GlbCarModel[] = [
  "sedan",
  "family-mpv",
  "baja-ev",
  "sport",
  "cung-rx7",
  "cung-supra",
];

/** Only ambient traffic and its lobby warmup may use the reduced bodies. */
export function trafficCarPath(model: GlbCarModel, bodyKit?: number, stockColor?: string) {
  if (COMPACT_TRAFFIC && TRAFFIC_MODELS.includes(model))
    return vehicleGlbUrl(`/assets/vehicles/fleet/traffic-${model}.glb`);
  const path = carPath(model, true, bodyKit, stockColor);
  // Residents may use the lighter body. A player's ride matches the workshop everywhere.
  return MOBILE_TABLET && model !== "angkot" ? tabletGlbUrl(path) : path;
}

// Passengers in the second row of a two-door car use the corresponding front door.
export function carDoors(model: GlbCarModel, spec = VEHICLE_DEFINITIONS[model]) {
  // The traffic minibus travels with the folding passenger door shut.
  if (model === "angkot") return [];
  return spec.seats.flatMap(({ hinge, doorSeat }, door) =>
    hinge && doorSeat === undefined ? [{ p: hinge, door }] : [],
  );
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
export const carReflections = () => (studio ??= reflectionMap());
export type Lamps = { front: MeshStandardMaterial; rear: MeshStandardMaterial };

/** The cached GLB owns its geometries and textures. Each ride needs separate
 * transforms, colour, brake lights and damage materials. */
export function makeCar(
  source: Group,
  model: GlbCarModel,
  color: string,
  lamps?: Lamps,
  stockColor?: string,
  setup?: Partial<WheelSetup>,
  spec = visualDefinition(model, setup?.bodyKit),
  mode: "ride" | "warmup" = "ride",
) {
  const selected = color.toLowerCase();
  // Stock trucks use the GLB's yellow. A job colour alone is not a repaint.
  const stockTruck = model === "truck" && (!stockColor || selected === stockColor.toLowerCase());
  // The original paint choice preserves each full kit's own finish and graphics.
  const stockKit =
    installedKit(model, setup?.bodyKit) &&
    isShowroomModel(model) &&
    selected === (stockColor ?? SHOWROOM_MODELS[model].color).toLowerCase();
  const root = source.clone(true);
  if (model === "sport" && mode !== "warmup") {
    // Remove inactive alternatives from this clone before fitting materials or applying damage.
    for (const { id, bit } of R34_PARTS) {
      const inactive = (setup?.bodyKit ?? 0) & bit ? "stock" : "kit";
      root.getObjectByName(`r34-${inactive}-${id}`)?.removeFromParent();
    }
  }
  const materials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  const reflections = carReflections();
  root.traverse((obj) => {
    if (!isVehicleMesh(obj)) return;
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
      if (finish.transparent) {
        finish.depthWrite = false;
        // Two passes flip the material and resolve its shader twice per pane, every frame.
        finish.forceSinglePass = true;
      }
      // Only the R34 cabin panes. The gauge cover and V-Spec lenses keep their own finish.
      if (model === "sport" && from.name === "glass") finish.opacity = 0.3;
      // Old saves still carry the stock colours of the replaced cars.
      if (from.name === "paint" && !stockTruck && !stockKit) {
        const bakedColor = from.userData["bakedColor"];
        // The Air ev's yellow is baked into the body texture. Avoid tinting it twice.
        if ((stockColor || selected !== previousStock[model]) && selected !== bakedColor) {
          if (bakedColor) finish.map = null;
          finish.color.set(color);
          // Robocar packs the blue graphics and lettering into its lime base coat.
          // Repaint just the green pixels, leaving the shared GLB and decals intact.
          if (model === "cung-eclipse-gsx" && finish.map) {
            finish.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <map_fragment>",
                `vec3 livery = texture2D(map, vMapUv).rgb;
                float paintMask = smoothstep(0.04, 0.30, livery.g - max(livery.r, livery.b));
                diffuseColor.rgb = mix(livery, diffuseColor.rgb, paintMask);`,
              );
            };
          }
        }
      }
      if (from.name === "rubber" || from.name === "trim") finish.envMapIntensity = 0.16;
      if (
        (model === "cung-nsx" && from.name.startsWith("nsx-")) ||
        (model === "cung-eclipse-gsx" && from.name.startsWith("gsx-")) ||
        (model === "cung-rx7" && from.name.startsWith("vs-")) ||
        (model === "sport" && from.name.startsWith("r34-"))
      ) {
        // Soften the studio strips inside the cabin without washing out printed controls.
        finish.envMapIntensity = from.name === "vs-carbonblack" ? 0.76 : finish.map ? 0.31 : 0.54;
        if (finish.map) finish.map.anisotropy = 4;
      }
      if (from.name === "rim") finish.envMapIntensity = 0.48;
      const wheelPaint =
        from.name === "caliper"
          ? setup?.caliper
          : from.name === "rim" && !setup?.source
            ? setup?.color
            : undefined;
      if (wheelPaint) {
        // Only the Air ev caliper uses a neutral map for dark bolts and decals.
        if (from.name === "rim") finish.map = null;
        finish.vertexColors = false;
        finish.color.set(wheelPaint);
      }
      if (from.name === "roof" || from.name === "livery") finish.envMapIntensity = 0.58;
      // Keep the route lettering legible on oblique side panels.
      if (from.name === "livery" && finish.map) finish.map.anisotropy = 4;
      if (model === "angkot" && (from.name === "cab" || from.name === "riders"))
        finish.envMapIntensity = 0.12;
      if (from.name === "carbon" || from.name === "paint") finish.envMapIntensity = 0.74;
      if (from.name === "paint" && setup?.paintFinish === "doff") mattePaint(finish);
      materials.set(from, finish);
    }
    obj.material = finish;
  });
  const doors = carDoors(model, spec).map(({ door }) => root.getObjectByName("gt-door-" + door)!);
  // The open-bed variant shares the cab rig but has no folding rear doors.
  const cargoDoors =
    model === "truck" ? root.children.filter((child) => child.name.startsWith("gt-cargo-")) : [];
  const wheels = spec.wheels.map((_, i) => root.getObjectByName("gt-wheel-" + i)!);
  const calipers = spec.wheels.map((_, i) => root.getObjectByName("gt-caliper-" + i)!);
  const rims = setup?.source && makeRims(setup.source, setup.color, reflections);
  const brakes = setup?.brakes && makeBrakeKit(setup.brakes, setup.caliper, reflections);
  if (rims || brakes) fitGlbWheels(model, wheels, calipers, rims, brakes);
  const resizeWheels = wheelFitting(wheels, calipers);
  resizeWheels(setup?.lift, setup?.wheelSizes);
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
    occupants: model === "angkot" ? root.getObjectByName("gt-occupants") : undefined,
    doors,
    cargoDoors,
    wheels,
    calipers,
    resizeWheels,
    setNight,
    dispose() {
      rims?.dispose();
      brakes?.dispose();
      for (const m of materials.values()) m.dispose();
    },
  };
}
