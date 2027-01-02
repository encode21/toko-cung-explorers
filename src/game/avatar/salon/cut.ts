import { plume } from "./plume.ts";
import { partedRolls } from "./parted-rolls.ts";
import { drapedCut } from "./draped.ts";
import { gatheredCut } from "./gathered.ts";
import { raisedCut } from "./raised.ts";
import { wavedCut } from "./waved.ts";
import { forestLocks } from "./forest.ts";
import { flowCut } from "./flow.ts";
import { collectionCut } from "./collections.ts";
import type { Groom, Point } from "./groom.ts";
import { addTies } from "./ties.ts";

const { sin, cos, PI } = Math;

function tuft(g: Groom, lean: number, height = 0.62, width = 0.033) {
  g.lock(
    [
      [0, 0.49, 0.027],
      [lean * 0.13, height - 0.052, 0.065],
      [lean * 0.47, height - 0.002, 0.064],
      [lean * 0.78, height, 0.037],
      [lean, height - 0.029, 0.013],
    ],
    width,
    { flow: 0.24, widths: [0.59, 1, 0.85, 0.48, 0.018], taper: 0.69, depth: 0.65 },
  );
}

function onyx(g: Groom) {
  for (const s of [-1, 1]) {
    for (let col = 0; col < 2; col++) {
      const x = s * (0.304 + col * 0.075),
        z = 0.199 - col * 0.117;
      g.lock(
        [
          [s * 0.22, 0.33, 0.145],
          [x, 0.214, z],
          [x, 0.102, z],
        ],
        0.046,
        { depth: 0.85, widths: [1, 1, 0.8], flow: 0 },
      );
      // Bend each braid around the cheek. Thread the gold beads on the
      // same curve and give them the movement of the part they wrap.
      const plait = (j: number): Point => [
        x + s * (0.014 * sin(2.4 * j + col) + 0.02 * sin(0.42 * j) - 0.024 * (j / 8) ** 3),
        0.13 - (0.061 + col * 0.002) * j,
        z + 0.013 * sin(1.98 * j) + (0.022 - 0.04 * col) * (j / 8) ** 2,
      ];
      const sway = (t: number) => 0.31 * t * t;
      g.lock(
        Array.from({ length: 9 }, (_, i) => plait(i)),
        0.036,
        {
          widths: [0.91, 1, 0.86, 0.95, 0.87, 0.94, 0.91, 0.85, 0.5],
          depth: 1.05,
          weight: sway,
          steps: 17,
          twist: 3.52,
        },
      );
      if (g.lod !== 2) {
        for (let i = 0; i <= 7; i++) {
          if (g.lod && i !== 5 && i !== 7) continue;
          const bead = i === 5 || i === 7;
          g.oval(plait(i), bead ? [0.041, 0.036, 0.041] : [0.036, 0.04, 0.032], {
            steps: 4,
            fiber: () => i / 8,
            weight: () => sway(i / 8),
            ...(bead ? { color: "#edb33c" } : {}),
          });
        }
      }
    }
  }
}
export function cut(g: Groom, id: string) {
  if (id === "peak" || id === "hedgehog") return plume(g, id === "hedgehog");
  if (partedRolls(g, id)) return;
  if (drapedCut(g, id) || gatheredCut(g, id) || raisedCut(g, id) || wavedCut(g, id)) return;
  if (id === "gloomy" || id === "oasis") return collectionCut(g, id);
  if (!g.hat || id === "bow") addTies(g, id);
  if (id === "onyx") onyx(g);
  if (id === "forest") forestLocks(g);
  if (id === "vanilla") {
    const drop = 0.26;
    for (const s of [-1, 1]) {
      const curl = s * 0.031;
      g.lock(
        [
          [s * 0.232, 0.307, 0.15],
          [s * 0.302, 0.18, 0.162],
          [s * 0.334, 0.021, 0.182],
          [s * 0.343 + curl, -drop * 0.63, 0.162 + 0.5 * curl],
          [s * 0.282, -drop, 0.175],
        ],
        0.052,
        {
          depth: 0.69,
          out: [s * 0.76, 0, 0.62],
          widths: [0.41, 0.84, 1, 0.85, 0.12],
          flow: 0.17,
          taper: 0.62,
          twist: 0.51 * s,
          bend: -0.46 * curl,
        },
      );
    }
  }
  if (!g.hat) {
    switch (id) {
      case "swirl": {
        const coil = Array.from({ length: 18 }, (_, i): Point => {
          const a = (3.2 * PI * i) / 17,
            r = 0.143 * (1 - (0.94 * i) / 17);
          return [r * cos(a), 0.265 + r * sin(a), 0.368 + i * 0.002];
        });
        g.lock(coil, 0.039, { depth: 0.89, widths: [1, 1, 0.91, 0.57, 0.13], steps: 22 });
        break;
      }

      case "teal-top-knot":
        g.oval([0, 0.536, -0.13], [0.092, 0.057, 0.098], { color: "#753645", flow: 0 });
        g.lock(
          [
            [0, 0.55, -0.131],
            [0.063, 0.632, -0.151],
            [0, 0.686, -0.168],
            [-0.072, 0.636, -0.133],
            [0.033, 0.586, -0.121],
          ],
          0.091,
          {
            flow: 0,
            out: [0, 0, 1],
            widths: [0.71, 1, 1, 0.92, 0.52],
            depth: 0.93,
          },
        );
        g.lock(
          [
            [-0.17, 0.404, 0.197],
            [-0.243, 0.35, 0.293],
            [-0.271, 0.19, 0.308],
            [-0.226, 0.086, 0.317],
          ],
          0.037,
          { flow: 0.27 },
        );
        break;
      case "elite":
        tuft(g, 0.121);
        break;
      case "baby":
        tuft(g, -0.146, 0.606, 0.018);
        tuft(g, 0.11, 0.608, 0.018);
        break;
      case "comet":
        tuft(g, 0.197, 0.626, 0.027);
        break;
      case "breeze":
        tuft(g, 0.164);
        tuft(g, -0.134, 0.633, 0.042);
        break;
      case "bow":
        tuft(g, 0.147, 0.597, 0.02);
        break;
      case "asym":
        tuft(g, -0.09, 0.629, 0.023);
        break;
    }
  }
  flowCut(g, id);
  // The first surface must be the crown for the attached fringe roots.
  if (!g.hat && id === "midnight-shag") tuft(g, -0.172, 0.667, 0.035);
}
