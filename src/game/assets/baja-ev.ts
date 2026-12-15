import { CAR_BLUEPRINTS } from "../vehicles/blueprints.ts";
import type { BlueprintShape } from "./blueprint-geometry";
import type { VehiclePart } from "./vehicles";
import type { Vec3 } from "../world/layout";

export function bajaBody(color: string) {
  const parts: VehiclePart[] = [];
  const dark = "#232930",
    glass = "#102236";
  const panel = (shape: BlueprintShape, paint = color, door?: number) =>
    parts.push({
      shape,
      p: [0, 0, 0],
      s: [1, 1, 1],
      color: paint,
      finish: paint === glass ? "autoGlass" : paint === color ? "brushedSteel" : "plastic",
      ...(door === undefined ? {} : { door }),
    });
  const trim = (p: Vec3, s: Vec3, paint = dark, rx = 0) =>
    parts.push({ shape: "box", p, s, color: paint, finish: "plastic", rx });
  for (const name of ["nose", "hood", "roof", "tail"] as const) panel(`baja-ev-${name}`);
  panel("baja-ev-windshield", glass);
  panel("baja-ev-backlight", glass);
  panel("baja-ev-boot", dark);
  panel("baja-ev-grille", dark);
  panel("baja-ev-daylight", "#eef9ff");
  panel("baja-ev-tailLed", "#de2332");
  trim([0, 0.309, 0], [2.048, 0.13, 2.316]);
  trim([0, 0.724, -1.132], [1.98, 0.81, 0.069]);
  trim([0, 0.514, 2.894], [1.25, 0.154, 0.016], "#0e151a");
  for (const y of [0.47, 0.51, 0.55]) trim([0, y, 2.908], [1.24, 0.011, 0.012], "#333c44");
  trim([0, 0.55, -2.9], [0.514, 0.171, 0.048]);
  for (const [column, side] of [1, -1].entries()) {
    const suffix = side < 0 ? "-left" : "";
    panel(`baja-ev-flank${suffix}`);
    panel(`baja-ev-flare${suffix}`, "#363d47");
    panel(`baja-ev-trim${suffix}`, dark);
    panel(`baja-ev-quarter${suffix}`, glass);
    panel(`baja-ev-mirror${suffix}`, dark, column);
    panel(`baja-ev-door0${suffix}`, color, column);
    panel(`baja-ev-glass0${suffix}`, glass, column);
    panel(`baja-ev-door1${suffix}`, color, column + 2);
    panel(`baja-ev-glass1${suffix}`, glass, column + 2);
    trim([side * 1.006, 0.355, 0], [0.134, 0.105, 2.29]);
    for (const axle of CAR_BLUEPRINTS["baja-ev"].axles)
      trim([side * 0.714, 0.667, axle], [0.042, 0.715, 1.18], "#11171d");
    parts.push({
      shape: "box",
      p: [side * 0.794, 0.672, 2.852],
      s: [0.266, 0.032, 0.012],
      color: "#aeb7bc",
      ry: side * 0.217,
      finish: "metal",
    });
  }
  const b = CAR_BLUEPRINTS["baja-ev"];
  const slope = (b.roof - (b.belt + (0.032 * b.length) / 2)) / (b.roofEnds[0] + b.length / 2);
  for (let i = 0; i < 16; i++) {
    const z = -1.225 - i * 0.103;
    trim(
      [0, b.roof + (z - b.roofEnds[0]) * slope + 0.002, z],
      [1.56 + i * 0.014, 0.007, 0.014],
      "#41474d",
      -Math.atan(slope),
    );
  }
  return parts;
}
