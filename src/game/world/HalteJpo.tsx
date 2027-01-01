/** @jsxImportSource @/game/jsx */
import { StairFlight } from "../player/StairFlight";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Halte } from "@/game/gang/Halte";
import { Plang } from "./Plang";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { HALTE, JPO, MARKET_HALTE } from "./halte-jpo";
import {
  bridgeParts,
  pillars,
  roundParts,
  lampHeads,
  lampPools,
  roofHeight,
  nameplate,
  warning,
  deckZ,
  deckLen,
  railLen,
  flights,
  steps,
  stairRise,
} from "./shop-footbridge";
import { LampGlow } from "./RoadsideProps";

type V3 = [number, number, number];
const STEEL = "#c9cdd1";
const H = JPO.height;
const SLOPE = Math.atan(stairRise / JPO.run);
const RAMP = Math.hypot(JPO.run, stairRise);

function Stairs({ fromX, z, dir }: (typeof flights)[number]) {
  const midX = fromX + (dir * JPO.run) / 2;
  const rz = -dir * SLOPE;
  return (
    <RigidBody
      type="fixed"
      colliders={false}
      position={[midX, H - stairRise / 2, z]}
      rotation={[0, 0, rz]}
    >
      {/* The surface of the ramp meets the landing, not the centre of the box. */}
      <CuboidCollider args={[RAMP / 2 + 0.01, 0.06, JPO.width / 2]} position={[0, -0.06, 0]} />
      {/* Offset vertically in world space so the camera sweep follows the sloping canopy. */}
      <CuboidCollider
        args={[RAMP / 2, 0.115, JPO.width / 2 + 0.055]}
        position={[Math.sin(rz) * roofHeight, Math.cos(rz) * roofHeight, 0]}
      />
      {[-1, 1].map((side) => (
        <CuboidCollider
          key={side}
          args={[RAMP / 2, 0.6, 0.05]}
          position={[0, 0.6, side * (JPO.width / 2)]}
        />
      ))}
    </RigidBody>
  );
}

// Leave the street side of the shelter clear of the north stair railing.
const roofOffset = 0.18;
const halte = (p: V3, s: V3, color: string): OutdoorPart => ({
  p: [HALTE.x + p[0], p[1], HALTE.z + p[2]],
  s,
  color,
});
const PARTS: OutdoorPart[] = [
  ...bridgeParts,
  // Halte: raised platform, metal roof, glass back wall, bench, gate (tap to pay Rp3.500)
  halte([0, 0.08, 0], [HALTE.width, 0.16, HALTE.depth], "#747778"),
  halte([0, 0.17, -HALTE.depth / 2 + 0.32], [HALTE.width, 0.02, 0.24], "#f2c247"),
  halte([0, 3.05, roofOffset], [HALTE.width + 0.6, 0.2, HALTE.depth + 0.24], "#30383e"),
  halte([0, 2.85, roofOffset], [HALTE.width + 0.4, 0.2, HALTE.depth + 0.1], STEEL),
  ...[-HALTE.width / 2, -HALTE.width / 6, HALTE.width / 6, HALTE.width / 2].map((x) =>
    halte([x, 1.5, HALTE.depth / 2 - 0.1], [0.14, 2.8, 0.14], "#0a639d"),
  ),
  halte([0, 1.4, HALTE.depth / 2 - 0.1], [HALTE.width, 1.8, 0.06], "#a9cfe3"),
  halte([-2.5, 0.45, HALTE.depth / 2 - 0.45], [3, 0.12, 0.5], "#5183a5"),
  halte([2.6, 0.55, -0.6], [0.4, 0.9, 0.3], "#3a3f45"),
  halte([2.6, 1.05, -0.6], [0.3, 0.12, 0.25], "#39b26b"),
];

/** Halte Toko Cung + JPO over 4-lane Jalan Utama (see halte-jpo.ts for the layout). */
export function HalteJpo() {
  return (
    <group name="HalteJpo">
      <Halte position={[MARKET_HALTE.x, 0, MARKET_HALTE.z]} label="HALTE PASAR · Bus Rp3.500" />
      <OutdoorBatch items={PARTS} />
      <OutdoorBatch items={roundParts} shape="round" />
      <LampGlow heads={lampHeads} pools={lampPools} />
      {[-1, 1].map((side) => (
        <group key={side} position={[JPO.x + side * (JPO.width / 2 + 0.105), H, 0]}>
          <Plang
            text="JPO TOKO CUNG"
            sub={side > 0 ? "← Halte TransCung" : "Halte TransCung →"}
            position={[0, nameplate.y, nameplate.z]}
            rotationY={(side * Math.PI) / 2}
            size={0.37}
            width={nameplate.width}
            board="#16765a"
            frameColor="#ebdfb8"
            textColor="#fff6d9"
          />
          <Plang
            text="HATI-HATI"
            sub="Lintasan bus"
            position={[0, warning.y, warning.z]}
            rotationY={(side * Math.PI) / 2}
            size={0.27}
            width={warning.width}
            board="#f8b539"
            frameColor="#61382a"
            textColor="#402822"
          />
        </group>
      ))}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[JPO.width / 2, 0.15, deckLen / 2]}
          position={[JPO.x, H - 0.15, deckZ]}
        />
        <CuboidCollider
          args={[JPO.width / 2 + 0.18, 0.13, deckLen / 2 + 0.13]}
          position={[JPO.x, H + roofHeight, deckZ]}
        />
        {[-1, 1].map((side) => (
          <CuboidCollider
            key={side}
            args={[0.05, 0.7, railLen / 2]}
            position={[JPO.x + side * (JPO.width / 2), H + 0.7, deckZ + side * (JPO.width / 2)]}
          />
        ))}
        {[-1, 1].map((side) => (
          <CuboidCollider
            key={"end" + side}
            args={[JPO.width / 2, 0.53, 0.045]}
            position={[JPO.x, H + 0.53, deckZ + side * (deckLen / 2 - 0.055)]}
          />
        ))}
        {pillars.map(({ p, s }) => (
          <CuboidCollider key={p.join(",")} args={[s[0] / 2, s[1] / 2, s[2] / 2]} position={p} />
        ))}
      </RigidBody>
      {flights.map((flight) => (
        <group key={flight.dir}>
          <StairFlight
            bottom={[flight.fromX + flight.dir * JPO.run, H - stairRise, flight.z]}
            top={[flight.fromX, H, flight.z]}
            width={JPO.width}
            count={steps}
          />
          <Stairs {...flight} />
        </group>
      ))}

      {/* Halte sign and back-wall collider (its boxes are in PARTS) */}
      <group position={[HALTE.x, 0, HALTE.z]}>
        <Plang
          mode="wall"
          text="HALTE TOKO CUNG"
          sub="TransCung · Rp3.500"
          position={[-2.3, 3.49, -HALTE.depth / 2 + 0.05]}
          rotationY={Math.PI}
          width={4.55}
          size={0.34}
          board="#2c5d8a"
        />
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider
            args={[HALTE.width / 2, 0.9, 0.05]}
            position={[0, 0.9, HALTE.depth / 2 - 0.1]}
          />
        </RigidBody>
      </group>
    </group>
  );
}
