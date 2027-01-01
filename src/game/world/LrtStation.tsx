/** @jsxImportSource @/game/jsx */
import { StairFlight } from "../player/StairFlight";
import { fixedCityBounds } from "./visual-matrices";
import { useCityBody } from "./CityColliders";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useGLTF } from "@react-three/drei";
import type { Group, Material, Mesh, Object3D } from "three";
import { interiorGlow } from "./interior-glow";
import { BuildingDetail } from "./BuildingDetail";
import { busNow, useBusService } from "./bus-service";
import { LRT, LRT_LINK, LRT_STOPS, lrtDoors, lrtSide, type LrtStop } from "./lrt";
import { LRT_STATIONS, type LrtStationPlan } from "./lrt-layout";
import { Model } from "./Model";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { Plang } from "./Plang";
import { RangeCull } from "./RangeCull";

type V3 = [number, number, number];
const { concourse: C, platform: P } = LRT;
const yellow = "#f2b705",
  white = "#eceff0",
  pale = "#c9cfd1",
  dark = "#2f363b",
  red = "#b3202c";

/** Solid box between two corners. */
function Box({ a, b }: { a: V3; b: V3 }) {
  return (
    <CuboidCollider
      args={[Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, Math.abs(b[2] - a[2]) / 2]}
      position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
    />
  );
}
/** Ramp under a stair flight, with both side rails. `half` is the clear half width. */
function Flight({
  x,
  half,
  from,
  to,
  steps,
}: {
  x: number;
  half: number;
  from: [y: number, z: number];
  to: [y: number, z: number];
  steps: number;
}) {
  const rise = to[0] - from[0],
    run = to[1] - from[1],
    length = Math.hypot(rise, run) / 2;
  return (
    <>
      <StairFlight
        bottom={[x, from[0], from[1]]}
        top={[x, to[0], to[1]]}
        width={half * 2}
        count={steps}
      />
      <group
        position={[x, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2]}
        rotation-x={-Math.atan2(rise, Math.abs(run)) * Math.sign(run)}
      >
        <CuboidCollider args={[half + 0.1, 0.1, length + 0.02]} position={[0, -0.1, 0]} />
        {[-1, 1].map((side) => (
          <CuboidCollider
            key={side}
            args={[0.05, 0.6, length]}
            position={[side * (half + 0.08), 0.6, 0]}
          />
        ))}
      </group>
    </>
  );
}

const gates = Array.from({ length: 11 }, (_, i) => -5.95 + i * 1.19).filter(
  (x) => Math.abs(x) >= 1.1,
);
const doorZ = [-1, 0, 1].flatMap((car) => [-5.02, 5.02].map((d) => car * 18.5 + d));

function Colliders({ plan }: { plan: LrtStationPlan }) {
  const body = useCityBody();
  const { stop, towers } = plan;
  return (
    <RigidBody {...fixedCityBounds} ref={body} name={stop.id}>
      <Box a={[-6.6, 7.3, -16.1]} b={[6.6, C, 16.1]} />
      <Box a={[-6.5, C, -16.1]} b={[6.5, 11.3, -15.95]} />
      <Box a={[-6.5, C, 15.95]} b={[stop.linked ? 3.1 : 6.5, 11.3, 16.1]} />
      {stop.linked && <Box a={[5.3, C, 15.95]} b={[6.5, 11.3, 16.1]} />}
      {[-1, 1].map((s) => (
        <group key={s}>
          {towers.some((t) => t.side === s) ? (
            <>
              <Box a={[s * 6.32, C, -16]} b={[s * 6.5, 11.3, -1.5]} />
              <Box a={[s * 6.32, C, 1.5]} b={[s * 6.5, 11.3, 16]} />
            </>
          ) : (
            <Box a={[s * 6.32, C, -16]} b={[s * 6.5, 11.3, 16]} />
          )}
          {gates.map((x) => (
            <Box
              key={x}
              a={[x - 0.12, C, s * 4.6 - 0.75]}
              b={[x + 0.12, C + 1.05, s * 4.6 + 0.75]}
            />
          ))}
          <Box a={[-1.2, C, s * 4.55]} b={[1.2, C + 2, s * 4.65]} />
          <Box a={[s * 5.75, C, -3.45]} b={[s * 6.3, C + 1.7, -1.95]} />
          <Box a={[s * 5.75, C, 1.95]} b={[s * 6.3, C + 1.7, 3.45]} />
          <Flight steps={30} x={0} half={1.02} from={[C, s * 13.5]} to={[P, s * 5.5]} />
          {/* Platform: two strips beside the stairwells, doors shut off the track.
              The wall is taller than the doors so the follow camera stays on the platform. */}
          <Box a={[s * 1.15, P - 0.4, -30]} b={[s * 3.25, P, 30]} />
          <Box a={[s * 3.05, P, -30]} b={[s * 3.25, P + 3.6, 30]} />
          <Box a={[-3.2, P, s * 29.9]} b={[3.2, P + 1.6, s * 30.1]} />
          <Box a={[-1.15, P - 0.4, s * 13.5]} b={[1.15, P, s * 30]} />
          <Box a={[s * 1.17, P, 5.5]} b={[s * 1.27, P + 1.1, 13.65]} />
          <Box a={[s * 1.17, P, -13.65]} b={[s * 1.27, P + 1.1, -5.5]} />
          <Box a={[-1.25, P, s * 13.55]} b={[1.25, P + 1.1, s * 13.65]} />
          {[18, 26].map((z) => (
            <Box key={z} a={[-0.58, P, s * z - 2.2]} b={[0.58, P + 0.9, s * z + 2.2]} />
          ))}
        </group>
      ))}
      <Box a={[-1.15, P - 0.4, -5.5]} b={[1.15, P, 5.5]} />
      <Box a={[-1, C, -1]} b={[1, 15.7, 0.97]} />
      {towers.map(({ side, dir, x }) => (
        <group key={side}>
          <Box a={[side * 6.3, 7.8, -1.5]} b={[side * (x + 1.15), C, 1.5]} />
          <Box a={[side * 6.4, C, -dir * 1.6]} b={[side * (x - 1.05), C + 2.4, -dir * 1.45]} />
          <Box a={[side * 6.4, C, dir * 1.45]} b={[side * (x - 0.95), C + 2.4, dir * 1.6]} />
          <Box a={[side * (x + 1.02), C, -1.6]} b={[side * (x + 1.15), C + 2.4, 1.6]} />
          <Box a={[side * x - 1.05, 0, -dir * 3.6]} b={[side * x + 1.05, 12, -dir * 1.57]} />
          <Flight
            x={side * x}
            steps={46}
            half={LRT.stairHalf}
            from={[0.085, dir * 14.5]}
            to={[C, dir * 1.5]}
          />
          <Box a={[side * x - 0.16, 0, -0.3]} b={[side * x + 0.16, 7.8, 0.3]} />
          <Box a={[side * x - 0.14, 0, dir * 6]} b={[side * x + 0.14, 4.8, dir * 6.4]} />
        </group>
      ))}
      {plan.columns.map(({ z, x }) =>
        x.map((off, i) => (
          <Box
            key={z + ":" + i}
            a={[(i ? 1 : -1) * off - 0.4, 0, z - 0.5]}
            b={[(i ? 1 : -1) * off + 0.4, 7, z + 0.5]}
          />
        )),
      )}
      {stop.linked && (
        <>
          <Box
            a={[LRT_LINK.x - LRT_LINK.half, C - 0.3, LRT_LINK.from]}
            b={[LRT_LINK.x + LRT_LINK.half, C, LRT_LINK.stairs]}
          />
          {[-1, 1].map((s) => (
            <Box
              key={s}
              a={[LRT_LINK.x + s * 0.95, C, LRT_LINK.from]}
              b={[LRT_LINK.x + s * 1.05, C + 2.2, LRT_LINK.stairs]}
            />
          ))}
          <Flight
            steps={14}
            x={LRT_LINK.x}
            half={0.92}
            from={[LRT_LINK.deck, LRT_LINK.to]}
            to={[C, LRT_LINK.stairs]}
          />
        </>
      )}
    </RigidBody>
  );
}

/** Portal frames, the interchange walkway and panels the shared model leaves open. */
function structure({ stop, towers, columns }: LrtStationPlan) {
  const parts: OutdoorPart[] = [];
  const box = (a: V3, b: V3, color: string) =>
    parts.push({
      p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      s: [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])],
      color,
    });
  for (const { z, x } of columns) {
    const outside = Math.abs(z) > 17;
    const [low, top] = outside ? [10.45, 11.35] : [6.3, 7.3];
    box([-x[0] - 0.4, low, z - 0.6], [x[1] + 0.4, top, z + 0.6], pale);
    x.forEach((off, i) => {
      const side = i ? 1 : -1;
      box([side * off - 0.4, 0, z - 0.5], [side * off + 0.4, low + 0.02, z + 0.5], pale);
    });
    if (!outside)
      for (const side of [-1, 1])
        box([side * 6.95 - 0.3, 7.2, z - 0.35], [side * 6.95 + 0.3, 11.4, z + 0.35], pale);
  }
  for (const s of [-1, 1]) {
    if (!towers.some((t) => t.side === s)) {
      box([s * 6.36, C, -1.65], [s * 6.44, 9.3, 1.65], white);
      box([s * 6.38, 9.3, -1.65], [s * 6.42, 10.9, 1.65], "#86a9c9");
    }
    // Platform ends.
    box([-3.2, P, s * 30 - 0.05], [3.2, P + 1.1, s * 30 + 0.05], white);
    box([-3.2, P + 1.1, s * 30 - 0.07], [3.2, P + 1.25, s * 30 + 0.07], yellow);
  }
  if (!stop.linked) box([2.9, C, 15.95], [5.5, 10.95, 16.05], white);
  else {
    const { x, half, from, stairs, to, deck } = LRT_LINK;
    box([x - half, C - 0.3, from], [x + half, C, stairs], pale);
    for (const s of [-1, 1]) {
      const e = x + s * (half + 0.04);
      box([e - 0.06, C - 0.55, from], [e + 0.06, C + 0.35, stairs], yellow);
      box([e - 0.04, C + 1.02, from], [e + 0.04, C + 1.1, stairs], white);
      for (let z = from; z <= stairs + 0.1; z += (stairs - from) / 12)
        box([e - 0.04, C, z - 0.04], [e + 0.04, C + 2.2, z + 0.04], white);
    }
    box([x - half - 0.15, C + 2.2, from], [x + half + 0.15, C + 2.32, stairs], yellow);
    const steps = 14,
      rise = (C - deck) / steps,
      run = (to - stairs) / steps;
    for (let i = 0; i < steps; i++) {
      const y = C - rise * (i + 0.5),
        z = stairs + run * (i + 0.5);
      box([x - half, y - 0.22, z - run / 2 - 0.02], [x + half, y, z + run / 2 + 0.02], pale);
    }
    for (const s of [-1, 1])
      for (const h of [0.12, 1.05])
        parts.push({
          p: [x + s * (half + 0.02), (C + deck) / 2 + h, (stairs + to) / 2],
          s: [0.08, h > 1 ? 0.08 : 0.4, Math.hypot(to - stairs, C - deck)],
          rx: Math.atan2(C - deck, to - stairs),
          color: h > 1 ? white : yellow,
        });
  }
  return parts;
}
const leaves = (fore: -1 | 1): OutdoorPart[] =>
  doorZ.flatMap((z) => [
    { p: [0, P + 0.72, z + fore * 0.5], s: [0.05, 1.24, 0.98], color: "#b9cdd8" },
    { p: [0, P + 0.2, z + fore * 0.5], s: [0.07, 0.28, 0.98], color: yellow },
    { p: [0, P + 0.75, z + fore * 0.05], s: [0.08, 1.3, 0.06], color: dark },
  ]);
const LEAVES = { 1: leaves(1), [-1]: leaves(-1) } as Record<-1 | 1, OutdoorPart[]>;

/** Platform screen doors, opened by the same clock as the train on that track. */
function ScreenDoors({ stop }: { stop: LrtStop }) {
  const refs = useRef<(Group | null)[]>([]);
  useFrame(() => {
    const now = busNow(),
      synced = useBusService.getState().synced;
    ([0, 1] as const).forEach((direction) => {
      const open = synced ? lrtDoors(stop.id, direction, now) : 0;
      for (const [i, fore] of [-1, 1].entries()) {
        const leaf = refs.current[direction * 2 + i];
        if (leaf) leaf.position.z = fore * 0.9 * open;
      }
    });
  });
  return ([0, 1] as const).map((direction) =>
    ([-1, 1] as const).map((fore, i) => (
      <group
        key={direction + ":" + fore}
        ref={(g) => void (refs.current[direction * 2 + i] = g)}
        position-x={lrtSide(stop, direction) * 3.12}
      >
        <OutdoorBatch items={LEAVES[fore]} shadows={false} />
      </group>
    )),
  );
}

function Signs({ plan: { stop, towers } }: { plan: LrtStationPlan }) {
  const index = LRT_STOPS.indexOf(stop);
  return (
    <>
      {([0, 1] as const).map((direction) => {
        const side = lrtSide(stop, direction),
          next = LRT_STOPS[(index + (direction ? 11 : 1)) % 12]!;
        return (
          <group key={direction}>
            {[-10, 10].map((z) => (
              <Plang
                key={z}
                mode="hanging"
                twoSided
                text={`${direction + 1}  ·  arah ${next.label}`}
                sub={stop.name}
                size={0.2}
                width={2.5}
                board={red}
                position={[side * 2, 16, z]}
              />
            ))}
            {[-14, 14].map((z) => (
              <Plang
                key={z}
                text={stop.label}
                sub="Stasiun LRT"
                size={0.46}
                width={4.4}
                board={red}
                position={[side * 7.4, 14, z]}
                rotationY={(-side * Math.PI) / 2}
              />
            ))}
          </group>
        );
      })}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Plang
            text={stop.name}
            size={0.62}
            width={6.6}
            board={red}
            position={[s > 0 ? -1.7 : 0, 10.1, s * 16.12]}
            rotationY={s > 0 ? 0 : Math.PI}
          />
          <Plang
            text="Peron 1 & 2"
            size={0.18}
            width={1.9}
            board="#16294f"
            position={[0, 10.4, s * 13.7]}
            rotationY={s > 0 ? 0 : Math.PI}
          />
        </group>
      ))}
      {towers.map(({ side, dir, x }) => (
        <Plang
          key={side}
          text={stop.name}
          size={0.24}
          width={2.2}
          board={red}
          position={[side * (x + 0.05), 11.18, dir * 1.72]}
          rotationY={dir > 0 ? 0 : Math.PI}
        />
      ))}
    </>
  );
}

/** The shared station model, lit from within. All twelve stations reuse one geometry and material. */
const shells = new WeakMap<Object3D, { mesh: Mesh; material: Material }[]>();
function Shell({ lite }: { lite: string }) {
  const { scene } = useGLTF(`/assets/world/lrt-station${lite}.glb`);
  let list = shells.get(scene);
  if (!list) {
    scene.updateMatrixWorld(true);
    list = [];
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh)
        list!.push({
          mesh,
          material: interiorGlow(mesh.material as Material, mesh.matrixWorld, 0.38, true),
        });
    });
    shells.set(scene, list);
  }
  return list.map(({ mesh, material }) => (
    <mesh
      key={mesh.uuid}
      geometry={mesh.geometry}
      material={material}
      matrix={mesh.matrixWorld}
      matrixAutoUpdate={false}
      castShadow
      receiveShadow
      dispose={null}
    />
  ));
}

const PARTS = LRT_STATIONS.map(structure);
function Station({ plan, parts }: { plan: LrtStationPlan; parts: OutdoorPart[] }) {
  const { stop, towers } = plan;
  const kit = (lite: string) => (
    <>
      <Shell lite={lite} />
      {towers.map(({ side, dir, x }) => (
        <group key={side}>
          <group
            position={[side * x, 0, 0]}
            rotation-y={side > 0 ? 0 : Math.PI}
            scale={[1, 1, side * dir]}
          >
            <Model url={`/assets/world/lrt-access${lite}.glb`} groundAlign={false} />
          </group>
          <group position={[side * 6.4, 0, 0]} scale={[side * (x - 1.05 - 6.4), 1, 1]}>
            <Model url="/assets/world/lrt-bridge.glb" groundAlign={false} />
          </group>
        </group>
      ))}
    </>
  );
  return (
    <group position={[stop.x, 0, stop.z]} rotation-y={stop.yaw} name={stop.id}>
      <Colliders plan={plan} />
      <RangeCull x={stop.x} z={stop.z} range={420} stream>
        <OutdoorBatch items={parts} shadows={false} castShadow />
        <BuildingDetail x={stop.x} z={stop.z} fallback={kit("-lite")}>
          {kit("")}
          <ScreenDoors stop={stop} />
          <Signs plan={plan} />
        </BuildingDetail>
      </RangeCull>
    </group>
  );
}
export function LrtStations() {
  return LRT_STATIONS.map((plan, i) => (
    <Station key={plan.stop.id} plan={plan} parts={PARTS[i]!} />
  ));
}
