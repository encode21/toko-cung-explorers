import type { VehiclePart } from "./vehicles";
import type { Vec3 } from "../world/layout";
import type { MotorcycleModel } from "../vehicles/motorcycles";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions.ts";
import { trafficDriverParts } from "./vehicle-driver.ts";

/** The Blender shell is stationary. Wheels still use the shared steering and spin pivots. */
export function motorcycleParts(
  model: MotorcycleModel | "viar",
  color: string,
  rider: boolean,
): VehiclePart[] {
  const d = VEHICLE_DEFINITIONS[model];
  // The Panigale carries its complete wheel meshes in the GLB.
  if (model === "cung-eclipse") return rider ? trafficDriverParts(d, true) : [];
  const parts: VehiclePart[] = [];
  const retro = model === "motorcycle";
  const sport = model === "sport-bike";
  const rim = model === "scooter" ? "#ae9065" : retro ? "#bfc7c9" : "#536373";
  const r = d.wheelRadius;
  d.wheels.forEach(([x, y, z], wheel) => {
    const add = (p: Vec3, s: Vec3, c: string, extra: Partial<VehiclePart>) =>
      parts.push({ p, s, color: c, finish: "metal", wheel, rim: c === rim, ...extra });
    const tire: Vec3 = [r * 2, r * 2, sport && wheel === 0 ? 0.91 : 0.74];
    add([x, y, z], tire, "#292e32", { shape: "motoTire", ry: Math.PI / 2, finish: "rubber" });
    add([x, y, z], tire, "#101317", {
      shape: "motoTread",
      ry: Math.PI / 2,
      finish: "rubber",
      detail: true,
    });
    add([x, y, z], [0.105, 0.18, 0.105], "#38414a", { shape: "cylinder", rz: Math.PI / 2 });
    if (model === "viar" && z < 0) {
      const side = Math.sign(x);
      add([x, y, z], [r * 1.42, 0.123, r * 1.42], rim, { shape: "cylinder", rz: Math.PI / 2 });
      add([x + side * 0.068, y, z], [r * 0.91, 0.022, r * 0.91], "#242f3a", {
        shape: "cylinder",
        rz: Math.PI / 2,
        rim: true,
      });
      add([x + side * 0.084, y, z], [0.121, 0.031, 0.121], "#bac5c6", {
        shape: "cylinder",
        rz: Math.PI / 2,
      });
      return;
    }
    const count = retro ? 8 : sport ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const t = (i * Math.PI * 2) / count;
      add(
        [x, y + Math.cos(t) * r * 0.39, z + Math.sin(t) * r * 0.39],
        [0.054, r * 0.68, retro ? 0.023 : 0.032],
        rim,
        { shape: "box", rx: t + 0.16 },
      );
    }
    for (const side of [-1, 1]) {
      add([side * 0.051, y, z], [r * 1.49, r * 1.49, 0.56], rim, {
        shape: "motoRim",
        ry: Math.PI / 2,
      });
      add([side * 0.052, y, z], [r * 1.36, r * 1.36, 0.19], retro ? color : "#d4d8d8", {
        shape: "motoRim",
        ry: Math.PI / 2,
        detail: true,
        rim: true,
      });
      const diameter = r * (z > 0 ? 1.06 : 0.84);
      add([0.091 + side * 0.003, y, z], [diameter, diameter, 1], "#afb6b9", {
        shape: "motoDisc",
        ry: (side * Math.PI) / 2,
      });
    }
    for (let i = 0; i < 5; i++) {
      const t = (i * Math.PI * 2) / 5;
      add(
        [0.087, y + Math.cos(t) * 0.072, z + Math.sin(t) * 0.072],
        [0.012, 0.09, 0.02],
        "#596067",
        { shape: "box", rx: t, detail: true },
      );
    }
    parts.push({
      p: [0.101, y + 0.05, z - 0.108],
      s: [0.046, 0.11, 0.054],
      color: sport ? "#cb4230" : "#6c7274",
      shape: "bevel",
      finish: "metal",
    });
  });
  if (rider) parts.push(...trafficDriverParts(d, true));
  return parts;
}
