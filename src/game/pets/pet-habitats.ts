import { BoxGeometry } from "three";
import { indoorPlanter } from "./pet-plants";
import { Pieces } from "./pieces";
import { eggX, frontWidth, sectorAngle, zoneDepth, type PetZone } from "./layout";

const ivory = "#fff5dd",
  nut = "#95583c",
  coral = "#f25c69",
  cyan = "#4dcfe0",
  gold = "#ffc03f";
const palette = {
  sky: "#b6b7ef",
  cat: "#ffbdcb",
  puppy: "#fff2bb",
  dog: "#455e83",
  safari: "#83b74e",
  shop: "#927364",
};

// Nila watches the three running kittens from the tallest shelf. Place her
// paws towards the front so the raised tail sweeps clear of the wall steps.
export const catTree = [0, 1, 2].map((step) => ({
  x: 0.381 + 1.233 * step,
  y: 1.1 + 0.615 * step,
  z: -0.834,
  thickness: 0.177,
}));
const perch = catTree[2]!;
export const nilaSpot = {
  x: perch.x,
  y: perch.y + perch.thickness / 2,
  z: perch.z + 0.24,
};

// The wedge is wider behind the eggs. Give the wings room on the back row
// while keeping the front row and its interaction points on the same arc.
export const skyRadius = 0.93;
export function skyPlinth(count: number, index: number) {
  const offset = index - (count - 1) / 2;
  return { x: offset * 1.96, y: Math.abs(offset) < 1 ? 0.818 : 0.44, z: 0.68 };
}

// Keep the raptor on the bridge and Kirana on the stepping stone to its left.
export const safariSpots = {
  panda: { x: -2.42, y: 0.09, z: 1.226 },
  kirana: { x: -1.54, y: 0.79, z: -0.28 },
  raptor: { x: 0, y: 0.572, z: -0.666 },
  gorila: { x: 2.29, y: 0.09, z: 1.226 },
};

// Each wedge shares the same radial seam. Rounded cabinet corners stay behind the low glass.
export function habitatBase(zone: PetZone) {
  const b = new Pieces(),
    floor = new BoxGeometry(2, 0.088, 5.38);
  const vertices = floor.getAttribute("position");
  for (let i = 0; i < vertices.count; i++) {
    vertices.setX(i, vertices.getX(i) * (zoneDepth - vertices.getZ(i)) * Math.tan(sectorAngle / 2));
  }
  floor.computeVertexNormals();
  b.geometry(floor.translate(0, 0.044, 0), palette[zone.id]);
  b.box(nut, [0, 0.062, 2.694], [frontWidth, 0.124, 0.069], 0.022);
  b.box("#ffca78", [0, 0.115, 2.699], [frontWidth, 0.016, 0.081]);
  if (zone.id === "safari") {
    const { x, y, z } = safariSpots.kirana;
    b.tube("#aa9579", [x, y / 2, z], 0.59, 0.68, y - 0.2, [0, 0, 0], 12);
    b.tube("#dfc8a5", [x, y - 0.056, z], 0.57, 0.615, 0.112, [0, 0.13, 0], 12);
  }
  if (zone.id !== "shop") {
    const c = zone.id === "safari" ? "#477631" : zone.color;
    b.box(nut, [0, 4.211, -1.748], [5.51, 1.13, 0.197], 0.096);
    b.box(c, [0, 4.263, -1.612], [5.438, 1.03, 0.12], 0.058);
    for (const i of [-1, 1]) {
      b.paw(ivory, [2.324 * i, 4.263, -1.536], 0.438);
      if (zone.id === "sky") indoorPlanter(b, i * 5.42, -1.18, 0.92, zone.angle + i);
      else if (zone.id !== "safari")
        indoorPlanter(b, i * 4.82, 0.91, i > 0 ? 1 : 0.89, zone.angle + i);
    }
    if (zone.id !== "safari")
      for (const side of [-1, 1]) b.box(nut, [side * 1.77, 4.25, -2.51], [0.16, 0.22, 1.5]);
    zone.pets.forEach((_, idx) => {
      const x = eggX(zone.pets.length, idx);
      b.box(nut, [x, 0.208, 2.515], [0.53, 0.25, 0.09], 0.033);
      b.box(ivory, [x, 0.223, 2.563], [0.46, 0.181, 0.016]);
      b.box(c, [x, 0.23, 2.577], [0.271, 0.051, 0.015]);
    });
  }
  return b.mesh();
}

export function puppyPark() {
  const b = new Pieces();
  const colors = [coral, ivory, "#ef98cd", gold, cyan, "#a9de71", "#b49aff"];
  for (let k = 0; k < 45; k++) {
    const i = k % 9,
      j = Math.floor(k / 9),
      x = (i - 4) * 0.761,
      z = (j - 2) * 0.929 - 0.044;
    const c = colors[(i * 3 + j * 2) % colors.length]!;
    b.box(c, [x, 0.096, z], [0.76, 0.019, 0.928]);
    if (i < 8) b.tube(c, [x + 0.38, 0.109, z], 0.116, 0.116, 0.009, [0, 0, 0], 12);
    if (j < 4) b.tube(c, [x, 0.109, z + 0.46], 0.116, 0.116, 0.009, [0, 0, 0], 12);
  }
  // Canopied play tower and two-tone slide.
  for (const x of [-2.8, -1.5])
    for (const z of [-1.82, -0.41]) b.tube(cyan, [x, 1.169, z], 0.069, 0.069, 2.14);
  b.box(ivory, [-2.15, 1.06, -1.1], [1.62, 0.13, 1.62], 0.062);
  b.tube(coral, [-2.15, 2.61, -1.116], 0.04, 1.336, 0.813, [0, 0.785, 0], 4);
  b.ball(gold, [-2.15, 3.055, -1.116], [0.118, 0.156, 0.118]);
  b.box("#f67ca4", [-0.751, 0.663, -1.06], [1.96, 0.122, 1.08], 0.053, [0, 0, -0.528]);
  for (const z of [-1.57, -0.55])
    b.box(ivory, [-0.751, 0.76, z], [1.99, 0.196, 0.092], 0.044, [0, 0, -0.528]);
  for (let i = 0; i < 7; i++) {
    const c = colors[i]!,
      r = 1.4 - i * 0.117;
    b.ring(c, [1.762, 0.98, -1.631], r, 0.089, [0, 0, 0], Math.PI);
    for (const side of [-1, 1]) b.tube(c, [1.762 + side * r, 0.545, -1.631], 0.088, 0.088, 0.882);
  }
  for (let i = 0; i < 4; i++) {
    const x = 0.72 + i * 0.642;
    b.box(colors[(i + 4) % 7]!, [x, 0.429, -0.531], [0.59, 0.62, 0.59], 0.063);
    b.paw(ivory, [x, 0.47, -0.229], 0.317);
  }
  return b.mesh();
}
