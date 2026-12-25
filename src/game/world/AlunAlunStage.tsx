/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import * as THREE from "three";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { LampGlow } from "./RoadsideProps";
import { snowTop } from "./snow";

const X = 104;
const WOOD = "#9c6b43",
  DARK = "#7d5335",
  GOLD = "#d9a441",
  STONE = "#a79c88";

const box = (
  u: number,
  y: number,
  z: number,
  s: [number, number, number],
  color: string,
  rz = 0,
): OutdoorPart => ({ p: [X + u, y, z], s, color, rz });

const frame: OutdoorPart[] = [
  // Stone plinth, planked deck and a wide step at the front.
  box(0, 0.09, 47, [16.2, 0.22, 7.2], STONE),
  box(0, 0.08, 43.2, [5.2, 0.13, 0.55], "#c4b89f"),
  ...Array.from({ length: 14 }, (_, i) =>
    box(0, 0.21, 43.75 + i * 0.5, [15.9, 0.07, 0.48], ["#a87848", "#9a6b3e", "#b08355"][i % 3]!),
  ),
  // Carved back wall: a dark frame around the batik, with gilded posts.
  box(0, 2.2, 50, [16, 4.2, 0.35], DARK),
  ...[-7.75, -4.9, 4.9, 7.75].map((u) => box(u, 2.2, 49.78, [0.26, 4.1, 0.16], WOOD)),
  ...[49.76, 50.22].flatMap((z) => [0.42, 3.92].map((y) => box(0, y, z, [15.6, 0.16, 0.14], GOLD))),
  ...[-7.75, -3.9, 0, 3.9, 7.75].map((u) => box(u, 2.2, 50.22, [0.26, 4.1, 0.16], WOOD)),
  // Beams and the eaves board with its row of carved points.
  box(0, 4.1, 43.7, [16.2, 0.3, 0.28], WOOD),
  ...[-7.5, 7.5].map((u) => box(u, 4.1, 46.8, [0.28, 0.3, 6.4], WOOD)),
  box(0, 4.37, 47, [18, 0.12, 9], "#b58a5c"),
  box(0, 4.36, 42.47, [18.2, 0.26, 0.1], GOLD),
  ...Array.from({ length: 37 }, (_, i) =>
    box((i - 18) * 0.49, 4.21, 42.47, [0.25, 0.25, 0.07], i % 2 ? DARK : WOOD, Math.PI / 4),
  ),
  // Ridge with a finial at each end.
  box(0, 7.72, 47, [3.4, 0.2, 0.42], GOLD),
  ...[-1.7, 1.7].map((u) => box(u, 7.95, 47, [0.3, 0.5, 0.3], GOLD, Math.PI / 4)),
  // Speaker stacks and a microphone.
  ...[-6.5, 6.5].flatMap((u) => [
    box(u, 1, 44.9, [0.9, 1.5, 0.8], "#23262a"),
    ...[0.65, 1.32].map((y) => box(u, y, 44.48, [0.56, 0.52, 0.05], "#4b5157")),
  ]),
  box(0, 0.27, 44.6, [0.42, 0.05, 0.42], "#23262a"),
  box(0, 0.92, 44.6, [0.04, 1.3, 0.04], "#8b9196"),
  box(0, 1.6, 44.55, [0.09, 0.15, 0.09], "#23262a"),
];
for (const u of [-7.5, 7.5])
  for (const z of [43.7, 49.5]) {
    frame.push(
      box(u, 0.45, z, [0.62, 0.5, 0.62], STONE),
      box(u, 2.35, z, [0.32, 3.5, 0.32], WOOD),
      box(u, 0.8, z, [0.42, 0.14, 0.42], GOLD),
      box(u, 3.72, z, [0.42, 0.14, 0.42], GOLD),
      box(u, 3.9, z, [0.56, 0.2, 0.56], DARK),
      // Brackets lean from the column into the beam.
      box(u - Math.sign(u) * 0.42, 3.62, z, [0.13, 0.95, 0.16], WOOD, Math.sign(u) * 0.8),
    );
  }

/** Tall festival banners on bamboo either side, clear of the game lanes. */
const banners: OutdoorPart[] = [-10.2, -9.2, 9.2, 10.2].flatMap((u, i) => [
  box(u, 2.7, 44.6, [0.08, 5.4, 0.08], "#c9b26a"),
  ...Array.from({ length: 6 }, (_, k) =>
    box(
      u + 0.05 + (0.62 - k * 0.06) / 2,
      4.95 - k * 0.6,
      44.6,
      [0.62 - k * 0.06, 0.6, 0.03],
      k % 2 ? "#f0d9a0" : ["#b8392e", "#2f7d59", "#d99a3c", "#35608f"][i]!,
    ),
  ),
]);

// Lamps under the front beam and along the deck edge.
const lamps = [-6, -3.6, -1.2, 1.2, 3.6, 6].map((u) =>
  box(u, 3.86, 43.85, [0.3, 0.16, 0.24], "#ffe2a4"),
);
const footlights = Array.from({ length: 11 }, (_, i) =>
  box((i - 5) * 1.4, 0.29, 43.6, [0.16, 0.07, 0.1], "#ffe2a4"),
);
const lights = lamps.concat(footlights);
const pools = [-4.6, 0, 4.6].map((u) => box(u, 0.27, 46.4, [6.5, 1, 6.4], "#ffd9a0"));

/** One joglo tier: a square frustum of unit base whose top keeps `ratio` of it. */
const tier = (ratio: number) =>
  new THREE.CylinderGeometry(Math.SQRT1_2 * ratio, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4);
const skirt = tier(0.5);
const crown = tier(0.36);
const tiles = snowTop(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85 }));
const skirtRoof: OutdoorPart[] = [{ p: [X, 5.02, 47], s: [18.6, 1.2, 9.6], color: "#a2492f" }];
const crownRoof: OutdoorPart[] = [{ p: [X, 6.65, 47], s: [9.4, 2.1, 4.9], color: "#974634" }];

/** Batik kawung: four gilded petals around a dot, repeated over the cloth. */
function batik() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#2f7d59";
  c.fillRect(0, 0, 128, 128);
  for (const [x, y] of [
    [64, 64],
    [0, 0],
    [128, 0],
    [0, 128],
    [128, 128],
  ] as const)
    for (let k = 0; k < 4; k++) {
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI / 4 + (k * Math.PI) / 2);
      c.fillStyle = "#e0b25c";
      c.beginPath();
      c.ellipse(27, 0, 19, 10, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#2f7d59";
      c.beginPath();
      c.ellipse(27, 0, 11, 3.5, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(12, 2.6);
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
}
let cloth: THREE.MeshStandardMaterial | undefined;

/** Pendopo of the alun-alun: joglo roof, carved wood and a batik backdrop. */
export function AlunAlunStage() {
  const backdrop = (cloth ??= batik());
  return (
    <group name="AlunAlunStage">
      <OutdoorBatch items={frame} />
      <OutdoorBatch items={banners} shadows={false} />
      <OutdoorBatch items={skirtRoof} geometry={skirt} material={tiles} />
      <OutdoorBatch items={crownRoof} geometry={crown} material={tiles} />
      {[49.81, 50.19].map((z) => (
        <mesh
          key={z}
          position={[X, 2.17, z]}
          rotation-y={z < 50 ? Math.PI : 0}
          material={backdrop}
          dispose={null}
        >
          <planeGeometry args={[15.4, 3.4]} />
        </mesh>
      ))}
      <mesh position={[X, 2.35, 49.77]} rotation-y={Math.PI}>
        <planeGeometry args={[9.2, 1.9]} />
        <meshStandardMaterial color="#6b3f28" />
      </mesh>
      <Text rotation-y={Math.PI} position={[X, 2.62, 49.74]} fontSize={0.78} color="#fff1d4">
        ALUN-ALUN CUNG
      </Text>
      <Text rotation-y={Math.PI} position={[X, 1.86, 49.74]} fontSize={0.38} color="#f0cf86">
        Main bareng, seru bareng!
      </Text>
      <LampGlow heads={lights} pools={pools} />
    </group>
  );
}
