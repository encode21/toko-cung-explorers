import type { OutdoorPart } from "@/game/world/OutdoorBatch";
import { PLOTS, visiblePlot, type Crop, type Plot } from "./model";

export type GardenState = {
  level: number;
  plots: readonly (Plot | null)[];
  now: number;
  catalog: readonly Crop[];
};
type Parts = Record<"boxes" | "rods" | "leaves" | "fruit" | "stars", OutdoorPart[]>;

function add(
  batch: OutdoorPart[],
  color: string,
  p: OutdoorPart["p"],
  s: OutdoorPart["s"],
  rotation: Partial<Pick<OutdoorPart, "rx" | "ry" | "rz">> = {},
) {
  batch.push({ p, s, color, ...rotation });
}

/** The same outline locates the raised timbers and the selected bed's narrow sunlit rim. */
function border(batch: OutdoorPart[], x: number, z: number, highlight: boolean) {
  const y = highlight ? 0.227 : 0.105,
    h = highlight ? 0.034 : 0.21;
  for (const sign of [-1, 1]) {
    add(batch, highlight ? "#ffdd60" : "#ac713d", [x + sign * 1.35, y, z], [0.1, h, 2.62]);
    add(batch, highlight ? "#ffdd60" : "#c48b51", [x, y, z + sign * 1.35], [2.8, h, 0.1]);
  }
}

export function highlightBed(index: number) {
  const parts: OutdoorPart[] = [];
  const plot = PLOTS[index];
  if (plot) border(parts, plot.x, plot.z, true);
  return parts;
}

function backyard(beds: typeof PLOTS): Parts {
  const boxes: OutdoorPart[] = [],
    rods: OutdoorPart[] = [],
    fruit: OutdoorPart[] = [],
    leaves: OutdoorPart[] = [];
  for (const { x, z } of beds) {
    border(boxes, x, z, false);
    add(boxes, "#573528", [x, 0.068, z], [2.62, 0.136, 2.62]);
    for (const dx of [-1.32, 1.32])
      for (const dz of [-1.32, 1.32]) {
        add(boxes, "#885632", [x + dx, 0.13, z + dz], [0.17, 0.26, 0.17]);
        add(boxes, "#d59e68", [x + dx, 0.27, z + dz], [0.16, 0.025, 0.16]);
      }
  }
  // Staggered stone treads. Both ends and the gaps between beds stay open.
  const rear = Math.min(...beds.map(({ z }) => z)) - 3.08;
  for (let i = 0; -13.9 - i * 0.618 >= rear - 0.3; i++) {
    add(
      boxes,
      i % 3 ? "#cfc2a8" : "#b4ae9d",
      [0.05 * Math.cos(i * 2), 0.018, -13.9 - i * 0.618],
      [0.94, 0.06, 0.53],
      { ry: 0.05 * Math.sin(i * 8) },
    );
  }
  function fence(side: number, start: number, end: number, depth: number) {
    const width = end - start;
    for (const y of [0.28, 0.63])
      add(boxes, "#ac7949", [(side * (start + end)) / 2, y, depth], [width, 0.14, 0.084]);
    for (let i = 0; i <= Math.round(width / 1.8); i++) {
      const x = side * (start + 1.8 * i);
      add(boxes, "#825033", [x, 0.44, depth - 0.05], [0.155, 0.88, 0.155]);
      add(boxes, "#dcaa73", [x, 0.895, depth - 0.05], [0.2, 0.055, 0.2]);
    }
    // Marigolds along the split rail.
    for (let i = 0; i < Math.round(width / 0.4); i++) {
      const x = side * (start + 0.2 + i * 0.4),
        z = depth + 0.42 + 0.16 * Math.sin(3 * i);
      const h = 0.32 + 0.1 * Math.cos(i * 1.9);
      for (let j = 0; j < 5; j++)
        add(leaves, j % 2 ? "#637f35" : "#8ca641", [x, 0, z], [0.27, h, 0.19], {
          ry: i + 1.26 * j,
        });
      add(rods, "#54752d", [x, h * 0.58, z], [0.025, h * 1.16, 0.025]);
      add(fruit, i % 3 ? "#ffb328" : "#f67734", [x, h * 1.16, z], [0.17, 0.126, 0.17]);
      add(fruit, "#ffde71", [x, h * 1.16 + 0.045, z], [0.1, 0.066, 0.1]);
    }
  }
  // The outer rails step in behind shorter columns as the next row opens.
  for (const side of [-1, 1]) {
    const outer = beds.filter(({ x }) => side * x > 4);
    const shoulder = Math.min(...outer.map(({ z }) => z)) - 3.08;
    fence(side, 1.3, shoulder === rear ? 8.5 : 4.9, rear);
    if (outer.length && shoulder > rear) {
      fence(side, 4.9, 8.5, shoulder);
      for (const y of [0.28, 0.63])
        add(
          boxes,
          "#ac7949",
          [side * 4.9, y, (rear + shoulder) / 2],
          [0.084, 0.14, shoulder - rear],
        );
    }
  }
  // Enameled watering can and a short spout on the outer corner.
  const can = Math.min(...beds.map(({ x }) => x)) - 1.81;
  add(rods, "#387e79", [can, 0.2, -15.7], [0.42, 0.4, 0.42]);
  add(rods, "#71bab0", [can, 0.39, -15.7], [0.45, 0.035, 0.45]);
  add(rods, "#234c48", [can, 0.41, -15.7], [0.36, 0.018, 0.36]);
  add(rods, "#5ba199", [can - 0.33, 0.303, -15.7], [0.08, 0.51, 0.08], { rz: 0.94 });
  add(rods, "#dcaf66", [can - 0.55, 0.47, -15.7], [0.17, 0.09, 0.17], { rz: 0.94 });
  for (const z of [-15.86, -15.54]) add(boxes, "#387e79", [can, 0.47, z], [0.037, 0.15, 0.037]);
  add(boxes, "#dfaa63", [can, 0.55, -15.7], [0.065, 0.05, 0.36]);
  return { boxes, rods, leaves, fruit, stars: [] };
}

// Quantise growth so the same instance buffers survive clock ticks between stages.
function stage({ plots, now, catalog }: GardenState, index: number) {
  const plot = plots[index];
  if (!plot || plot.readyAt == null) return -1;
  const seconds = catalog.find((item) => item.id === plot.crop)?.growSeconds;
  if (!seconds || !Number.isFinite(seconds)) return -1;
  const left = plot.readyAt - now;
  if (left <= 0) return 4;
  const duration = seconds * 1000;
  return Math.max(1, 3 - Math.floor((3 * left) / duration));
}

export function sameGrowth(prev: GardenState, next: GardenState) {
  if (prev.level !== next.level) return false;
  return PLOTS.every(
    (_, i) => prev.plots[i]?.crop === next.plots[i]?.crop && stage(prev, i) === stage(next, i),
  );
}

function plant(
  { rods, leaves, fruit }: Parts,
  crop: string,
  level: number,
  x: number,
  z: number,
  angle: number,
) {
  const size = (0.32 + level * 0.17) * (1 + 0.065 * Math.sin(angle));
  const y = 0.214;
  const leaf = (height: number, turn: number, reach: number, lift: number, width: number) =>
    add(
      leaves,
      turn % 2 ? "#538636" : "#88ad3c",
      [x, y + height * size, z],
      [reach * size, lift * size, width * size],
      { ry: angle + turn * 2.4 },
    );
  const mature = level === 4;
  if (level < 2) {
    for (let i = 0; i < level + 2; i++) leaf(0, i, 0.36, 0.48, 0.21);
  } else if (crop === "wortel") {
    add(fruit, mature ? "#ff8427" : "#d99537", [x, y, z], [0.24 * size, 0.38 * size, 0.24 * size]);
    for (let i = 0; i < 7; i++) leaf(0.13, i, 0.19 + 0.08 * (i % 2), 0.48 - 0.08 * (i % 3), 0.113);
  } else if (crop === "jagung") {
    add(rods, "#92a445", [x, y + 0.64 * size, z], [0.06 * size, 1.28 * size, 0.06 * size]);
    for (let i = 0; i < 7; i++) leaf(i * 0.145, i, 0.45, 0.33, 0.15);
    for (const s of [-1, 1]) {
      const center = y + (0.74 + 0.115 * s) * size;
      add(
        fruit,
        "#75a038",
        [x + 0.102 * s * size, center, z],
        [0.17 * size, 0.47 * size, 0.17 * size],
        { rz: -0.38 * s },
      );
      add(
        fruit,
        mature ? "#ffca38" : "#c7d678",
        [x + 0.152 * s * size, center + 0.082 * size, z],
        [0.144 * size, 0.34 * size, 0.144 * size],
        { rz: -0.38 * s },
      );
    }
    if (mature)
      for (const s of [-1, 0, 1])
        add(rods, "#e2bc6d", [x + 0.035 * s, y + 1.31 * size, z], [0.022, 0.185, 0.022], {
          rz: -s * 0.52,
        });
  } else if (crop === "tomat") {
    add(rods, "#537c39", [x, y + 0.45 * size, z], [0.056, 0.9 * size, 0.056]);
    for (let i = 0; i < 8; i++) leaf(i * 0.107, i, 0.36, 0.23, 0.24);
    for (let i = 0; i < 6; i++) {
      const a = angle + i * 2.4;
      const height = 0.17 + 0.108 * i;
      leaf(height - 0.045, i, 0.21, 0.105, 0.057);
      add(
        fruit,
        mature ? (i % 2 ? "#ed4125" : "#fc662d") : "#bcc94d",
        [x + 0.182 * size * Math.cos(a), y + height * size, z - 0.182 * size * Math.sin(a)],
        [0.219 * size, 0.199 * size, 0.219 * size],
      );
    }
  } else if (crop === "semangka") {
    for (let i = 0; i < 9; i++) leaf(0, i, 0.63, 0.12 + 0.05 * (i % 3), 0.34);
    const center: OutdoorPart["p"] = [x, y + 0.235 * size, z];
    add(fruit, "#2e6837", center, [0.69 * size, 0.58 * size, 0.69 * size], { ry: angle });
    for (let i = 0; i < 4; i++)
      add(fruit, "#b3cd54", center, [0.73 * size, 0.598 * size, 0.26 * size], {
        ry: angle + (i * Math.PI) / 4,
      });
  }
}

export function gardenParts(state: GardenState): Parts {
  const beds = PLOTS.flatMap(({ x, z }, i) =>
    visiblePlot(i, state.level, state.plots) ? [{ x, z, i }] : [],
  );
  const parts = backyard(beds);
  for (const { x, z, i } of beds) {
    const plot = state.plots[i],
      level = stage(state, i);
    for (const dx of [-0.84, 0, 0.84]) {
      const soil = level >= 1 ? (dx ? "#64402d" : "#704530") : dx ? "#916040" : "#9c6944";
      add(parts.rods, soil, [x + dx, 0.132, z], [0.79, 2.56, 0.176], { rx: Math.PI / 2 });
    }
    if (!plot || level < 0) continue;
    const positions = plot.crop === "semangka" ? [-0.59, 0.59] : [-0.84, 0, 0.84];
    for (const dx of positions)
      for (const dz of positions)
        plant(parts, plot.crop, level, x + dx, z + dz, x * 17 + dx * 7 + z * 3 + dz);
    if (level === 4) {
      const top = plot.crop === "jagung" ? 1.72 : plot.crop === "tomat" ? 1.22 : 0.87;
      add(parts.stars, "#ffdc53", [x + 0.75, top, z], [0.27, 0.36, 0.27]);
      add(parts.stars, "#fff6b2", [x + 0.91, top + 0.1, z], [0.11, 0.15, 0.11]);
    }
  }
  return parts;
}
