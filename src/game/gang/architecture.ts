import { cityArchitecture, type CityArchitecture } from "@/game/world/city-architecture";
import type { OutdoorPart } from "@/game/world/OutdoorBatch";
import type { GangHouse } from "./model";
import { LEVEL_LOOK } from "@/game/warung/model";
import { WALL_COLOR, awningStripe, type WarungStyle } from "@/game/warung/decor";
import {
  warungBuildingHeight,
  warungFacadePanels,
  warungEnvelope,
  warungSignFront,
  WARUNG_AGEN_ANNEX,
  WARUNG_DOOR,
  WARUNG_SIGN,
} from "@/game/warung/storefront";

/** Fit the kampung house onto a smaller plot (city kavling): body size, and how deep the teras may reach. */
export type HouseFit = { width: number; depth: number; teras: number };

/**
 * Reuse the city's plaster, framed windows, pitched roofs and instanced material batches.
 * With `fit` the same house and per-level warung kit is squeezed onto a city lot: the body takes the lot size,
 * teras parts keep their layout but are scaled to `fit.teras` of their depth and to the body width.
 */
export function gangArchitecture(
  h: GangHouse,
  fit?: HouseFit,
  prologHome = false,
  finish: Pick<WarungStyle, "wall" | "awning"> | undefined = h.warung?.style,
): CityArchitecture {
  const level = h.warung?.lot === null ? h.warung.level : prologHome ? 1 : 0;
  const gangWarung = !!h.ownerId && h.warung?.lot === null;
  const enclosedTeras = gangWarung || prologHome;
  const paint = (gangWarung && finish && WALL_COLOR[finish.wall]) || h.style.paint.color;
  const height = warungBuildingHeight(level);
  // Kit coordinates below are authored for the kampung plot; `fit` maps them onto the lot.
  const width = level === 5 ? 14 : 10;
  const depth = fit?.depth ?? (level === 5 ? 11 : 9);
  const bodyWidth = fit ? Math.min(fit.width, width) : width;
  const shift = fit ? 0.3 : 2;
  const front = depth / 2;
  const out = enclosedTeras
    ? shopBody(bodyWidth, depth, height, level, h.style, !fit)
    : cityArchitecture({
        id: `gang-house-${h.number}`,
        kind: level === 5 ? "workshop" : "house",
        label: "",
        x: 0,
        z: 0,
        width: bodyWidth,
        depth,
        height,
        rotation: 0,
        color: h.style.paint.color,
      });
  const wall = out.masonry[0]!.color;
  for (const group of [out.masonry, out.trim, out.glazing])
    for (const p of group) {
      if (p.color === wall) p.color = paint;
      if (!enclosedTeras && p.p[1] > height + 0.1) p.color = h.style.roof.color;
    }
  // The city's fixed front fence is replaced by the player's chosen yard fence.
  for (const key of ["masonry", "trim"] as const)
    out[key] = out[key].filter((p) => !(p.p[2] > front + 0.6 && p.p[1] < 1.5));
  for (const group of [out.masonry, out.trim, out.glazing]) for (const p of group) p.p[2] -= shift;
  out.signs = [];
  // Kampung house front is z = 2.5; a fitted house maps teras offsets from its own front.
  const sx = bodyWidth / width,
    t = fit?.teras ?? 1,
    bodyFront = front - shift;
  const add = (
    group: "masonry" | "trim" | "glazing",
    p: OutdoorPart["p"],
    s: OutdoorPart["s"],
    color: string,
    extra: Partial<OutdoorPart> = {},
  ) => {
    if (!fit) return void out[group].push({ p, s, color, ...extra });
    if (p[2] < 0) return; // the back annex only fits the kampung plot
    out[group].push({
      p: [p[0] * sx, p[1], bodyFront + (p[2] - 2.5) * t],
      s: [s[0] > 1.5 ? s[0] * sx : s[0], s[1], s[2] > 1.5 ? s[2] * t : s[2]],
      color,
      ...extra,
    });
  };
  add("masonry", [0, 0.04, 4.8], [width + 0.4, 0.08, 5.5], "#b5b8ae");
  // A shaded teras with a glass cabinet, then larger stocked racks at Kelontong.
  if (level < 5 && !enclosedTeras) {
    add("trim", [0, 3.05, 5.1], [width + 0.5, 0.09, 5.4], h.style.roof.color, { rx: 0.06 });
    for (let x = -width / 2; x <= width / 2; x += 0.35)
      add("trim", [x, 3.1, 5.1], [0.035, 0.04, 5.4], "#b8afa0", { rx: 0.06 });
    for (const x of [-width / 2 + 0.2, width / 2 - 0.2])
      add("trim", [x, 1.48, 7.4], [0.16, 2.96, 0.16], "#76614a");
  }
  if (enclosedTeras) warungStorefront(out, bodyWidth, paint, level, fit, finish?.awning);
  if (h.ownerId && !enclosedTeras && h.warung?.lot == null) {
    add("trim", [-2.55, 0.48, 4.3], [3.8, 0.96, 1.25], "#8b7455");
    add("glazing", [-2.55, 1.22, 4.3], [3.7, 0.5, 1.2], h.warung ? "#98b1ae" : "#b7ae97"); // berdebu
    for (const x of [-4.39, -0.71]) add("trim", [x, 1.22, 4.3], [0.055, 0.58, 1.3], "#65736b");
    add("trim", [-2.55, 1.51, 4.3], [3.85, 0.055, 1.3], "#65736b");
    for (const y of [0.5, 1, 1.5]) {
      add("trim", [1.1, y, 3.3], [1.2, 0.08, 0.85], "#806f55");
      for (let i = 0; i < 3; i++)
        add(
          "trim",
          [0.75 + i * 0.35, y + 0.2, 3.3],
          [0.27, 0.32, 0.6],
          ["#a96a4f", "#97a37c", "#b8a277"][i]!,
        );
    }
  }
  if (level === 4) {
    const annex = WARUNG_AGEN_ANNEX;
    add(
      "masonry",
      [0, annex.height / 2, annex.z],
      [annex.width, annex.height, annex.depth],
      "#b2b8ad",
    );
    add(
      "trim",
      [0, annex.height + 0.1, annex.z],
      [annex.width + 0.5, 0.18, annex.depth + 0.4],
      h.style.roof.color,
    );
  }
  if (h.style.fence.id !== "none") {
    // A wide shop shares its side wall with the garage lane and garden path.
    const edge = width / 2 + (!fit && level === 5 ? 0.14 : 0.45);
    for (const x of [-edge, edge]) {
      for (const y of [0.45, 1.1]) add("trim", [x, y, 5], [0.09, 0.09, 5], h.style.fence.color);
      for (let z = 2.6; z <= 7.5; z += 0.38)
        add("trim", [x, 0.75, z], [0.07, 1.35, 0.08], h.style.fence.color);
    }
  }
  if (h.style.plants.id !== "none")
    for (const x of [-4.4, 4.4]) add("trim", [x, 0.3, 6.7], [0.7, 0.6, 0.7], "#a77f65");
  if (h.style.lamp.id !== "none")
    add("glazing", [0, 2.7, 2.8], [0.3, 0.4, 0.3], h.style.lamp.color);
  if (!enclosedTeras && !h.ownerId && !h.mine && !fit) {
    // A small enamel plaque on the porch beam, clear of the windows and roof.
    add("trim", [0, 2.73, 7.56], [3.55, 0.64, 0.12], "#856043");
    add("trim", [0, 2.73, 7.64], [3.43, 0.53, 0.06], "#357471");
  } else if (!enclosedTeras) add("trim", [0, 3.53, 7.42], [width, 1.15, 0.15], "#243d32");
  if (gangWarung && finish?.wall === "wall-bata") {
    for (const part of out.masonry) if (part.color === paint) part.brick = true;
  }
  return out;
}

type Add = (
  group: "masonry" | "trim" | "glazing",
  p: OutdoorPart["p"],
  s: OutdoorPart["s"],
  color: string,
  extra?: Partial<OutdoorPart>,
) => void;

/** Build the part behind the porch in lot-local coordinates, before the common setback. */
function shopBody(
  width: number,
  depth: number,
  height: number,
  level: number,
  style: GangHouse["style"],
  kampung: boolean,
) {
  const out: CityArchitecture = { masonry: [], trim: [], glazing: [], signs: [] };
  const box: Add = (group, p, s, color, extra) => out[group].push({ p, s, color, ...extra });
  const accent = LEVEL_LOOK[Math.min(level, 5) - 1]!.awning;
  const paint = style.paint.color,
    roof = style.roof.color,
    front = depth / 2;
  box("masonry", [0, height / 2, 0], [width, height, depth], paint);
  box("masonry", [0, 0.15, 0], [width + 0.12, 0.3, depth + 0.12], "#b4a48d");
  for (const side of [-1, 1]) {
    box("trim", [side * (width / 2 + 0.03), 2.05, -depth * 0.15], [0.08, 1.35, 1.65], "#796c56");
    box("glazing", [side * (width / 2 + 0.08), 2.05, -depth * 0.15], [0.04, 1.17, 1.46], "#536d73");
  }
  if (kampung && level === 5) {
    // A broad, double-height glass wholesale hall under a flat cantilever.
    box("trim", [0, height + 0.12, 0], [width + 0.5, 0.26, depth + 0.6], roof);
    box("trim", [0, height + 0.23, front + 0.48], [width + 0.6, 0.47, 1.18], "#21565a");
    box("trim", [0, height + 0.42, front + 1.09], [width + 0.65, 0.15, 0.13], "#ffedc8");
    box("trim", [0, 5.43, front + 0.1], [width - 0.4, 2.14, 0.2], "#21565a");
    const bay = (width - 0.7) / 9;
    for (let i = -4; i <= 4; i++) {
      box(
        "glazing",
        [bay * i, 5.43, front + 0.21],
        [bay - 0.09, 1.91, 0.06],
        i % 2 ? "#477681" : "#5a8b99",
      );
      box("trim", [bay * i, 6, front + 0.27], [bay - 0.09, 0.06, 0.07], "#ffedc8");
    }
  } else if (level === 3) {
    // Raised commercial parapet with a recessed row of clerestory windows.
    box("trim", [0, height + 0.07, 0], [width + 0.35, 0.2, depth + 0.35], roof);
    box("masonry", [0, height + 0.28, front - 0.1], [width + 0.18, 0.56, 0.28], paint);
    box("trim", [0, height + 0.61, front], [width + 0.45, 0.14, 0.43], "#e9dfcc");
    box("trim", [0, height + 0.46, front + 0.08], [width + 0.24, 0.12, 0.28], accent);
  } else {
    // Front-facing kampung gable at lower levels, shallow large-span shed at wholesale levels.
    const domestic = level < 3,
      rise = kampung && level === 2 ? 2.65 : domestic ? 2.1 : 1.12;
    const eave = height,
      run = width / 2 + 0.25;
    const slope = Math.atan2(rise, run),
      length = Math.hypot(run, rise);
    for (let i = 0; i < 10; i++)
      box(
        "masonry",
        [0, eave + ((i + 0.5) * rise) / 10, 0],
        [width * (1 - (i + 0.5) / 10), rise / 10, depth],
        paint,
      );
    for (const side of [-1, 1]) {
      box(
        "trim",
        [(side * run) / 2, eave + rise / 2, 0],
        [length + 0.08, kampung ? 0.25 : 0.14, depth + 0.55],
        roof,
        { rz: -side * slope },
      );
      box(
        "trim",
        [(side * run) / 2, eave + rise / 2, front + 0.29],
        [length + 0.12, kampung ? 0.26 : 0.2, 0.1],
        domestic ? "#885641" : accent,
        { rz: -side * slope },
      );
      if (domestic)
        for (let i = 1; i <= 4; i++)
          box(
            "trim",
            [(side * run * i) / 5, eave + rise * (1 - i / 5) + (kampung ? 0.16 : 0.09), 0],
            [0.1, 0.09, depth + 0.51],
            roof,
            { rz: -side * slope },
          );
    }
    box("trim", [0, eave + rise + 0.06, 0], [0.22, 0.14, depth + 0.62], domestic ? roof : accent);
    if (kampung && level === 2) {
      // A timber-framed light well above the second shop.
      box("trim", [0, height + 1.24, front + 0.08], [3.34, 0.99, 0.22], "#70432b");
      box("glazing", [0, height + 1.24, front + 0.21], [3.12, 0.8, 0.09], "#568089");
      for (let i = -3; i <= 3; i++)
        box("trim", [i * 0.42, height + 1.24, front + 0.28], [0.075, 0.82, 0.05], "#ffedc8");
      box("trim", [0, height + 0.74, front + 0.29], [3.58, 0.12, 0.63], "#985a38");
    } else if (domestic) {
      box("trim", [0, eave + 1.0, front + 0.05], [0.72, 0.6, 0.14], "#cba984");
      for (const x of [-0.15, 0.15])
        box("trim", [x, eave + 1.0, front + 0.13], [0.17, 0.38, 0.04], "#67533f");
    }
    if (level === 2) {
      // The kelontong replaces the domestic gable vent's lower wall with a timber grille.
      box("trim", [0, height + 0.26, front + 0.06], [width * 0.65, 0.44, 0.12], "#6c5741");
      for (let i = -4; i <= 4; i++)
        box(
          "trim",
          [width * i * 0.072, height + 0.26, front + 0.15],
          [0.095, 0.42, 0.09],
          "#bf9868",
        );
    }
  }
  if (level >= 3 && !(kampung && level === 5)) {
    for (const x of [-width * 0.31, 0, width * 0.31]) {
      box("trim", [x, 5.67, front + 0.07], [width * 0.23, 0.71, 0.14], "#eee4cf");
      box("glazing", [x, 5.67, front + 0.16], [width * 0.23 - 0.13, 0.55, 0.05], "#465f68");
    }
    if (level === 4)
      for (const side of [-1, 1])
        box("trim", [side * (width / 2 - 0.19), 4.9, front + 0.11], [0.38, 2.45, 0.25], accent);
  }
  if (kampung) {
    const frame = level < 3 ? "#70432b" : "#21565a";
    if (level === 4) {
      for (let i = 0; i < 3; i++)
        box("trim", [0, height + 0.15 + 0.2 * i, front + 0.08], [3.75 - i, 0.11, 0.16], frame);
    }
    // Face the side path with framed windows and a belt course between floors.
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + 0.05);
      box("trim", [x, 2.05, -depth * 0.15], [0.17, 1.23, 0.06], "#ffedc8");
      box("trim", [x, 2.76, -depth * 0.15], [0.31, 0.1, 1.87], frame);
      if (level < 3) continue;
      box("trim", [x, 3.33, 0], [0.15, 0.27, depth], frame);
      for (const z of [-depth * 0.26, depth * 0.23]) {
        box("trim", [x, 4.93, z], [0.12, 1.71, 3.13], frame);
        box("glazing", [x + side * 0.085, 4.93, z], [0.06, 1.52, 2.95], "#568089");
        box("trim", [x + side * 0.14, 4.93, z], [0.07, 1.55, 0.085], "#ffedc8");
      }
    }
  }
  return out;
}
const SACHET = [
  "#f2c230",
  "#d8362f",
  "#2f9e57",
  "#2f6fc4",
  "#f08a24",
  "#e45d9a",
  "#7a4bb5",
  "#f4ede0",
];
/** Rencengan: strips of sachets hanging from a rail (kopi, sampo, deterjen). */
function rencengan(add: Add, x0: number, x1: number, z: number, top: number, seed: number) {
  add("trim", [(x0 + x1) / 2, top + 0.04, z], [x1 - x0, 0.03, 0.03], "#6b6b6b");
  let i = seed * 7;
  for (let x = x0; x <= x1; x += 0.17, i++) {
    if (i % 5 === 4) continue; // gaps so the shop behind stays readable
    const color = SACHET[i % SACHET.length]!,
      alt = SACHET[(i + 3) % SACHET.length]!,
      n = 2 + (i % 3);
    for (let k = 0; k < n; k++)
      add("trim", [x, top - 0.1 - k * 0.15, z], [0.13, 0.13, 0.02], k % 2 ? alt : color);
  }
}
/** Dress the solid display bays in front of their glazing, outside the swinging door leaves. */
function shopDisplay(
  box: Add,
  x: number,
  width: number,
  front: number,
  level: number,
  fit?: HouseFit,
) {
  const t = fit?.teras ?? 1;
  const z = front + 0.37 * t,
    depth = 0.58 * t,
    face = z + depth / 2;
  const timber = "#a87947",
    steel = "#61747a";
  if (level >= 4) {
    // In Kampung the only roller door belongs to the functional residential garage.
    if (level === 5 && x > 0 && fit) {
      box("trim", [x, 1.66, front + 0.17], [width, 3.15, 0.14], "#485259");
      box("trim", [x, 1.6, front + 0.26], [width - 0.16, 2.97, 0.06], "#919b9b");
      for (let y = 0.28; y < 3.08; y += 0.23)
        box("trim", [x, y, front + 0.3], [width - 0.17, 0.035, 0.045], "#6c7879");
      box("trim", [x, 0.23, front + 0.36], [0.42, 0.065, 0.09], "#455157");
      return;
    }
    box("trim", [x, 0.15, z], [width, 0.23, depth + 0.16], timber);
    for (let row = 0; row < (level === 5 ? 3 : 2); row++)
      for (const side of [-1, 1]) {
        const cx = x + side * width * 0.235,
          cy = 0.54 + row * 0.56;
        box("trim", [cx, cy, z], [width * 0.45, 0.55, depth], "#c39256");
        box("trim", [cx, cy, face + 0.018], [0.1, 0.55, 0.035], "#e5c184");
        box("trim", [cx + width * 0.1, cy - 0.08, face + 0.022], [0.16, 0.12, 0.035], "#f2e7cd");
      }
    return;
  }
  if (level === 3 && x < 0) {
    const fridge = Math.min(width, 1.32);
    box("trim", [x, 1.37, z], [fridge, 2.58, depth], "#ece1c6");
    box("glazing", [x, 1.42, face], [fridge - 0.15, 1.96, 0.08], "#557981");
    box("trim", [x, 2.51, face + 0.015], [fridge, 0.25, 0.1], "#be473e");
    for (const y of [0.72, 1.24, 1.76])
      for (const col of [-1, 0, 1])
        box("trim", [x + col * fridge * 0.25, y, face + 0.065], [0.13, 0.29, 0.07], "#9dcbd4");
    return;
  }
  const cabinet = level === 1 && x < 0;
  const rows = level === 1 ? 2 : 3;
  const top = 0.62 + rows * 0.43;
  box("trim", [x, 0.32, z], [width, 0.51, depth], timber);
  if (cabinet)
    box("glazing", [x, (top + 0.56) / 2, z], [width - 0.07, top - 0.56, 0.06], "#86a3a3");
  for (const side of [-1, 1])
    box(
      "trim",
      [x + side * (width / 2 - 0.04), (top + 0.5) / 2, z],
      [0.075, top - 0.5, depth],
      level === 3 ? steel : timber,
    );
  for (let row = 0; row < rows; row++) {
    const y = 0.58 + row * 0.43;
    box("trim", [x, y, z], [width, 0.07, depth], "#d9b681");
    for (let col = 0; col < 3; col++)
      box(
        "trim",
        [x + (col - 1) * width * 0.27, y + 0.16, z + depth * 0.26],
        [width * 0.16, 0.24, depth * 0.3],
        SACHET[(col + row * 3) % SACHET.length]!,
      );
  }
  if (cabinet) box("trim", [x, top, z], [width + 0.07, 0.07, depth + 0.08], timber);
  if (level === 2 && x > 0) {
    const length = Math.min(width, 1.85),
      benchZ = front + 1.04 * t;
    box("trim", [x, 0.52, benchZ], [length, 0.12, 0.47 * t], timber);
    for (const side of [-1, 1])
      box("trim", [x + side * length * 0.39, 0.27, benchZ], [0.12, 0.39, 0.4 * t], "#74593d");
  }
}

/** One enclosed shopfront joins the house, with one clear shared entry down the centre. */
function warungStorefront(
  out: CityArchitecture,
  width: number,
  paint: string,
  level: number,
  fit?: HouseFit,
  awning = "awning-level",
) {
  const envelope = warungEnvelope(width, level, fit);
  const { front, back, half, slope } = envelope;
  const t = fit?.teras ?? 1;
  const doorHalf = WARUNG_DOOR.width / 2;
  const cream = "#f5e7cb",
    wood = "#a5825b",
    accent = LEVEL_LOOK[Math.min(level, 5) - 1]!.awning;
  const box: Add = (group, p, s, color, extra = {}) => out[group].push({ p, s, color, ...extra });
  const frame = level < 3 ? "#70432b" : "#21565a";

  // Full-height pilasters, timber siding and two shaded display windows flank the doors.
  for (const { x, width: span } of warungFacadePanels(width)) {
    box("masonry", [x, 1.85, front - 0.07], [span, 3.7, 0.16], paint);
    box("trim", [x, 0.48, front + 0.05], [span, 0.8, 0.12], wood);
    box("glazing", [x, 2.05, front + 0.06], [span - 0.32, 2.12, 0.04], "#586f73");
    for (const y of [0.97, 3.13])
      box("trim", [x, y, front + 0.12], [span - 0.18, 0.09, 0.12], cream);
    box("trim", [x, 2.05, front + 0.12], [0.065, 2.1, 0.1], cream);
    shopDisplay(box, x, span - 0.16, front, level, fit);
    if (level === 2) {
      for (const y of [2.67, 3.0]) box("trim", [x, y, front + 0.17], [span, 0.09, 0.11], wood);
      for (let i = 0; i < 5; i++)
        box("trim", [x + ((i - 2) * span) / 5, 2.84, front + 0.18], [0.07, 0.35, 0.1], wood);
      if (x < 0) rencengan(box, x - span * 0.4, x + span * 0.4, front + 0.42 * t, 2.68, 2);
    }
  }
  for (const side of [-1, 1]) {
    for (const edge of [doorHalf + 0.12, half]) {
      box("trim", [side * edge, 1.89, front + 0.04], [0.2, 3.78, 0.26], cream);
      box("trim", [side * edge, 0.24, front + 0.1], [0.28, 0.48, 0.32], "#bda383");
    }
  }
  box("trim", [0, 3.42, front], [WARUNG_DOOR.width + 0.1, 0.3, 0.2], wood);
  box("trim", [0, 0.04, front], [WARUNG_DOOR.width + 0.25, 0.08, 0.55], "#d9c9ad");

  // The porch is an enclosed extension. Side walls overlap the house instead of leaving an alley.
  const wallDepth = front - back + 0.12;
  const wallZ = (front + back) / 2;
  const roofAt = (z: number) => envelope.backY - (z - envelope.roofBack) * Math.tan(slope);
  for (const side of [-1, 1]) {
    box("masonry", [side * half, 1.89, wallZ], [0.24, 3.78, wallDepth], paint);
    box("trim", [side * half, 0.22, wallZ], [0.28, 0.44, wallDepth], "#bda383");
    // A deep sloped cap overlaps the wall and reaches the underside of the canopy without gaps.
    box(
      "masonry",
      [side * half, roofAt(wallZ) - 0.43, wallZ],
      [0.24, 0.8, wallDepth / Math.cos(slope)],
      paint,
      { rx: slope },
    );
    box(
      "trim",
      [side * half, roofAt(wallZ) - 0.12, wallZ],
      [0.3, 0.18, wallDepth / Math.cos(slope)],
      cream,
      { rx: slope },
    );
  }
  box("trim", [0, 3.69, front - 0.04], [half * 2, 0.42, 0.2], cream);
  box("trim", [0, envelope.backY - 0.12, back + 0.1], [width + 0.1, 0.24, 0.24], cream);

  // Continuous fabric canopy runs from the house wall all the way to the scalloped street edge.
  const canopyWidth = width + 0.3;
  const stripeCount = 12;
  for (let i = 0; i < stripeCount; i++) {
    const x = -canopyWidth / 2 + (canopyWidth / stripeCount) * (i + 0.5);
    const stripe = canopyWidth / stripeCount;
    const color = awningStripe(awning, accent, i);
    box(
      "trim",
      [x, envelope.roofY, envelope.roofZ],
      [stripe + 0.01, 0.075, envelope.roofLength],
      color,
      { rx: slope },
    );
    const hem = !fit && level <= 2 && i % 2 && awning === "awning-level" ? cream : color;
    box("trim", [x, 3.58, envelope.roofEdge], [stripe + 0.01, 0.33, 0.075], hem);
    if (level <= 2) box("trim", [x, 3.4, envelope.roofEdge], [stripe * 0.74, 0.1, 0.075], hem);
  }

  // Raise the name board above the awning rather than covering the doorway.
  const boardZ = warungSignFront(fit);
  const boardWidth = Math.min(width - 0.4, 8.5);
  for (const x of [-boardWidth * 0.32, boardWidth * 0.32])
    box("trim", [x, 4.12, boardZ - 0.16], [0.12, 1.12, 0.14], level <= 2 ? wood : accent);
  box("trim", [0, WARUNG_SIGN.centerY, boardZ], [boardWidth, 1.12, 0.19], cream);
  box("trim", [0, WARUNG_SIGN.centerY, boardZ + 0.11], [boardWidth - 0.16, 0.96, 0.045], accent);
  box("trim", [0, WARUNG_SIGN.centerY, boardZ + 0.14], [boardWidth - 0.25, 0.87, 0.03], "#f5e7cb");
  if (fit) return;

  const edge = envelope.roofEdge;
  if (level === 1) {
    // Two timber braces beneath the small fabric canopy.
    for (const side of [-1, 1])
      box("trim", [side * half, 3.16, front + 0.74], [0.16, 0.16, 1.59], frame, { rx: -0.78 });
  } else if (level === 2) {
    // Cedar shutters and the warm pair of lamps over the bench.
    box("trim", [0, 5.24, boardZ], [boardWidth + 0.34, 0.14, 0.43], frame);
    for (const side of [-1, 1]) {
      const x = side * (half - 0.28);
      box("trim", [x, 3.26, front + 0.99], [0.06, 0.97, 0.06], frame);
      box("trim", [x, 2.89, front + 0.99], [0.27, 0.39, 0.27], "#ffe099");
      for (const y of [2.67, 3.11]) box("trim", [x, y, front + 0.99], [0.35, 0.07, 0.35], frame);
      for (let i = 0; i < 3; i++)
        box(
          "trim",
          [side * (half + 0.18 + i * 0.14), 1.83, front],
          [0.11, 3.34, 0.2],
          i % 2 ? wood : frame,
        );
    }
  } else {
    // The minimarket gains a slim light strip. The larger stores have a deeper fascia.
    box("trim", [0, 3.41, edge], [canopyWidth + 0.04, 0.13, 0.16], cream);
    box("trim", [0, 3.77, edge], [canopyWidth + 0.04, 0.12, 0.14], frame);
    for (const side of [-1, 1]) {
      const x = side * half;
      box("trim", [x, 1.81, front + 0.15], [0.32, 3.5, 0.24], frame);
      box("trim", [x, 3.04, front + 0.29], [0.21, 0.6, 0.07], "#ffe099");
      if (level === 4) {
        // Red steel loading braces and a dock guard flank the stacked cartons.
        box("trim", [x, 3.11, front + 0.77], [0.2, 0.2, 1.58], accent, { rx: -0.8 });
        for (const y of [0.29, 0.66])
          box("trim", [x, y, front + 0.19], [0.38, 0.14, 0.29], "#ffc355");
      }
      if (level === 5) {
        const bay = side * (width / 2 - 1.41);
        box("trim", [bay, 1.95, back + 0.21], [2.12, 3.21, 0.25], frame);
        box("glazing", [bay, 1.95, back + 0.37], [1.91, 2.99, 0.09], "#5a8b99");
        for (const y of [0.99, 1.56, 2.92])
          box("trim", [bay, y, back + 0.45], [2, 0.08, 0.075], cream);
        const pier = side * (boardWidth / 2 + 0.54);
        box("trim", [pier, 4.55, boardZ - 0.05], [1.16, 1.51, 0.22], frame);
        for (let i = -1; i <= 1; i++)
          box(
            "trim",
            [pier + i * 0.26, 4.57, boardZ + 0.1],
            [0.13, i === 0 ? 0.92 : 0.52, 0.08],
            "#ffc355",
          );
      }
    }
  }
}
export function gateParts(height = 7.6): OutdoorPart[] {
  const out: OutdoorPart[] = [];
  for (const x of [-4.9, 4.9]) {
    out.push(
      { p: [x, height / 2, 0], s: [0.8, height, 0.9], color: "#c1bdac" },
      { p: [x, 0.5, 0], s: [1.15, 1, 1.2], color: "#747d72" },
      { p: [x, height + 0.15, 0], s: [1.2, 0.3, 1.25], color: "#9f8170" },
    );
  }
  out.push(
    { p: [0, height - 0.6, 0], s: [9.2, 1.2, 0.6], color: "#344f43" },
    { p: [0, height + 0.08, 0], s: [11.3, 0.22, 1.3], color: "#93755d" },
    { p: [0, height + 0.36, 0], s: [9.8, 0.34, 0.8], color: "#b1a085" },
  );
  return out;
}
