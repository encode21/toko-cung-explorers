/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { JetShadow } from "./JetShadow";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { LampGlow } from "../world/RoadsideProps";
import { Trees } from "../world/Foliage";
import { Plang } from "../world/Plang";
import { CGK, JET_PARK, RUNWAY } from "./model";

const paint: OutdoorPart[] = [],
  heads: OutdoorPart[] = [],
  pools: OutdoorPart[] = [];
function stripe(x: number, z: number, w: number, d: number, color: string, ry = 0) {
  paint.push({ p: [x, 0.018, z], s: [w, 0.012, d], ry, color });
}
const [x, z] = JET_PARK;
const white = "#f5f1dc",
  yellow = "#ffbc24";
for (const side of [-1, 1]) {
  // Follow the light housings baked into Runway.glb, sharing the apron batches.
  for (let offset = -550; offset <= 550; offset += 30) {
    const edge = RUNWAY + side * 22.36;
    const at = -3000 - offset;
    heads.push({ p: [edge, 0.215, at], s: [0.32, 0.07, 0.4], color: white });
    pools.push({ p: [edge, 0.057, at], s: [6, 1, 6], color: "#e3efff" });
  }
  // Parallel inbound and outbound lanes, with a free turning lane at the lot.
  stripe(3000, -3040 + side * 17, 159, 0.19, white);
  stripe(3000, -3040 + side, 159, 0.18, yellow);
  for (let j = 0; j < 4; j++) stripe(2990 + j * 23, -3040 + 10 * side + side, 4, 0.22, white);
  for (const row of [3114, 3105, 3123]) {
    for (let k = 0; k <= 8; k++) stripe(row, -2990 + side * (6 + 3.4 * k), 6, 0.13, white);
    stripe(row + 3, -2990 + side * 19.6, 0.13, 27.2, white);
  }
  stripe(x + side * 23, z, 0.24, 46, "#c04634");
  stripe(x, z + side * 23, 46, 0.24, "#c04634");
  stripe(3144, -2990 + side * 3, 20, 0.17, yellow);
  stripe(3305 + side * 21, -2595, 0.22, 292, yellow);
}
for (let i = 0; i < 27; i++) stripe(3100 + i * 1.4, -2990, 0.65, 4.8, white);
for (const i of [3140, 3145, 3150]) {
  for (const s of [-1, 1]) stripe(i, -2990 + s * 0.44, 1.35, 0.15, yellow, s * 0.78);
}
// Mark the baggage staging area beyond the stand, clear of the bridge and tow line.
stripe(x - 8, z - 26.5, 20, 0.15, white);
for (const dx of [-18, 2]) stripe(x + dx, z - 24.75, 0.15, 3.5, white);
for (let i = 0; i < 10; i++) stripe(x - 17 + i * 2, z - 24.75, 0.13, 3.7, white, 0.48);
for (let i = 0; i < 3; i++) {
  const u = x - 14 + i * 3.3,
    v = z - 19;
  paint.push(
    { p: [u, 0.43, v], s: [2.85, 0.24, 1.45], color: "#dfac42" },
    { p: [u, 1.95, v], s: [2.85, 0.15, 1.45], color: "#e9e4d3" },
    { p: [u, 1.2, v - 0.65], s: [2.75, 1.34, 0.1], color: "#839094" },
  );
  for (const side of [-1, 1]) {
    paint.push(
      { p: [u + side * 1.32, 1.22, v], s: [0.11, 1.35, 1.38], color: "#dce2d9" },
      { p: [u + side * 0.92, 0.22, v], s: [0.43, 0.44, 1.54], color: "#26292e" },
    );
  }
  for (let k = -1; k <= 1; k++)
    paint.push({
      p: [u + k * 0.8, 0.9, v],
      s: [0.73, 0.71, 1.05],
      color: ["#b65937", "#216376", "#525460"][(k + 1 + i) % 3]!,
    });
}
stripe(3269, -2994, 72, 0.22, yellow);
stripe(3235, -2994, 0.25, 4.8, yellow);
stripe(3305, -2762, 0.24, 484, yellow);
stripe(3367.5, -2490, 65, 0.24, yellow);
for (const x of [3384, 3385]) stripe(x, -2490, 0.25, 45, yellow);
for (const side of [-1, 1]) {
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) * Math.PI) / 32;
    stripe(
      3367.5 + side * (32.5 + 30 * Math.sin(a)),
      -2520 + 30 * Math.cos(a),
      3.04,
      0.24,
      yellow,
      side * a,
    );
  }
}
for (const i of [-105, -56, 0, 56, 105]) {
  const u = CGK.z + i;
  heads.push({
    p: [CGK.x - (i === 0 ? 6 : 2), i === 0 ? 5.11 : 4.37, u],
    s: [0.18, 0.17, 9],
    color: white,
  });
  pools.push({ p: [3144, 0.05, u], s: [24, 1, 34], color: "#dfb389" });
}
const palms = [-1, 1].flatMap((s) =>
  Array.from({ length: 8 }, (_, i) => ({
    x: 2987 + i * 12,
    z: -3040 + s * 21,
    seed: i + 13 * s,
    palm: true,
    scale: 1.35 + (i % 3) * 0.1,
  })),
);
for (let i = 0; i < 53; i++) {
  const z = -3089 + i * 3;
  paint.push(
    { p: [3136.25, 0.4, z], s: [0.23, 0.8, 0.23], color: "#374c55" },
    { p: [3136.25, 0.68, z], s: [0.25, 0.13, 0.25], color: yellow },
  );
}
const masts = [-3084, -2950, -2920];
for (const u of masts) {
  paint.push(
    { p: [3114, 7, u], s: [0.32, 14, 0.32], color: "#526069" },
    { p: [3114, 14, u], s: [0.72, 0.9, 3.4], color: "#36414b" },
    { p: [3114, 0.64, u], s: [0.82, 1.28, 0.82], color: "#c7a058" },
  );
  for (const offset of [-1.15, 0, 1.15])
    heads.push({ p: [3113.55, 13.9, u + offset], s: [0.3, 0.62, 0.96], color: white });
  pools.push({ p: [3100, 0.055, u], s: [47, 1, 42], color: "#abc5df" });
}
export function Apron({ parked }: { parked: boolean }) {
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        {masts.map((u) => (
          <CuboidCollider key={u} position={[3114, 7, u]} args={[0.41, 7, 0.41]} />
        ))}
      </RigidBody>
      <Trees spots={palms} />
      <OutdoorBatch items={paint} shadows={false} />
      <LampGlow heads={heads} pools={pools} />
      {parked && (
        <group position={[x, 0, z]} rotation-y={JET_PARK[2]}>
          <JetShadow />
        </group>
      )}
      <Plang
        text="←   Jalan ke landasan"
        sub="Naik pesawat lewat terminal"
        position={[3136, 0, -3035]}
        rotationY={-Math.PI / 2}
        mode="post"
        size={0.48}
        board="#12364b"
        subColor="#ffc95e"
        neon
        withCollider
      />
      <Plang
        text="P    Parkir   →"
        sub="Turun di sini   •   Terminal"
        position={[3096, 0, -3021]}
        rotationY={-Math.PI / 2}
        mode="post"
        size={0.6}
        board="#12364b"
        subColor="#ffc95e"
        twoSided
        neon
        withCollider
      />
      <Plang
        text="Keberangkatan   ↑"
        sub="Check-in   •   Garbarata A1"
        position={[3139, 0, -2996]}
        rotationY={-Math.PI / 2}
        mode="post"
        size={0.56}
        board="#12364b"
        subColor="#ffc95e"
        twoSided
        neon
        withCollider
      />
    </>
  );
}
