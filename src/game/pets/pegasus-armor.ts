import { BufferGeometry, Float32BufferAttribute, SphereGeometry } from "three";
import type { Pieces } from "./pieces";
import plates from "./pegasus-plates.json" with { type: "json" };

const gold = "#e5a451",
  satin = "#ffda85",
  bronze = "#ae5d22",
  hide = "#995331";

// art/world/pegasus_armor.py bakes each joint in units of 0.1 mm.
// Merge with the existing mesh to avoid extra draws or per-frame transforms.
function mount(parts: Pieces, joint: keyof typeof plates) {
  for (const { color, vertices, indices } of plates[joint]) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    geometry.scale(0.0001, 0.0001, 0.0001);
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    parts.geometry(geometry, color);
  }
}

// Small pearls and rivets need fewer segments than the eyes and muzzle.
type V = [number, number, number];
export function stud(batch: Pieces, color: string, position: V, radii: V) {
  const g = new SphereGeometry(1, 8, 5);
  g.scale(...radii).translate(...position);
  batch.geometry(g, color);
}

export function bridle(skull: Pieces) {
  mount(skull, "head");
  for (const i of [-1, 1]) {
    skull.tube(bronze, [i * 0.143, 0.034, -0.04], 0.034, 0.034, 0.016, [0, 0, Math.PI / 2], 12);
    stud(skull, satin, [i * 0.153, 0.034, -0.04], [0.009, 0.029, 0.029]);
    stud(skull, "#139eea", [i * 0.161, 0.034, -0.04], [0.007, 0.015, 0.015]);
    stud(skull, gold, [i * 0.085, 0.005, 0.256], [0.013, 0.023, 0.023]);
  }
}

export function barding(body: Pieces, accessory: number) {
  mount(body, "body");
  stud(body, bronze, [0, 0.059, 0.595], [0.066, 0.069, 0.025]);
  stud(body, satin, [0, 0.059, 0.606], [0.058, 0.061, 0.022]);
  stud(body, "#fff6dc", [0, 0.059, 0.619], [0.043, 0.045, 0.027]);
  for (const i of [-1, 1]) {
    // The clasp keeps the colour of an earned scarf or collar.
    stud(body, bronze, [i * 0.223, 0.17, 0.386], [0.019, 0.031, 0.031]);
    stud(
      body,
      accessory > 1 ? (accessory === 3 ? "#f6535d" : "#23c0b8") : satin,
      [i * 0.234, 0.17, 0.386],
      [0.014, 0.02, 0.02],
    );
    stud(body, gold, [i * 0.159, 0.115, 0.531], [0.014, 0.014, 0.014]);
    stud(body, gold, [i * 0.092, 0.086, 0.577], [0.012, 0.012, 0.012]);
    for (const z of [-0.194, -0.06])
      stud(body, bronze, [0.234 * i, 0.044, z], [0.011, 0.017, 0.017]);
  }
}

export function bracer(coat: Pieces, i: number) {
  coat.tube(hide, [0, -0.247, 0.007], 0.079, 0.072, 0.027, [0, 0, 0], 14);
  coat.tube(satin, [0, -0.246, 0.007], 0.08, 0.075, 0.017, [0, 0, 0], 14);
  stud(coat, gold, [0.078 * i, -0.246, 0.008], [0.007, 0.016, 0.016]);
}

export function greave(coat: Pieces, length: number) {
  // Narrow silver piping separates the gold cuff from the coronet.
  const base = -2 * length;
  coat.loft(
    gold,
    [
      [0, base + 0.064, -0.015, 0.059, 0.061],
      [0, base + 0.043, -0.01, 0.056, 0.058],
      [0, base + 0.008, 0, 0.052, 0.053],
    ],
    12,
  );
  coat.tube("#ccdaea", [0, base + 0.063, -0.015], 0.06, 0.06, 0.009, [0, 0, 0], 12);
}
