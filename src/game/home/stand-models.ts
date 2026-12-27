import type { Finish } from "@/game/assets/parts";
import { part } from "./decor-part";
import { HOME_ITEMS, type HomeItem } from "./design";
import { cyl, fixture, glow, rod, sides, type LampPart, type Point } from "./lamp-details";

const graphite = "#232832",
  black = "#14171f",
  steel = "#8da4b2",
  porcelain = "#f6f4eb",
  glass = "#91bdca";

function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  finish: Finish = "metal",
) {
  return part([x, y, z], [w, h, d], color, finish, "box");
}

// Join the rails at their ends so no faces overlap in the corners.
function border(w: number, d: number, y: number, height: number, width: number, color: string) {
  return sides.flatMap((s) => [
    box((s * (w - width)) / 2, y, 0, width, height, d, color),
    box(0, y, (s * (d - width)) / 2, w - width * 2, height, width, color),
  ]);
}

function panes(w: number, d: number, top: number, bottom = 0.14, tint = glass) {
  const height = top - bottom;
  return sides.flatMap((s) => [
    box((s * (w - 0.012)) / 2, bottom + height / 2, 0, 0.012, height, d - 0.024, tint, "window"),
    box(0, bottom + height / 2, (s * (d - 0.012)) / 2, w, height, 0.012, tint, "window"),
  ]);
}

// Frameless smoked cover on a walnut plinth. The low rails stop at the entrance.
function walnutCase(w: number, d: number, h: number) {
  return [
    box(0, 0.024, 0, w - 0.09, 0.048, d - 0.09, "#673624", "wood"),
    part([0, 0.062, 0], [w, 0.046, d], "#b86c44", "wood"),
    box(0, 0.094, 0, w - 0.12, 0.018, d - 0.12, "#84452d", "wood"),
    box(0, 0.116, 0, w - 0.28, 0.04, d - 0.28, graphite),
    box(0, 0.138, 0, w - 0.4, 0.004, d - 0.4, "#bdbcb9", "terrazzo"),
    ...panes(w - 0.22, d - 0.22, h - 0.014, 0.103, "#76818a"),
    box(0, h - 0.007, 0, w - 0.22, 0.014, d - 0.22, "#88939a", "window"),
    ...sides.flatMap((s) => [
      box(s * (w / 2 - 0.19), 0.197, 0, 0.1, 0.122, d - 0.58, graphite),
      box(s * (w / 2 - 0.134), 0.171, 0, 0.02, 0.116, d - 0.77, steel),
      box(s * (w / 2 - 0.137), 0.243, 0, 0.02, 0.027, d - 0.7, "#cedbdd"),
      box(s * (w / 2 - 0.137), 0.174, 0, 0.029, 0.036, d - 0.7, "#5d6b76"),
    ]),
    box(0, 0.197, -d / 2 + 0.19, w - 0.56, 0.122, 0.1, graphite),
    box(0, 0.197, -d / 2 + 0.136, w - 0.74, 0.072, 0.012, steel),
  ];
}

function showcase(w: number, d: number, h: number, luminousFloor: boolean): LampPart[] {
  // Leave room for the trim along the outer face.
  w -= 0.008;
  d -= 0.008;
  const frame = luminousFloor ? "#537383" : graphite;
  const postHeight = h - 0.2;
  const parts: LampPart[] = [
    box(0, 0.027, 0, w - 0.06, 0.054, d - 0.06, black),
    box(0, 0.088, 0, w, 0.068, d, frame),
    ...border(w, d, 0.131, 0.018, 0.061, frame),
    ...panes(w - 0.06, d - 0.06, h - 0.06),
    ...border(w, d, h - 0.03, 0.06, 0.06, frame),
  ];
  for (const sx of sides)
    for (const sz of sides) {
      const x = sx * (w / 2 - 0.03),
        z = sz * (d / 2 - 0.03);
      parts.push(
        box(x, 0.14 + postHeight / 2, z, 0.06, postHeight, 0.06, frame),
        box(x - sx * 0.025, 0.14 + postHeight / 2, z - sz * 0.025, 0.026, postHeight, 0.026, steel),
      );
      if (!luminousFloor) {
        const mid = 0.14 + postHeight / 2;
        parts.push(
          box(x, mid, z + sz * 0.029, 0.018, postHeight, 0.006, steel),
          box(x + sx * 0.029, mid, z, 0.006, postHeight, 0.018, steel),
        );
      }
    }
  if (luminousFloor) {
    parts.push(
      box(0, h - 0.02, 0, w - 0.12, 0.012, d - 0.12, glass, "window"),
      ...border(w - 0.122, d - 0.122, 0.131, 0.018, 0.095, "#bdcdd6"),
      glow(box(0, 0.131, 0, w - 0.312, 0.018, d - 0.312, "#e6e5e1", "paint"), "#fff9e9"),
    );
    for (const s of sides) {
      parts.push(
        glow(
          box(
            s * (w / 2 - 0.03),
            (h + 0.06) / 2,
            d / 2 - 0.001,
            0.037,
            h - 0.157,
            0.008,
            porcelain,
          ),
          "#eefeff",
        ),
        glow(
          box(0, s > 0 ? h - 0.03 : 0.09, d / 2 - 0.001, w - 0.022, 0.037, 0.008, porcelain),
          "#eefeff",
        ),
      );
    }
  } else {
    const inset = w * 0.1;
    parts.push(
      box(0, 0.131, 0, w - 0.122, 0.018, d - 0.122, "#343f51", "paint"),
      ...border(w - inset, d - inset, 0.142, 0.004, 0.026, "#9ac4d2"),
      ...border(w - inset - 0.13, d - inset - 0.13, 0.142, 0.004, 0.016, steel),
      box(0, h - 0.03, 0, w - 0.12, 0.06, d - 0.12, porcelain, "paint"),
      glow(box(0, h - 0.07, 0, w - 0.22, 0.02, d - 0.22, "#d7e1e8", "paint"), "#fcfdff"),
      ...border(w - 0.12, d - 0.12, h - 0.066, 0.012, 0.048, steel),
      ...border(w + 0.004, d + 0.004, h - 0.03, 0.018, 0.008, steel).map((rail) =>
        glow(rail, "#c8f8ff"),
      ),
      ...border(w + 0.004, d + 0.004, 0.09, 0.012, 0.008, steel),
    );
  }
  return parts;
}

// The shared lathed shell mounted upside down has a rounded shoulder and
// twice the radial resolution of the small cylinders used for the lamps.
function disc(diameter: number, top: number, height: number, color: string) {
  return part([0, top - height / 2, 0], [diameter, height, diameter], color, "paint", "basin", {
    rx: Math.PI,
  });
}

function spot(sx: number, sz: number, radius: number, bike: boolean) {
  const dx = sx * 0.8,
    dz = sz * 0.6;
  const x = radius * dx,
    z = radius * dz;
  const center = bike ? 0.4 : 0.41;
  const at = (offset: number): Point => [x - dx * offset, center + 0.33 * offset, z - dz * offset];
  const yoke = { ry: Math.atan2(dx, dz) };
  return [
    cyl(x, 0.22, z, 0.217, 0.054, black),
    cyl(x, 0.256, z, 0.097, 0.028, graphite),
    part([x, 0.277, z], [0.22, 0.028, 0.033], black, "metal", "box", yoke),
    ...sides.map((s) =>
      part(
        [x + dz * s * 0.096, 0.341, z - dx * s * 0.096],
        [0.026, 0.148, 0.032],
        graphite,
        "metal",
        "box",
        yoke,
      ),
    ),
    rod(at(-0.105), at(0.055), 0.172, graphite),
    rod(at(-0.093), at(-0.067), 0.181, "#363f4d"),
    rod(at(0.055), at(0.091), 0.185, black),
    glow(rod(at(0.091), at(0.102), 0.145, "#cbdeea"), bike ? "#caffff" : "#fff5de"),
  ];
}

function turntable(diameter: number, bike: boolean, spotRadius: number) {
  const edge = bike ? graphite : porcelain;
  return [
    disc(diameter, 0.216, 0.216, edge),
    disc(diameter * 0.86, 0.226, 0.04, bike ? porcelain : black),
    disc(diameter * (bike ? 0.25 : 0.49), 0.23, 0.014, edge),
    ...(bike ? [] : [disc(diameter * 0.39, 0.234, 0.012, "#90edf2")]),
    ...sides.flatMap((sx) => sides.flatMap((sz) => spot(sx, sz, spotRadius, bike))),
  ];
}

function floodlight(x: number, z: number) {
  const sx = Math.sign(x),
    sz = Math.sign(z);
  const rx = sz * 0.64,
    ry = sx * sz * 0.31;
  const lens = (offset: number): Point => [
    x + offset * sz * Math.sin(ry),
    0.39 - offset * Math.sin(rx) * Math.cos(ry) * sz,
    z + offset * sz * Math.cos(rx) * Math.cos(ry),
  ];
  const joint: Point = [x, 0.25, z];
  return [
    ...sides.map((s) => rod([x + s * 0.144, 0.14, z + sz * 0.068], joint, 0.018, graphite)),
    rod([x, 0.14, z - sz * 0.115], joint, 0.018, graphite),
    box(x, 0.306, z, 0.034, 0.133, 0.034, graphite),
    part(lens(0), [0.399, 0.242, 0.088], graphite, "metal", "bevel", {
      rx,
      ry,
    }),
    glow(
      part(lens(-0.049), [0.34, 0.192, 0.017], "#cddde6", "paint", "box", {
        rx,
        ry,
      }),
      "#fff8e9",
    ),
    part(lens(0.051), [0.31, 0.112, 0.021], black, "metal", "box", { rx, ry }),
  ];
}

function tiled(w: number, d: number, checkered: boolean) {
  const columns = checkered ? 6 : 4,
    rows = checkered ? 10 : 7;
  const gap = checkered ? 0.002 : 0.033;
  const width = (w - 0.046) / columns,
    depth = (d - 0.046) / rows;
  const parts: LampPart[] = [
    box(0, 0.025, 0, w - 0.06, 0.05, d - 0.06, black),
    box(0, 0.084, 0, w, 0.068, d, graphite),
  ];
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const dark = (i + j) % 2 === 0;
      const color = checkered ? (dark ? black : "#f7f8f9") : dark ? "#78808b" : "#818995";
      parts.push(
        box(
          (i - (columns - 1) / 2) * width,
          0.129,
          (j - (rows - 1) / 2) * depth,
          width - gap,
          0.022,
          depth - gap,
          color,
          "paint",
        ),
      );
    }
  if (checkered) parts.push(...panes(w - 0.03, d - 0.03, 0.466, 0.118));
  for (const sx of sides)
    for (const sz of sides) {
      if (checkered) {
        const x = sx * (w / 2 - 0.022),
          z = sz * (d / 2 - 0.022);
        parts.push(
          box(x, 0.294, z, 0.024, 0.352, 0.024, steel),
          box(x, 0.485, z, 0.044, 0.03, 0.044, black),
        );
      } else {
        parts.push(...floodlight(sx * (w / 2 - 0.268), sz * (d / 2 - 0.278)));
      }
    }
  return parts;
}

function fixedStandParts(id: string, w: number, d: number, h: number): LampPart[] {
  switch (id) {
    case "etalasemobil04":
      return walnutCase(w, d, h);
    case "etalasemobil05":
      return showcase(w, d, h, true);
    case "etalasemotor03":
    case "etalasemobil02":
      return showcase(w, d, h, false);
    case "etalasemotor02":
    case "etalasemobil03":
      return tiled(w, d, id === "etalasemotor02");
    default:
      return [];
  }
}

function buildStand(item: HomeItem) {
  const [w, d, h] = item.size as [number, number, number];
  const spotRadius =
    item.id === "etalasemotor01" ? w * 0.406 : item.id === "etalasemobil01" ? w * 0.457 : 0;
  const parts = spotRadius
    ? turntable(w, item.stand === "motor", spotRadius)
    : fixedStandParts(item.id, w, d, h);
  const windows = parts.filter((part) => part.finish === "window");
  const solid = parts.filter((part) => part.finish !== "window");
  const spotlights = windows.length === 0;
  const sourceY = spotlights ? 1.7 : item.id === "etalasemobil05" ? 0.5 : h - 0.18;
  const light = item.device
    ? fixture([0, sourceY, 0], "#e1faff", solid, {
        power: item.stand === "car" ? 8 : 5,
        bulbGlow: spotlights ? 0.74 : 0.36,
      })
    : undefined;
  return { windows, solid, light, spotRadius };
}

export const standModels: Record<string, ReturnType<typeof buildStand>> = Object.fromEntries(
  HOME_ITEMS.filter((item) => item.stand).map((item) => [item.id, buildStand(item)]),
);
