/** @jsxImportSource @/game/jsx */
import { LoftFlight } from "../player/StairFlight";
import { Suspense } from "react";
import { Text } from "@react-three/drei";
import { ConvexHullCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import { MeshBasicMaterial, MeshStandardMaterial } from "three";
import { useHud } from "@/state/hud-store";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { MOTOR_BAYS, MOTOR_ROUNDS } from "./gallery";
import { ATRIUM_EDGE, MOTOR_DECK, MOTOR_STAIRS, SHOWROOM_ROOM, STAIR_OPENING } from "./layout";

const { frontZ, bottomZ, stairsX, stairsWidth, y } = MOTOR_STAIRS;
const { halfDepth: d, halfWidth: w } = SHOWROOM_ROOM;
const stone = "#c9b9a4",
  reveal = "#54483f",
  dark = "#28292d",
  ivory = "#fff2ce";
const glass = new MeshStandardMaterial({
  transparent: true,
  opacity: 0.145,
  depthWrite: false,
  roughness: 0.17,
  metalness: 0.12,
});
const led = new MeshBasicMaterial({ toneMapped: false });
const panels: OutdoorPart[] = [],
  lights: OutdoorPart[] = [],
  piers: OutdoorPart[] = [],
  frames: OutdoorPart[] = [],
  stairPanes: OutdoorPart[] = [],
  panes: OutdoorPart[] = [];
const slab = 0.66;
const solids: OutdoorPart[] = MOTOR_DECK.map(({ x, z, width, depth }) => ({
  p: [x, y - slab / 2, z],
  s: [width, slab, depth],
  color: dark,
}));
const guards: OutdoorPart[] = [];

// Set the glass back into a stone surround. Only the transparent parts let the orbit camera through.
const wallHeight = SHOWROOM_ROOM.height - y;
const head = wallHeight - 1.12;
const sill = 0.14;
function galleryWall(
  at: number,
  alongZ: boolean,
  start: number,
  end: number,
  windows: [number, number][],
  headerEnd = end,
) {
  const axis = (a: number, b: number, c: number): [number, number, number] =>
    alongZ ? [c, b, a] : [a, b, c];
  const block = (
    from: number,
    to: number,
    bottom: number,
    top: number,
    depth: number,
    color: string,
  ): OutdoorPart => ({
    p: axis((from + to) / 2, y + (bottom + top) / 2, at),
    s: axis(to - from, top - bottom, depth),
    color,
  });

  const beam = (bottom: number, top: number, depth: number, color: string) =>
    block(start, end, bottom, top, depth, color);
  solids.push(
    block(start, headerEnd, head, wallHeight, 0.34, stone),
    beam(-slab + 0.09, sill, 0.32, stone),
  );
  lights.push(block(start, headerEnd, head - 0.028, head, 0.26, ivory));
  panels.push(beam(-slab, -slab + 0.09, 0.28, reveal));
  lights.push(beam(-slab + 0.025, -slab + 0.065, 0.29, ivory));

  let edge = start;
  for (const [left, right] of windows) {
    piers.push(block(edge, left, sill, head, 0.32, stone));
    frames.push(
      block(left, right, sill, sill + 0.045, 0.12, reveal),
      block(left, right, head - 0.07, head, 0.13, reveal),
      block(left, left + 0.04, sill, head, 0.11, reveal),
      block(right - 0.04, right, sill, head, 0.11, reveal),
    );
    panes.push(block(left, right, sill + 0.045, head - 0.07, 0.026, "#bce3f0"));
    guards.push(block(left, right, sill, head, 0.1, dark));
    edge = right;
  }
  piers.push(block(edge, end, sill, head, 0.32, stone));
}

// Keep the wordmark and each turntable in view from the entrance. Leave the stair landing open.
const divider = MOTOR_ROUNDS[2].right.x * 0.6;
const jamb = 0.34;
galleryWall(
  frontZ,
  false,
  -ATRIUM_EDGE,
  STAIR_OPENING,
  [
    [-STAIR_OPENING + jamb, -divider - jamb],
    [-divider + jamb, divider - jamb],
    [divider + jamb, STAIR_OPENING - jamb],
  ],
  ATRIUM_EDGE,
);
const rearGap = (MOTOR_BAYS.A3.z + MOTOR_BAYS.A2.z) / 2;
const frontGap = (MOTOR_BAYS.A2.z + MOTOR_BAYS.A1.z) / 2;
for (const side of [-1, 1]) {
  galleryWall(side * (ATRIUM_EDGE + 0.13), true, frontZ, d, [
    [frontZ + 0.48, rearGap - jamb],
    [rearGap + jamb, frontGap - jamb],
    [frontGap + jamb, d - 1.05],
  ]);
  // Recessed strips under the gallery and supports aligned between the side bays.
  for (const x of [14.4, 21.6])
    lights.push({ p: [side * x, y - slab - 0.03, 0], s: [0.092, 0.06, d * 2], color: ivory });
  for (const z of [-7.45, 0.35, 8.15]) {
    solids.push({ p: [side * 16.95, (y - slab) / 2, z], s: [0.46, y - slab, 0.5], color: dark });
    lights.push({
      p: [side * 16.71, (y - slab) / 2, z],
      s: [0.035, y - slab, 0.09],
      color: "#ffcb87",
    });
  }
}
for (const dz of [1.15, 10.55])
  lights.push({ p: [0, y - slab - 0.03, frontZ - dz], s: [2 * w - 1, 0.055, 0.08], color: ivory });

// Closed risers keep visitors out of the stair core. Feet follow a single smooth ramp.
const run = bottomZ - frontZ,
  length = Math.hypot(y, run);
const midZ = (frontZ + bottomZ) / 2,
  rx = Math.atan2(y, run);
const edges = [STAIR_OPENING, ATRIUM_EDGE];
const ramp = new Float32Array(edges.flatMap((x) => [x, 0, bottomZ, x, 0, frontZ, x, y, frontZ]));
const steps = 32;
const tread = run / steps;
const cap = 0.032;
for (let i = 0; i < steps; i++) {
  const top = (y * (i + 1)) / steps;
  const z = bottomZ - tread * (i + 0.5);
  panels.push(
    {
      p: [stairsX, (top - cap) / 2, z],
      s: [stairsWidth - 0.08, top - cap, tread],
      color: "#a19383",
    },
    {
      p: [stairsX, top - cap / 2, z],
      s: [stairsWidth - 0.08, cap, tread],
      color: "#dacdbd",
    },
  );
}

// A recessed base and one continuous light on each side replace the individual step lights.
panels.push({
  p: [stairsX, 0.055, midZ],
  s: [stairsWidth - 0.07, 0.11, run],
  color: reveal,
});
for (const x of edges) {
  const side = (
    h: number,
    height: number,
    width: number,
    color: string,
    centerX = x,
  ): OutdoorPart => ({
    p: [centerX, y / 2 + h, midZ],
    s: [width, height, length],
    color,
    rx,
  });
  guards.push(side(0.72, 1.4, 0.098, dark));
  panels.push(side(0.055, 0.24, 0.12, stone));
  lights.push(side(-0.055, 0.028, 0.128, ivory));

  // Inset the glass so the handrail ends flush at the landing, clear of the gallery wall.
  const railX = x + Math.sign(stairsX - x) * 0.09;
  stairPanes.push(side(0.64, 0.88, 0.032, "#acd2e1", railX));
  panels.push(
    side(1.12, 0.06, 0.075, dark, railX),
    { p: [railX, 0.635, bottomZ - 0.024], s: [0.075, 1.02, 0.055], color: dark },
    { p: [railX, y + 0.56, frontZ + 0.025], s: [0.075, 1.16, 0.055], color: dark },
  );
}
// Keep the floor arrow clear of the first tread.
for (const dx of [-1, 1]) {
  lights.push({
    p: [stairsX + dx * 0.23, 0.013, bottomZ + 0.62],
    s: [0.57, 0.02, 0.084],
    ry: -dx * 0.54,
    color: ivory,
  });
}

const structure = [...solids, ...piers];
const windowTrim = [...frames, ...piers];

export function MotorAtrium() {
  // A wide catalog shot may cross the glass or a pier. Keep their colliders in place.
  const catalog = useHud((s) => s.sheet === "showroom");
  return (
    <group name="MotorAtrium">
      <LoftFlight ramp={ramp} count={steps} />
      <OutdoorBatch items={solids} shadows={false} />
      <OutdoorBatch items={panels} shadows={false} />
      <OutdoorBatch items={lights} material={led} shadows={false} />
      <OutdoorBatch items={stairPanes} material={glass} shadows={false} />
      <group name="MotorGlazing" visible={!catalog}>
        <OutdoorBatch items={windowTrim} shadows={false} />
        <OutdoorBatch items={panes} material={glass} shadows={false} />
      </group>
      <Suspense fallback={null}>
        <Text
          position={[stairsX, 0.012, bottomZ + 1.38]}
          rotation-x={-Math.PI / 2}
          fontSize={0.39}
          color={ivory}
          letterSpacing={0.1}
        >
          LT. 2
        </Text>
        <Text
          position={[stairsX, y + 0.015, frontZ - 0.56]}
          rotation={[-Math.PI / 2, 0, Math.PI]}
          fontSize={0.28}
          color={ivory}
          letterSpacing={0.08}
        >
          LT. 1 / KELUAR
        </Text>
      </Suspense>
      <RigidBody type="fixed" colliders={false} name="MotorBalcony">
        {structure.map(({ p, s }, i) => (
          <CuboidCollider key={i} position={p} args={[s[0] / 2, s[1] / 2, s[2] / 2]} />
        ))}
      </RigidBody>
      <RigidBody type="fixed" colliders={false} userData={{ cameraPassThrough: true }}>
        {guards.map(({ p, s, rx }, i) => (
          <CuboidCollider
            key={i}
            position={p}
            rotation={[rx ?? 0, 0, 0]}
            args={[s[0] / 2, s[1] / 2, s[2] / 2]}
          />
        ))}
      </RigidBody>
      <RigidBody
        type="fixed"
        colliders={false}
        name="MotorStairs"
        userData={{ showroomStairs: true }}
      >
        <ConvexHullCollider args={[ramp]} friction={0.95} />
      </RigidBody>
    </group>
  );
}
