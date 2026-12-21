import {
  Box3,
  CylinderGeometry,
  DataTexture,
  ExtrudeGeometry,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector3,
  type Object3D,
  type Texture,
} from "three";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "../../vehicles/definitions.ts";
import { type makeBrakeKit, removeStockRotor } from "./brakes";
import type { PaintFinish, WheelSizes } from "../../vehicles/tuning";
import type { VehiclePart } from "../vehicles";

export interface WheelSetup {
  model: VehicleKind;
  paintFinish?: PaintFinish | undefined;
  bodyKit?: number | undefined;
  wheelSizes?: WheelSizes | undefined;
  lift: number;
  color: string | undefined;
  caliper: string | undefined;
  source: Group | undefined;
  brakes?: Group | undefined;
}

export function hasWheelMods({ source, brakes, color, caliper, lift, wheelSizes }: WheelSetup) {
  return !!(source || brakes || color || caliper || lift || wheelSizes);
}

// Vite can pre-bundle GLTFLoader separately from the main THREE module.
export const isVehicleMesh = (node?: Object3D): node is Mesh =>
  !!(node as Mesh | undefined)?.isMesh;

// The workshop GLBs face +X, measure one unit across YZ and 0.34 deep.
// Each car owns its finishes, shared by all four wheels, never its geometry.
const rotor = new CylinderGeometry(0.35, 0.35, 0.02, 64);
let discMap: DataTexture | undefined;

// One shared, mipmapped disc surface keeps the machined rings and drilled
// holes visible in the close-up without adding geometry to every wheel.
function rotorFinish() {
  if (discMap) return discMap;
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) + 0.5 - size / 2;
    const y = Math.floor(i / size) + 0.5 - size / 2;
    const r = Math.sqrt(x * x + y * y);
    const row = Math.round((r - 80) / 12);
    const angle = (Math.atan2(y, x) * 22) / (2 * Math.PI) + row * 0.22;
    const dx = (angle - Math.round(angle)) * r * ((2 * Math.PI) / 22);
    const dy = r - (80 + 12 * row);
    const hole = dx * dx + dy * dy;
    let level = 160 + 16 * Math.sin(r * 2.8) + 12 * Math.cos(r * 0.8);
    if (r < 69 || r > 124) level = 44;
    else if (r < 71 || r > 122) level = 218;
    else if (hole < 10) level = hole < 5 ? 7 : 218;
    pixels[i * 4] = pixels[i * 4 + 1] = pixels[i * 4 + 2] = level;
    pixels[i * 4 + 3] = 255;
  }
  discMap = new DataTexture(pixels, size, size);
  discMap.generateMipmaps = true;
  discMap.minFilter = LinearMipmapLinearFilter;
  discMap.magFilter = LinearFilter;
  discMap.needsUpdate = true;
  return discMap;
}

export function makeRims(source: Group, color: string | undefined, envMap: Texture) {
  const template = source.clone(true);
  const finishes: MeshStandardMaterial[] = [];
  template.traverse((node) => {
    if (!isVehicleMesh(node) || Array.isArray(node.material)) return;
    const m = node.material.clone() as MeshStandardMaterial;
    // Imported materials retain their original names and maps. Older wheels
    // use the material name alone to identify the paintable surface.
    const paint = m.userData["workshopPaint"];
    if (color && (paint ?? m.name === "paint")) {
      m.color.set(color);
      // A baked base color would multiply the chosen paint. The center badge
      // and hardware use separate materials, even if they share the same atlas.
      m.map = null;
      m.vertexColors = false;
    }
    m.envMap = envMap;
    if (paint === undefined) m.envMapIntensity = m.name === "chrome" ? 0.94 : 0.63;
    finishes.push(m);
    node.material = m;
    node.castShadow = node.receiveShadow = true;
  });
  const steel = new MeshStandardMaterial({
    color: "#8c969f",
    map: rotorFinish(),
    metalness: 0.5,
    roughness: 0.52,
    envMap,
    envMapIntensity: 0.33,
  });
  finishes.push(steel);

  // Deep-dish rims keep their original spoke profile. Their GLB specifies
  // how far to move the brakes inboard, as a fraction of the fitted width.
  const inset: number = source.userData["brakeInset"] ?? 0;
  function insetBrakes(wheel: Object3D, brake: Object3D, width: number) {
    if (!inset) return;
    const dx = Math.sign(wheel.position.x) * width * inset;
    for (const part of brake.children) part.position.x -= dx;
    for (const name of ["rotor", wheel.name + "-disc", wheel.name + "-chrome"]) {
      const disc = wheel.getObjectByName(name);
      if (disc) disc.position.x -= dx;
    }
  }

  function mount(wheel: Object3D, diameter: number, width: number, includeDisc = true) {
    const rim = new Group();
    rim.name = "workshop-rim";
    rim.scale.set(width / 0.34, diameter, diameter);
    if (wheel.position.x < 0) rim.rotation.y = Math.PI;
    rim.add(template.clone(true));
    // Most original rims include the brake disc in the same mesh. The Raptor
    // carries a separate chrome rotor which stays in the wheel assembly.
    if (
      includeDisc &&
      !wheel.getObjectByName(wheel.name + "-chrome") &&
      !wheel.getObjectByName(wheel.name + "-disc")
    ) {
      const disc = new Mesh(rotor, steel);
      disc.rotation.z = Math.PI / 2;
      disc.position.x = Math.max(-0.155, -0.08 - inset * 0.34);
      rim.add(disc);
    }
    wheel.add(rim);
    return rim;
  }

  return { mount, insetBrakes, dispose: () => finishes.forEach((m) => m.dispose()) };
}

export function fitGlbWheels(
  model: VehicleKind,
  wheels: Object3D[],
  calipers: Object3D[],
  rims: ReturnType<typeof makeRims> | undefined,
  brakes: ReturnType<typeof makeBrakeKit> | undefined,
) {
  for (const [i, wheel] of wheels.entries()) {
    const stock = wheel.getObjectByName(wheel.name + "-rim");
    if (!isVehicleMesh(stock)) continue;
    // Wheel origins are not all at the rim centre (notably the GT-R).
    stock.updateMatrix();
    if (!stock.geometry.boundingBox) stock.geometry.computeBoundingBox();
    const box = stock.geometry.boundingBox!.clone().applyMatrix4(stock.matrix);
    const size = box.getSize(new Vector3());
    const diameter = Math.max(size.y, size.z);
    const center = box.getCenter(new Vector3());
    const brake = calipers[i]!;
    if (rims) {
      const rim = rims.mount(wheel, diameter, size.x, !brakes);
      rim.position.copy(center);
      wheel.remove(stock);
    }
    if (brakes) {
      if (!rims)
        removeStockRotor(stock, model, Math.sign(wheel.position.x), center, diameter, size.x);
      // Factory models label a separate rotor either disc or chrome.
      for (const suffix of ["-disc", "-chrome"]) {
        wheel.getObjectByName(wheel.name + suffix)?.removeFromParent();
      }
      brakes.mount(wheel, brake, diameter, size.x, center);
      rims?.insetBrakes(wheel, brake, size.x);
      continue;
    }

    // Leave space for recessed spokes. Move the brake mesh inboard without
    // shifting its steering axis or making it spin with the wheel.
    const side = Math.sign(wheel.position.x);
    const bounds = new Box3().setFromObject(brake);
    const outer = side < 0 ? -bounds.min.x : bounds.max.x;
    const depth = outer - Math.abs(wheel.position.x + center.x) - size.x * 0.13;
    if (depth > 0) for (const mesh of brake.children) mesh.position.x -= side * depth;
    rims?.insetBrakes(wheel, brake, size.x);
  }
}

// Generated cars have no separate brake mesh. A curved housing hugs the
// inboard side of the disc. The profile and material are shared by all wheels.
function caliperGeometry() {
  const profile = new Shape();
  profile.moveTo(0.18, -0.18);
  profile.lineTo(0.25, -0.22);
  profile.quadraticCurveTo(0.395, -0.15, 0.37, -0.035);
  profile.lineTo(0.35, -0.02);
  profile.lineTo(0.35, 0.02);
  profile.lineTo(0.37, 0.035);
  profile.quadraticCurveTo(0.395, 0.15, 0.25, 0.22);
  profile.lineTo(0.18, 0.18);
  profile.quadraticCurveTo(0.29, 0, 0.18, -0.18);
  return new ExtrudeGeometry(profile, {
    depth: 0.105,
    bevelThickness: 0.014,
    bevelSize: 0.013,
    bevelSegments: 3,
    curveSegments: 8,
  }).translate(0, 0, -0.0525);
}

let housing: ExtrudeGeometry | undefined;
export function makeCalipers(color: string | undefined, envMap: Texture) {
  const material = new MeshStandardMaterial({
    name: "caliper",
    color: color ?? "#717b86",
    roughness: 0.35,
    metalness: 0.32,
    envMap,
    envMapIntensity: 0.55,
  });
  function mount(pivot: Group, diameter: number) {
    const brake = new Group();
    brake.position.copy(pivot.position);
    const mesh = new Mesh((housing ??= caliperGeometry()), material);
    mesh.scale.setScalar(diameter);
    mesh.rotation.y = (Math.sign(pivot.position.z) * Math.PI) / 2;
    mesh.position.x = -Math.sign(pivot.position.x) * 0.014;
    brake.add(mesh);
    return brake;
  }
  return { mount, dispose: () => material.dispose() };
}

// Generated bodies use a separate tyre, optional tread and metal wheel parts.
export function tunedWheelParts(items: VehiclePart[], setup: WheelSetup) {
  const wheels = items.filter((part) => part.wheel !== undefined);
  if (setup.source) return wheels.filter((p) => p.finish === "rubber");
  const { color, caliper } = setup;
  if (setup.brakes) {
    // Generated stock rims have a solid metal backing in place of a rotor.
    return wheels
      .filter((p) => p.finish === "rubber" || p.shape !== "cylinder" || p.s[0] <= 0.3)
      .map((p) => (color && p.finish !== "rubber" ? { ...p, color } : p));
  }
  if (!color && !caliper) return wheels;
  return wheels.map((p): VehiclePart => {
    if (p.finish === "rubber") return p;
    if (p.shape === "cylinder" && p.s[0] > 0.3) {
      if (!caliper) return p;
      // Replace the solid backing of the stock wheel with a recessed disc.
      const [x, y, z] = VEHICLE_DEFINITIONS[setup.model].wheels[p.wheel!]!;
      const diameter = p.s[0] * 0.72;
      return { ...p, p: [x - Math.sign(x) * 0.04, y, z], s: [diameter, 0.015, diameter] };
    }
    return color ? { ...p, color } : p;
  });
}
