import {
  CAR_BLUEPRINTS,
  isSportBody,
  sculptedNose,
  type BlueprintModel,
} from "../vehicles/blueprints.ts";
import type { VehicleDefinition } from "../vehicles/definitions";
import type { Vec3 } from "../world/layout";
import type { VehiclePart } from "./vehicles";
import { bajaBody } from "./baja-ev.ts";
import type { BlueprintShape } from "./blueprint-geometry";

/** Hollow painted shells and dark glazing, using the same material language as the city bus. */
function standardBody(
  model: BlueprintModel,
  d: VehicleDefinition,
  color: string,
  emptyBed: boolean,
) {
  const b = CAR_BLUEPRINTS[model],
    parts: VehiclePart[] = [];
  const dark = "#101d29",
    chrome = "#b6c7cf",
    glass = "#183441";
  const half = b.length / 2,
    shellX = b.width / 2 - 0.055;
  const [rear, front] = b.cabin,
    [roofRear, roofFront] = b.roofEnds;
  const pickup = model === "pickup" || model === "double-cabin";
  const open = model === "convertible";
  const sporty = isSportBody(model);
  const ev = model === "city-car",
    van = model === "angkot";
  const add = (p: Vec3, s: Vec3, paint: string, extra: Partial<VehiclePart> = {}) =>
    parts.push({ p, s, color: paint, shape: "coach", finish: "autoPaint", ...extra });
  const shape = (section: string, x = 0, paint = color, extra: Partial<VehiclePart> = {}) =>
    add([x, 0, 0], [1, 1, 1], paint, {
      shape: `${model}-${section}${x < 0 ? "-left" : ""}` as BlueprintShape,
      ...extra,
    });
  const beam = (
    a: Vec3,
    c: Vec3,
    thickness: number,
    paint: string,
    extra: Partial<VehiclePart> = {},
  ) => {
    const dx = c[0] - a[0],
      dy = c[1] - a[1],
      dz = c[2] - a[2];
    add(
      a.map((n, i) => (n + c[i]!) / 2) as Vec3,
      [thickness, Math.hypot(dx, dy, dz), thickness],
      paint,
      { rx: Math.atan2(dz, dy), rz: -Math.atan2(dx, Math.hypot(dy, dz)), ...extra },
    );
  };
  // Recess the floor between the axles. The bumpers and arches sit higher than the footwell.
  const sillRear = b.axles[0]! + b.radius + 0.1,
    sillFront = b.axles[1]! - b.radius - 0.1;
  const sillLength = sillFront - sillRear,
    sillCenter = (sillRear + sillFront) / 2;
  add([0, 0.265, sillCenter], [b.width - 0.29, 0.09, sillLength], dark, { finish: "rubber" });
  for (const end of [-1, 1]) {
    const inner = end > 0 ? sillFront : -sillRear;
    const length = half - inner - 0.12;
    add([0, 0.39, end * (inner + length / 2)], [b.width - 0.61, 0.116, length], dark, {
      finish: "plastic",
    });
  }
  for (const side of [1, -1]) {
    for (const axle of b.axles) {
      const height = b.radius + 0.19;
      add(
        [side * (shellX - 0.33), 0.32 + height / 2, axle],
        [0.06, height, 2 * b.radius + 0.17],
        "#151a20",
        { shape: "box", finish: "rubber" },
      );
    }
    add([side * (shellX - 0.037), 0.323, sillCenter], [0.171, 0.15, sillLength + 0.048], color, {
      shape: "bevel",
    });
    if (sporty)
      add([side * shellX, 0.26, sillCenter], [0.135, 0.043, sillLength], dark, {
        finish: "plastic",
      });
  }
  shape("hood");
  if (!pickup && !sporty) shape("boot");
  if (!open) shape("roof", 0, ev ? dark : color);
  shape("windshield", 0, glass, { finish: "autoGlass" });
  if (!open) shape("backlight", 0, glass, { finish: "autoGlass" });

  for (const side of [1, -1]) {
    const x = side * shellX;
    shape("flank", x);
    if (!open) shape("quarter", x, glass, { finish: "autoGlass" });
    const topX = x - side * 0.15;
    beam(
      [x - side * 0.035, b.belt, front],
      [topX, b.roof - 0.035, roofFront],
      0.08,
      ev ? dark : color,
    );
    if (!open)
      beam(
        [x - side * 0.035, b.belt, rear],
        [topX, b.roof - 0.035, roofRear],
        0.095,
        ev ? dark : color,
      );
    if (!open)
      beam(
        [topX, b.roof - 0.045, roofRear],
        [topX, b.roof - 0.045, roofFront],
        0.065,
        ev ? dark : color,
      );
    for (const [row, [start, end]] of b.doors.entries()) {
      const door = row * 2 + (side === 1 ? 0 : 1),
        middle = (start + end) / 2;
      shape(`door${row}`, x, color, { door });
      if (!open) shape(`glass${row}`, x, glass, { finish: "autoGlass", door });
      add([x, b.belt + 0.015, middle], [0.085, 0.045, end - start - 0.015], dark, {
        door,
        finish: "plastic",
      });
      // The B-pillar is part of the moving door; there is no opaque cabin box behind it.
      // Wide enough to overlap the door seam, so no sliver of background shows between the panes.
      const pillarZ = Math.max(start - 0.01, roofRear + 0.025);
      if (!open && pillarZ < roofFront)
        beam([x - side * 0.03, b.belt, pillarZ], [topX, b.roof - 0.06, pillarZ], 0.14, dark, {
          door,
        });
      if (ev) {
        // Mount the vertical handle directly on the sloping rear window pillar.
        beam(
          [x - side * 0.004, b.belt + 0.046, pillarZ],
          [x - side * 0.034, b.belt + 0.274, pillarZ],
          0.049,
          "#60717c",
          { door, finish: "metal" },
        );
      } else {
        add([x + side * 0.053, b.belt - 0.16, start + 0.22], [0.035, 0.055, 0.23], chrome, {
          door,
          finish: "metal",
        });
      }
      if (van) {
        add([x + side * 0.045, 0.99, middle], [0.02, 0.15, end - start - 0.03], "#e5c84d", {
          door,
        });
        if (row === 1)
          beam([x - side * 0.03, b.belt, middle], [topX, b.roof - 0.06, middle], 0.065, color, {
            door,
          });
      }
    }
    const mirrorZ = front - 0.24;
    add([x + side * 0.07, b.belt + 0.09, mirrorZ], [0.2, 0.04, 0.07], dark);
    add([x + side * 0.17, b.belt + 0.13, mirrorZ], [0.27, 0.15, 0.24], ev ? dark : color, {
      shape: "sphere",
    });
    add([x + side * 0.16, b.belt + 0.095, mirrorZ], [0.25, 0.055, 0.21], dark, {
      finish: "plastic",
    });
    add([x + side * 0.17, b.belt + 0.13, mirrorZ - 0.117], [0.17, 0.088, 0.018], chrome, {
      finish: "metal",
      detail: true,
    });
    if (model === "mpv" || model === "luxury-van" || model === "double-cabin")
      add([side * (shellX + 0.02), 0.38, sillCenter], [0.15, 0.1, sillLength], dark, {
        finish: "rubber",
      });
    if (model === "mpv")
      add([side * (shellX - 0.165), b.roof + 0.012, -0.45], [0.065, 0.064, 2.35], chrome, {
        finish: "metal",
      });
    if (van) {
      add([x + side * 0.03, 0.99, -1.61], [0.03, 0.15, 1.18], "#e5c84d");
      add([x + side * 0.04, 0.34, -0.26], [0.23, 0.1, 1.18], chrome, { finish: "metal" });
    }
  }
  // Keep lenses ahead of the painted end caps, including when viewed from a low chase camera.
  const passengerCar = !ev && !van && !pickup;
  const sculpted = sculptedNose(model);
  for (const end of [1, -1]) {
    if (end === -1 && sporty) {
      shape("tail");
      add([0, 0.56, -half - 0.031], [0.466, 0.144, 0.034], dark, { finish: "plastic" });
      add([0, b.belt - 0.274, -half - 0.034], [0.107, 0.052, 0.022], chrome, { finish: "metal" });
      add([0, 0.367, -half + 0.064], [b.width - 0.52, 0.13, 0.194], dark, { finish: "rubber" });
      for (const suffix of ["", "-left"]) {
        shape("tailLens" + suffix, 0, "#4a1321", { finish: "plastic" });
        shape("tailLed" + suffix, 0, "#f52a3e", { finish: "paint" });
        shape("tailVent" + suffix, 0, "#15202a", { finish: "plastic" });
      }
      continue;
    }
    if (end === 1 && sculpted) {
      shape("nose");
      shape("grille", 0, "#17232f", { finish: "plastic" });
      const lamp = d.headlights.y;
      if (model === "luxury-van") {
        for (let j = -7; j <= 7; j++) {
          const x = j * 0.063,
            bottom = 0.446 + 0.105 * (x / 0.46) ** 6;
          add(
            [x, (bottom + lamp) / 2, half + 0.072 - 0.065 * x * x],
            [0.017, lamp - bottom, 0.015],
            chrome,
            { shape: "box", finish: "metal" },
          );
        }
      } else
        for (let y = 0.452; y < lamp - 0.015; y += 0.045) {
          const width = 0.78 + Math.min(0.135, (y - 0.45) * 1.5);
          add([0, y, half + 0.067], [width, 0.01, 0.012], y + 0.05 >= lamp ? chrome : "#54616c", {
            shape: "box",
            finish: "metal",
            detail: true,
          });
        }
      add([0, lamp - 0.047, half + 0.083], [0.093, 0.017, 0.093], chrome, {
        shape: "cylinder",
        rx: Math.PI / 2,
        finish: "metal",
      });
      for (const side of [-1, 1]) {
        for (const [section, paint] of [
          ["lens", "#142130"],
          ["daylight", "#e5f4ff"],
          ["intake", "#1b2731"],
        ] as const)
          shape(section + (side < 0 ? "-left" : ""), 0, paint, {
            finish: section === "intake" ? "plastic" : "metal",
          });
        for (const offset of [0.585, 0.721]) {
          const z = half + 0.062 - 0.065 * offset ** 2 - 0.128 * offset ** 6;
          const y = lamp - 0.029 + 0.12 * (offset - 0.585);
          add([side * offset, y, z], [0.091, 0.026, 0.091], "#9fbaca", {
            shape: "cylinder",
            rx: Math.PI / 2,
            ry: side * 0.18,
            finish: "metal",
            detail: true,
          });
          add([side * offset, y, z + 0.01], [0.063, 0.021, 0.063], "#536e8a", {
            shape: "cylinder",
            rx: Math.PI / 2,
            ry: side * 0.18,
            finish: "glass",
            detail: true,
          });
        }
      }
      add([0, 0.545, half + 0.088], [0.46, 0.132, 0.02], "#242e36", { finish: "plastic" });
      continue;
    }
    const top = end === 1 ? b.belt - (model === "sport" ? 0.3 : 0.16) : b.belt - 0.07;
    add([0, (top + 0.31) / 2, end * (half - 0.137)], [b.width - 0.16, top - 0.31, 0.29], color);
    add([0, 0.365, end * (half - 0.095)], [b.width - 0.2, 0.145, 0.26], dark, {
      finish: "plastic",
    });
    add([0, 0.435, end * (half - 0.053)], [b.width - 0.23, 0.069, 0.165], color);
    add([0, 0.56, end * (half + 0.035)], [0.46, 0.146, 0.022], "#11161b", { finish: "plastic" });
  }
  const lamp = d.headlights.y;
  if (!ev && !sculpted) {
    const width = 0.96;
    add([0, lamp - 0.088, half + 0.013], [width, 0.29, 0.065], "#151c22", { finish: "plastic" });
    for (let i = -2; i <= 2; i++)
      add(
        [0, lamp - 0.085 + i * 0.044, half + 0.048],
        [width - 0.075 - 0.02 * Math.abs(i), 0.011, 0.012],
        i === 2 ? chrome : "#48505a",
        { finish: "metal", detail: true, shape: "box" },
      );
    add([0, lamp - 0.048, half + 0.06], [0.1, 0.1, 0.021], chrome, {
      shape: "cylinder",
      rx: Math.PI / 2,
      finish: "metal",
    });
  }
  if (passengerCar && !sporty) {
    add([0, lamp, -half - 0.012], [b.width - 0.28, 0.145, 0.04], "#351d29", { finish: "plastic" });
    add([0, lamp + 0.04, -half - 0.036], [b.width - 0.38, 0.022, 0.013], "#de3843", {
      finish: "paint",
    });
    add([0, lamp - 0.053, -half - 0.04], [0.17, 0.044, 0.02], chrome, { finish: "metal" });
    add([0, lamp + 0.175, -half + 0.015], [b.width - 0.32, 0.051, 0.11], color);
    if (!sculpted) add([0, 0.49, half + 0.017], [1.15, 0.13, 0.04], dark, { finish: "plastic" });
  }
  for (const side of [-1, 1]) {
    const x = side * d.headlights.x;
    const vertical = ev || model === "pickup";
    if (!sculpted)
      add(
        [x, lamp, half + 0.016],
        [vertical ? 0.335 : 0.49, vertical ? 0.345 : 0.16, 0.068],
        "#14202b",
        { finish: "plastic", rz: vertical ? 0 : side * 0.095 },
      );
    if (!vertical && !sculpted) {
      for (const offset of [-0.08, 0.065])
        add([x + side * offset, lamp - 0.015, half + 0.054], [0.082, 0.026, 0.082], "#9fbaca", {
          shape: "cylinder",
          rx: Math.PI / 2,
          finish: "metal",
          detail: true,
        });
      add([x + side * 0.196, lamp - 0.01, half + 0.053], [0.028, 0.093, 0.02], "#f2b865", {
        rz: -side * 0.23,
        finish: "metal",
        detail: true,
      });
    }
    if (passengerCar) {
      if (!sculpted)
        add([side * 0.723, 0.54, half + 0.016], [0.288, 0.16, 0.052], dark, {
          finish: "plastic",
          rz: -side * 0.13,
        });
      if (!sculpted)
        add([side * 0.717, 0.489, half + 0.044], [0.19, 0.024, 0.013], chrome, {
          finish: "metal",
          detail: true,
        });
      add([side * 0.69, 0.372, -half - 0.036], [0.226, 0.085, 0.048], chrome, { finish: "metal" });
      add([side * 0.69, 0.372, -half - 0.061], [0.19, 0.054, 0.015], dark, { finish: "rubber" });
      if (!sporty)
        add([side * 0.713, 0.51, -half - 0.012], [0.255, 0.032, 0.029], "#a5222d", {
          finish: "plastic",
        });
    }
    if (sporty) continue;
    add(
      [x, lamp, -half - 0.019],
      [vertical ? 0.245 : 0.484, vertical ? 0.31 : 0.172, 0.061],
      "#7d1225",
      { finish: "plastic" },
    );
    add(
      [x - side * 0.053, lamp - 0.047, -half - 0.053],
      [vertical ? 0.084 : 0.222, 0.023, 0.014],
      "#d7dcde",
      { finish: "metal", detail: true },
    );
    add(
      [x + side * (vertical ? 0.08 : 0.182), lamp - 0.015, -half - 0.054],
      [0.033, vertical ? 0.23 : 0.11, 0.015],
      "#ef3546",
      { finish: "plastic" },
    );
  }
  if (ev) {
    // Continuous smoked panel with a recessed light signature, below the edge of the hood.
    add([0, 1.043, half + 0.009], [b.width - 0.29, 0.102, 0.044], "#213342", { finish: "plastic" });
    add([0, 1.053, half + 0.031], [b.width - 0.34, 0.026, 0.012], "#d1edf5", { finish: "metal" });
    add([0, 1.054, half + 0.039], [0.102, 0.069, 0.013], chrome, { finish: "metal" });
    add([0, 1.12, -half - 0.009], [b.width - 0.35, 0.057, 0.03], "#9e1631", { finish: "plastic" });
    for (const side of [-1, 1]) {
      const x = side * d.headlights.x;
      add([x, lamp, half + 0.052], [0.269, 0.277, 0.027], "#738797", { finish: "metal" });
      add([x, lamp + 0.005, half + 0.067], [0.23, 0.225, 0.017], "#253847", { finish: "plastic" });
      add([x, lamp - 0.025, half + 0.079], [0.139, 0.025, 0.139], "#d3e9ef", {
        shape: "cylinder",
        rx: Math.PI / 2,
        finish: "metal",
      });
      add([x, lamp - 0.026, half + 0.092], [0.099, 0.014, 0.099], "#789aaf", {
        shape: "cylinder",
        rx: Math.PI / 2,
        finish: "glass",
      });
    }
  }
  if (open) {
    add([0, b.roof - 0.044, roofFront], [b.width - 0.36, 0.065, 0.081], dark, {
      finish: "plastic",
    });
    for (const side of [-1, 1]) {
      add([side * 0.47, 1.35, -0.73], [0.56, 0.47, 0.28], color, { shape: "hood", ry: Math.PI });
      add([side * 0.47, 1.57, -0.67], [0.43, 0.085, 0.11], dark, { finish: "rubber" });
    }
  }
  if (model === "sport") {
    shape("spoiler", 0, "#25354a", { finish: "autoPaint" });
    // Vented fastback, following the back glass rather than floating above the roof.
    for (let j = 0; j < 6; j++) {
      const t = 0.08 + j * 0.115;
      const z = rear + (roofRear - rear) * t;
      const y = b.belt + (b.roof - 0.045 - b.belt) * t;
      for (const side of [-1, 1]) {
        add(
          [side * (0.416 - 0.033 * t), y + 0.025, z - 0.05],
          [0.756 - 0.073 * t, 0.048, 0.132],
          "#23313d",
          { rx: -0.43, finish: "autoPaint" },
        );
      }
    }
    for (const side of [-1, 1])
      add([side * 0.63, b.belt - 0.015, -half + 0.19], [0.069, 0.147, 0.145], dark, {
        rx: -0.18,
        finish: "plastic",
      });

    for (const side of [-1, 1])
      for (const offset of [0.19, 0.39])
        add([side * offset, 0.352, -half - 0.041], [0.03, 0.147, 0.101], "#303a44", {
          rx: 0.24,
          detail: true,
          finish: "plastic",
        });
  }
  if (pickup) {
    const bedFront = rear - 0.08,
      bedBack = -half + 0.12,
      middle = (bedFront + bedBack) / 2;
    add(
      [0, 0.62, middle],
      [b.width - 0.2, 0.09, bedFront - bedBack],
      model === "pickup" ? color : dark,
    );
    add([0, 1.0, bedFront], [b.width - 0.2, 0.72, 0.08], color);
    add([0, 0.91, bedBack], [b.width - 0.16, 0.55, 0.09], color);
    for (const side of [-1, 1]) {
      add(
        [side * shellX, b.belt - 0.17, middle],
        [0.12, 0.065, bedFront - bedBack],
        model === "pickup" ? color : dark,
      );
      for (const y of [0.83, 0.96])
        add([side * (shellX + 0.031), y, middle], [0.02, 0.024, bedFront - bedBack - 0.1], color, {
          detail: true,
        });
    }
    for (const x of [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6])
      add([x, 0.68, middle], [0.024, 0.018, bedFront - bedBack - 0.05], chrome, { detail: true });
    add([0, b.belt - 0.28, -half - 0.005], [0.26, 0.07, 0.02], dark, { detail: true });
    if (!emptyBed)
      add([0, 0.91, bedBack + 0.48], [0.66, 0.46, 0.64], "#ba9a68", {
        finish: "cardboard",
        detail: true,
      });
  }
  if (van) {
    add([0, b.roof + 0.075, 1.1], [0.72, 0.12, 0.18], "#f3d465");
    add([0, b.roof + 0.075, 1.2], [0.54, 0.065, 0.015], dark);
    for (const x of [-0.52, 0, 0.52])
      add([x, b.roof + 0.065, -0.3], [0.025, 0.025, 2.9], color, { detail: true });
  }
  return parts;
}

export function blueprintBody(
  model: BlueprintModel,
  d: VehicleDefinition,
  color: string,
  emptyBed: boolean,
) {
  const parts = model === "baja-ev" ? bajaBody(color) : standardBody(model, d, color, emptyBed);
  const b = CAR_BLUEPRINTS[model],
    front = b.cabin[1],
    sporty = isSportBody(model);
  const dark = "#101d29";
  const add = (p: Vec3, s: Vec3, paint: string, extra: Partial<VehiclePart> = {}) =>
    parts.push({ p, s, color: paint, shape: "coach", finish: "autoPaint", ...extra });
  // Seats and controls use the actual player anchors. Pickup retains its two rear bed seats.
  for (const [i, seat] of d.seats.entries()) {
    const [x, y, z] = seat.cushion;
    const upholstery = model === "pickup" && i > 1 ? "#725e42" : sporty ? "#27303c" : "#4a555c";
    add([x, y - 0.055, z], [0.68, 0.12, 0.64], upholstery, { finish: "fabric", detail: true });
    if (model === "pickup" && i > 1) continue;
    add([x, y + 0.29, z - 0.3], [0.64, 0.65, 0.13], upholstery, {
      finish: "fabric",
      rx: -0.08,
      detail: true,
    });
    add([x, y + 0.72, z - 0.33], [0.38, 0.22, 0.15], upholstery, {
      finish: "fabric",
      detail: true,
    });
  }
  const driver = d.seats[0]!;
  add([0, 1.15, front - 0.17], [b.width - 0.25, 0.18, 0.3], dark, {
    finish: "plastic",
    detail: true,
  });
  add([driver.cushion[0], driver.grips[0][1], driver.grips[0][2]], [0.59, 0.59, 0.59], dark, {
    shape: "ring",
    rx: -0.38,
    finish: "rubber",
    detail: true,
  });
  if (model !== "baja-ev")
    for (const side of [-1, 1])
      add([side * 0.44, b.belt + 0.04, front + 0.008], [0.53, 0.022, 0.025], dark, {
        rz: side * 0.1,
        detail: true,
      });
  return parts;
}
