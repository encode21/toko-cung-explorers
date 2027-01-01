/** @jsxImportSource @/game/jsx */
import { StairFlight } from "../player/StairFlight";
import { fixedCityBounds } from "./visual-matrices";
import { useCityBody } from "./CityColliders";
import { RigidBody, CuboidCollider } from "@react-three/rapier";
import { BridgeLights, BridgeLightingClock } from "./BridgeLights";
import { BRT_BRIDGE, BRT_LEGS, BRT_WIDTH, BRT_PLATFORM, BRT_STOPS } from "./transjakarta";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { BuildingDetail } from "./BuildingDetail";
import { Model } from "./Model";
import { Plang } from "./Plang";
import { LRT_LINK, LRT_STOPS } from "./lrt";
import { ASPHALT_Y } from "./semanggi-mesh";

const red: OutdoorPart[] = [];
for (const { path } of BRT_LEGS) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      dx = b.x - a.x,
      dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    red.push({
      p: [a.x + dx / 2, ASPHALT_Y + 0.01 + (i % 2) * 0.0005, a.z + dz / 2],
      s: [BRT_WIDTH, 0.006, length + (length < 2 ? 0.36 : 0.01)],
      ry: Math.atan2(dx, dz),
      color: "#973d38",
    });
  }
}
const linked = (id: string) => LRT_STOPS.some((s) => s.linked && s.halte === id);
const { width, height, length, roof } = BRT_PLATFORM;
const railSections = [
  [-6.23, -0.17],
  [1.71, 3.74],
  [5.62, 6.23],
] as const;
const bridge = BRT_BRIDGE;
const extension = (bridge.busStairsX - bridge.stairsX) / 2;
const landing = bridge.z - bridge.halfDepth;

function Flight({
  x,
  start,
  y,
  halfWidth,
}: {
  x: number;
  start: number;
  y: number;
  halfWidth: number;
}) {
  const run = landing - start,
    rise = bridge.height - y;
  const pitch = -Math.atan2(rise, run);
  const half = Math.hypot(rise, run) / 2;
  // The top of the inclined box (not its centre) joins both horizontal floors.
  return (
    <>
      <StairFlight
        bottom={[x, y, start]}
        top={[x, bridge.height, landing]}
        width={halfWidth * 2}
        count={x === 0 ? 28 : 32}
      />
      <group position={[x, y + rise / 2, start + run / 2]} rotation-x={pitch}>
        {/* Overlap landings by 1 cm so rotated flights cannot leave a seam in Rapier. */}
        <CuboidCollider args={[halfWidth, 0.09, half + 0.01]} position={[0, -0.09, 0]} />
        {[-1, 1].map((side) => (
          <CuboidCollider
            key={side}
            args={[0.045, 0.46, half]}
            position={[side * (halfWidth - 0.05), 0.46, 0]}
          />
        ))}
      </group>
    </>
  );
}

// Local +Z is the bridge end. Both side flights meet the same level deck as the centre ramp.
function PlatformColliders({ linked }: { linked: boolean }) {
  const body = useCityBody();
  return (
    <RigidBody {...fixedCityBounds} ref={body}>
      <CuboidCollider args={[width / 2, height / 2, length / 2]} position={[0, height / 2, 0]} />
      <CuboidCollider args={[1.6, 0.46, 5.225]} position={[0, roof + 0.46, 1.075]} />
      <CuboidCollider args={[1.29, 1.5, 1.05]} position={[0, 2.14, -5.2]} />
      <Flight x={0} start={length / 2} y={height} halfWidth={1.14} />
      <CuboidCollider
        args={[12.42 + extension, 0.19, bridge.halfDepth]}
        position={[-extension, bridge.height - 0.19, bridge.z]}
      />
      <CuboidCollider
        args={[12.36 + extension, 0.55, 0.05]}
        position={[-extension, bridge.height + 0.55, bridge.z + bridge.halfDepth]}
      />
      {[-1, 1].map((side) => {
        const extra = side < 0 ? 2 * extension : 0;
        return (
          <group key={side}>
            <Flight
              x={side * (bridge.stairsX + extra)}
              start={bridge.stairStart}
              y={bridge.floor}
              halfWidth={0.94}
            />
            <CuboidCollider
              args={[1.06, 0.042, 7.65]}
              position={[side * (bridge.stairsX + extra), 0.042, 9.55]}
            />
            <CuboidCollider
              args={[0.51, 2.65, 0.51]}
              position={[side * (bridge.stairsX + extra), 2.7, bridge.z]}
            />
            <CuboidCollider
              args={[0.06, 0.55, bridge.halfDepth]}
              position={[side * (12.36 + extra), bridge.height + 0.55, bridge.z]}
            />
            {(linked && side > 0
              ? // The LRT interchange stairs come down through this railing.
                [
                  [1.12, LRT_LINK.x - LRT_LINK.half],
                  [LRT_LINK.x + LRT_LINK.half, 10.56],
                ]
              : [[1.12, 10.56 + extra]]
            ).map(([a, b]) => (
              <CuboidCollider
                key={a}
                args={[(b! - a!) / 2, 0.55, 0.05]}
                position={[(side * (a! + b!)) / 2, bridge.height + 0.55, landing]}
              />
            ))}
            <CuboidCollider args={[0.225, 0.26, 1.075]} position={[side * 0.94, 0.9, -3]} />
            {railSections.map(([a, b]) => (
              <CuboidCollider
                key={a}
                args={[0.08, 0.46, (b - a) / 2]}
                position={[side * 1.405, 1.1, (a + b) / 2]}
              />
            ))}
          </group>
        );
      })}
    </RigidBody>
  );
}

export function TransJakarta() {
  return (
    <group name="TransJakarta">
      <BridgeLightingClock />
      <OutdoorBatch items={red} shadows={false} />
      {BRT_STOPS.map(({ id, name, line, board: [x, , z], yaw }) => (
        <group key={id} position={[x, 0, z]} rotation-y={yaw}>
          <PlatformColliders linked={linked(id)} />
          <BridgeLights linked={linked(id)} />
          <BuildingDetail
            x={x}
            z={z}
            fallback={
              <Model
                url={`/assets/world/busway${linked(id) ? "-link" : ""}-lite.glb`}
                groundAlign={false}
              />
            }
          >
            <Model
              url={`/assets/world/busway${linked(id) ? "-link" : ""}.glb`}
              groundAlign={false}
            />
            <Plang
              text={line + "  ·  " + name}
              sub="TransJakarta"
              size={0.19}
              width={2.72}
              board="#095185"
              position={[0, 3.24, 6.175]}
            />
            <Plang
              text="TransJakarta"
              size={0.23}
              width={2.72}
              board="#095185"
              position={[0, 3.31, -6.24]}
              rotationY={Math.PI}
            />
            <Plang
              text={line + "  ·  " + name}
              size={0.215}
              board="#095185"
              position={[-1.58, 3.76, 1.08]}
              rotationY={-Math.PI / 2}
            />
          </BuildingDetail>
        </group>
      ))}
    </group>
  );
}
