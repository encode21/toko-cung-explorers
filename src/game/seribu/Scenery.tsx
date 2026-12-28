/** @jsxImportSource @/game/jsx */
import { RigidBody, CylinderCollider, CuboidCollider } from "@react-three/rapier";
import { MeshStandardMaterial, ConeGeometry, Euler } from "three";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";
import {
  DECK_Y,
  LAGOONS,
  POOL_Y,
  SERIBU_DECKS,
  SERIBU_DECK_PANELS,
  SUITE_BASIN,
  SX,
} from "./model";
import { Palms } from "./Palms";
import { SUNBEDS, SUNSHADES } from "./sunbeds";

const timber: OutdoorPart[] = [],
  poles: OutdoorPart[] = [],
  lights: OutdoorPart[] = [],
  shade: OutdoorPart[] = [];
const canopy = new ConeGeometry(0.5, 1, 12);
const bulb = new MeshStandardMaterial({
  color: "#fff4ab",
  emissive: "#ffb633",
  emissiveIntensity: 1.5,
});
const teak = "#734630",
  lacquer = "#44332a";
const lantern = (x: number, z: number, y: number) => {
  poles.push({ p: [x, y / 2, z], s: [0.11, y, 0.11], color: lacquer });
  lights.push({ p: [x, y + 0.12, z], s: [0.19, 0.24, 0.19], color: "#fff6bb" });
  for (const k of [0, 0.25])
    poles.push({ p: [x, y + k, z], s: [0.26, 0.05, 0.26], color: lacquer });
};
// Deck seams run across each gangway.
for (const [i, d] of SERIBU_DECK_PANELS.entries()) {
  const x = d.x - SX,
    z = d.z,
    vertical = d.depth > d.width;
  const length = vertical ? d.depth : d.width,
    span = vertical ? d.width : d.depth;
  const n = Math.ceil(length / 0.34);
  timber.push({ p: [x, -0.16, z], s: [d.width, 0.18, d.depth], color: teak });
  for (let j = 0; j < n; j++) {
    const t = length * ((j + 0.5) / n - 0.5);
    timber.push({
      p: [x + (vertical ? 0 : t), -0.038 + i * 0.0005, z + (vertical ? t : 0)],
      s: vertical ? [span, 0.08, length / n - 0.012] : [length / n - 0.012, 0.08, span],
      color: ["#bb895d", "#c79569", "#b48058", "#be8f6b", "#b9865f"][(7 * j + i) % 5]!,
    });
  }
}
// Keep supports on the outside of each deck and away from the pool opening.
for (const [i, d] of SERIBU_DECKS.entries()) {
  const x = d.x - SX,
    z = d.z,
    vertical = d.depth > d.width;
  const length = vertical ? d.depth : d.width,
    span = vertical ? d.width : d.depth;
  for (const side of [-1, 1]) {
    const count = Math.ceil(length / 4.6);
    for (let k = 0; k <= count; k++) {
      const t = (length - 0.38) * (k / count - 0.5),
        cross = side * (span / 2 - 0.14);
      const px = x + (vertical ? cross : t),
        pz = z + (vertical ? t : cross);
      const pool = SUITE_BASIN;
      if (
        px + SX > pool.minX - 0.2 &&
        px + SX < pool.maxX + 0.2 &&
        pz > pool.minZ - 0.2 &&
        pz < pool.maxZ + 0.2
      )
        continue;
      poles.push({ p: [px, -2.96, pz], s: [0.25, 5.8, 0.25], color: "#604232" });
      if (i === 0 && Math.abs(pz + 52) < 5.3) continue;
      if (
        SERIBU_DECKS.some(
          (b) =>
            b !== d &&
            Math.abs(px + SX - b.x) < b.width / 2 + 1 &&
            Math.abs(pz - b.z) < b.depth / 2 + 1,
        )
      )
        continue;
      if (i < 7 || k === 0 || k === count) lantern(px, pz, 0.08);
    }
  }
}

// Pale stone coping at deck level, including the low edge above the sea.
const { minX, maxX, minZ, maxZ } = SUITE_BASIN;
for (const edge of [minX, maxX])
  timber.push({
    p: [edge - SX, 0, (minZ + maxZ) / 2],
    s: [0.19, 0.09, maxZ - minZ + 0.19],
    color: "#f5e7cf",
  });
for (const edge of [minZ, maxZ])
  timber.push({
    p: [(minX + maxX) / 2 - SX, 0, edge],
    s: [maxX - minX - 0.19, 0.09, 0.19],
    color: "#fff1d8",
  });

// Carry the teak facing down the seaward side of the pool.
for (let i = 0; i < 7; i++)
  timber.push({
    p: [maxX - SX + 0.03, -0.115 - i * 0.215, (minZ + maxZ) / 2],
    s: [0.06, 0.213, maxZ - minZ],
    color: i % 2 ? teak : "#835039",
  });

// A few clumps of water lilies distinguish the fishing pond from the swimming pool.
// Keep the middle clear for floats, and reuse the round batch for all petals and pads.
const [pondX, pondZ, rx, rz] = LAGOONS[3]!;
const level = POOL_Y - DECK_Y;
for (const a of [0.44, 1.38, 2.17, 3.73, 4.36, 5.75]) {
  const x = pondX + rx * 0.81 * Math.cos(a),
    z = pondZ + rz * 0.81 * Math.sin(a);
  for (let i = 0; i < 6; i++) {
    const theta = (i * Math.PI) / 3;
    const u = Math.cos(theta),
      v = Math.sin(theta);
    poles.push(
      {
        p: [x + u * 0.52, level + 0.045, z + v * 0.52],
        s: [0.38 + 0.045 * i, 0.045, 0.42 + 0.046 * i],
        ry: theta,
        color: i % 2 ? "#429759" : "#7fbe57",
      },
      {
        p: [x + u * 0.13, level + 0.125, z + v * 0.13],
        s: [0.21, 0.046, 0.39],
        ry: Math.PI / 2 - theta,
        rx: -0.47,
        color: i % 2 ? "#ffc2ce" : "#fff0e0",
      },
    );
  }
  poles.push({ p: [x, level + 0.155, z], s: [0.16, 0.11, 0.16], color: "#ffc438" });
}

for (const [i, { x, z }] of SUNSHADES.entries()) {
  poles.push({ p: [x, 1.21, z], s: [0.085, 2.42, 0.085], color: teak });
  shade.push({ p: [x, 2.35, z], s: [3.8, 0.77, 3.8], color: i % 2 ? "#ffbe57" : "#e96d51" });
  shade.push({ p: [x, 2.53, z], s: [2.25, 0.47, 2.25], color: "#fff5d7" });
}
for (const { x, z, yaw } of SUNBEDS) {
  const at = (height: number, along = 0): [number, number, number] => [
    x + Math.sin(yaw) * along,
    height,
    z + Math.cos(yaw) * along,
  ];
  // Tilt the backrest in bed space before applying the same heading as the frame.
  const tilt = new Euler(-0.56, yaw, 0, "YXZ").reorder("XYZ");
  const back = { rx: tilt.x, ry: tilt.y, rz: tilt.z };
  timber.push(
    { p: at(0.26), s: [0.73, 0.15, 2], color: teak, ry: yaw },
    { p: at(0.38, -0.26), s: [0.68, 0.11, 1.45], color: "#fff5dc", ry: yaw },
    { p: at(0.56, 0.68), s: [0.68, 0.11, 0.72], color: "#fff4db", ...back },
    { p: at(0.74, 0.81), s: [0.56, 0.13, 0.3], color: "#67c7c4", ...back },
  );
  for (const end of [-0.75, 0.75])
    timber.push({ p: at(0.12, end), s: [0.64, 0.24, 0.1], color: teak, ry: yaw });
}
for (const [x, z] of [
  [-60, 21],
  [-60, 27],
  [21, -50],
  [27, -50],
  [6, -35],
  [6, -41],
  [-13, 8],
  [-7, 32],
  [-45, 10],
  [13, -24],
  [35, 3],
] as const)
  lantern(x, z, 1.28);
for (const z of [-39.8, -36.2])
  poles.push({ p: [-5, 1.56, z], s: [0.22, 3.12, 0.22], color: teak });
timber.push({ p: [-5, 3.22, -38], s: [0.45, 0.2, 4.6], color: "#8d5034" });
export function Scenery() {
  return (
    <>
      <OutdoorBatch items={timber} shadows={false} castShadow />
      <OutdoorBatch items={poles} shape="round" />
      <OutdoorBatch items={lights} material={bulb} shadows={false} />
      <OutdoorBatch items={shade} geometry={canopy} />
      <Plang
        text="KEPULAUAN SERIBU"
        sub="Selamat datang"
        position={[-5.15, 2.84, -38]}
        rotationY={-Math.PI / 2}
        width={4.1}
        size={0.28}
        board="#126661"
        frameColor="#f9cf76"
      />
      <Plang
        text="KOLAM PANCING"
        position={[pondX - 11.3, 0, pondZ - 4]}
        rotationY={-Math.PI / 2}
        mode="post"
        twoSided
        size={0.21}
        width={2.7}
        board="#126661"
        frameColor="#f9cf76"
      />
      <Plang
        text="DERMAGA"
        sub="Speedboat ke Jakarta"
        position={[-4.86, 2.84, -38]}
        rotationY={Math.PI / 2}
        width={4.1}
        size={0.28}
        board="#126661"
        frameColor="#f9cf76"
      />
      <RigidBody type="fixed" colliders={false}>
        {SUNSHADES.map(({ x, z }) => (
          <CylinderCollider key={x + ":" + z} args={[1, 0.1]} position={[x, 1, z]} />
        ))}
        {SUNBEDS.map(({ x, z, yaw }) => (
          <CuboidCollider
            key={x + ":" + z}
            position={[x, 0.21, z]}
            rotation={[0, yaw, 0]}
            args={[0.365, 0.21, 1]}
          />
        ))}
      </RigidBody>
      <Palms />
    </>
  );
}
