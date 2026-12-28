import type { AssetPart } from "@/game/assets/parts";
import { instruments } from "./concert-instruments";

// All measurements in stage space, audience at +Z. Keep the deck clear up the middle.
const dark = "#172333",
  ink = "#0e1623",
  graphite = "#304054",
  steel = "#73899a",
  honey = "#cb8c50";
const teal = "#57f4e1",
  amber = "#ffcb71";
export const stage: AssetPart[] = [...instruments];
export const diodes: AssetPart[] = [];
function part(p: AssetPart["p"], s: AssetPart["s"], color: string, extra: Partial<AssetPart> = {}) {
  stage.push({ p, s, color, shape: "box", finish: "metal", ...extra });
}
function led(p: AssetPart["p"], s: AssetPart["s"], color = teal) {
  diodes.push({ p, s, color, shape: "box" });
}

part([0, 0.17, -10], [18, 0.34, 7], dark);
part([0, 0.37, -9.98], [17.96, 0.06, 6.94], "#405368", { finish: "rubber" });
for (let x = -8; x <= 8; x += 2) part([x, 0.402, -10], [0.025, 0.004, 6.98], graphite);
part([0, 4, -13.48], [18, 7.45, 0.28], ink);
part([0, 3.36, -13.25], [15.7, 5.48, 0.22], graphite);
part([0, 7.85, -10.25], [19.72, 0.23, 7.16], graphite);
part([0, 7.77, -10.25], [19.6, 0.15, 7.1], dark);
part([0, 7.36, -7.04], [19.48, 0.62, 0.45], ink);
part([0, 7.66, -6.77], [17.1, 1.96, 0.36], dark, { shape: "bevel" });
for (const y of [6.73, 8.59]) led([0, y, -6.58], [16.9, 0.043, 0.06], y > 7 ? amber : teal);
for (const y of [6.77, 7.39]) part([0, y, -7.6], [18.5, 0.14, 0.15], steel);
for (let i = 0; i < 32; i++)
  part([(i - 15.5) * 0.56, 7.08, -7.6], [0.076, 0.86, 0.07], steel, {
    rz: (i % 2 ? 1 : -1) * 0.736,
  });
for (const x of [-8.9, -4.45, 0, 4.45, 8.9]) part([x, 7.42, -10.5], [0.18, 0.48, 6.1], graphite);

for (const side of [-1, 1]) {
  // Braced steel towers with maple baffles and a three-box hanging line array.
  const x = 8.86 * side;
  for (const z of [-13.15, -7.6]) {
    part([x, 0.53, z], [0.91, 0.66, 0.85], graphite);
    for (const dx of [-0.31, 0.31]) {
      part([x + dx, 4, z], [0.117, 7.48, 0.13], steel);
      part([x + dx, 4, z - 0.47], [0.117, 7.48, 0.13], steel);
    }
    for (let i = 0; i < 10; i++) {
      part([x, 1.115 + i * 0.62, z], [0.084, 0.9, 0.072], steel, {
        rz: Math.PI * (i % 2 ? 0.25 : -0.25),
      });
      part([x, 0.805 + i * 0.62, z - 0.235], [0.63, 0.065, 0.5], graphite);
    }
  }
  for (let i = 0; i < 7; i++)
    part([side * (7.91 + i * 0.146), 3.62, -13.23], [0.102, 6.46, 0.24], honey, { finish: "wood" });
  for (const y of [0.6, 6.12]) led([side * 3.91, y, -13.155], [7.82, 0.048, 0.066], amber);
  led([side * 7.86, 3.36, -13.144], [0.055, 5.57, 0.066]);
  for (let i = 0; i < 3; i++) {
    const y = 6.24 - i * 0.59,
      z = -8.08 - i * i * 0.054;
    part([side * 7.46, y, z], [1.34, 0.589, 0.82], graphite, { rx: i * 0.14, shape: "bevel" });
    part([side * 7.46, y - 0.05 * i, z + 0.4], [1.24, 0.475, 0.05], ink, { rx: i * 0.14 });
    led([side * 7.46, y - 0.12 - i * 0.05, z + 0.445], [0.109, 0.034, 0.025], amber);
  }
  part([side * 7.46, 6.96, -8.06], [0.72, 0.94, 0.4], ink);
  // Twin bass bins with inset cones and dust caps.
  const sx = side * 7.41;
  for (let i = 0; i < 2; i++) {
    const y = 1.04 + i * 1.25;
    part([sx, y, -9.17], [1.63, 1.26, 1.18], dark, { shape: "bevel" });
    part([sx, y, -8.58], [1.45, 1.13, 0.04], ink);
    for (const [diameter, depth, color] of [
      [1.03, 0, steel],
      [0.966, 0.025, graphite],
      [0.82, 0.05, dark],
      [0.42, 0.075, ink],
    ] as const)
      part([sx, y, -8.55 + depth], [diameter, 0.038, diameter], color, {
        shape: "cylinder",
        rx: Math.PI / 2,
      });
  }
  for (const y of [0.17, 0.32])
    led([side * 5.5, y, -6.491], [6.96, 0.034, 0.025], y > 0.2 ? teal : amber);
  for (let i = 0; i < 4; i++) {
    const y = 7.06 + i * 0.202;
    led([side * (8.99 + i * 0.09), y, -6.8], [0.8, 0.083, 0.047], i % 2 ? teal : amber);
  }
}
