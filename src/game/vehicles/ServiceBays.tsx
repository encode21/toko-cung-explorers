/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshBasicMaterial, type Group } from "three";
import { WorkshopFacade } from "./WorkshopFacade";
import { useMobility } from "@/game/mobility/store";
import { useVehicleWarmup } from "@/game/assets/cars/vehicle-warmup";
import { startService, useWorkshop, workshopApproach } from "./workshop";
import { ownVehicle, renderedVehicles, useVehicleInput, cancelVehicleBoost } from "./runtime";
import { rideSeatPose, vehicleTransitioning } from "./model";
import { reducedMotion } from "./visual";
import { connectionId } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { gameUiBlocked } from "@/state/game-ui-store";
import type { BuildingLot } from "@/game/world/outdoor-layout";
import { EntryRing } from "@/game/home/EntryRing";
import { WORKSHOPS } from "@/game/world/expansion-plan";
import { PIT_BAY } from "@/game/mandalika/model";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { RangeCull } from "@/game/world/RangeCull";

const shutterSlats: OutdoorPart[] = [
  { p: [0, -1.9, 0], s: [4.49, 3.8, 0.12], color: "#79909a" },
  ...Array.from({ length: 12 }, (_, i): OutdoorPart => ({
    p: [0, -0.3 * (i + 1), 0.066],
    s: [4.47, 0.029, 0.032],
    color: "#384c56",
  })),
  ...[-1.4, 0, 1.4].flatMap((x): OutdoorPart[] => [
    { p: [x, -1.5, 0.085], s: [1.25, 0.51, 0.055], color: "#202f36" },
    { p: [x, -1.5, 0.12], s: [1.13, 0.39, 0.025], color: "#395466" },
    { p: [x, -1.36, 0.14], s: [1.13, 0.03, 0.01], color: "#85a6b5" },
  ]),
  { p: [0, -3.72, 0.07], s: [4.5, 0.16, 0.08], color: "#182630" },
  { p: [0, -3.61, 0.1], s: [4.49, 0.065, 0.04], color: "#ff982e" },
];
const signals: OutdoorPart[] = [-2.46, 2.46].map((x) => ({
  p: [x, 3.21, 0.39],
  s: [0.125, 0.66, 0.04],
  color: "#ffffff",
}));

export function WorkshopBuilding({ lot }: { lot: BuildingLot }) {
  const shutter = useRef<Group>(null);
  const signal = useMemo(() => new MeshBasicMaterial({ color: "#ffac35", toneMapped: false }), []);
  useEffect(() => () => signal.dispose(), [signal]);
  const justServiced = useRef<string | null>(null);
  useFrame((_, dt) => {
    const { service, enabled } = useWorkshop.getState();
    const car = ownVehicle();
    const pose =
      car?.mine &&
      car.occupants.some(
        (o) => o.seat === 0 && o.connectionId === connectionId && o.status === "active",
      )
        ? renderedVehicles.get(car.id)
        : undefined;
    const approach = pose ? workshopApproach(lot, pose) : "away";
    const servicing = service?.lot.id === lot.id;
    if (servicing) justServiced.current = service.id;
    else if (approach === "away" || (pose && pose.speed > 0)) justServiced.current = null;
    const arriving =
      approach !== "away" && pose && pose.speed >= 0 && justServiced.current !== car?.id;
    if (shutter.current) {
      const target = servicing || arriving ? 0.026 : 1;
      const scale = shutter.current.scale;
      if (scale.y !== target) {
        const step = reducedMotion() ? 1 : dt * 2.7;
        scale.y =
          scale.y < target ? Math.min(target, scale.y + step) : Math.max(target, scale.y - step);
        signal.color.set(scale.y < 0.2 ? "#4affad" : "#ffac35");
      }
    }
    if (
      !arriving ||
      approach !== "entry" ||
      !pose ||
      pose.speed <= 0 ||
      !car ||
      service ||
      !enabled ||
      vehicleTransitioning(car) ||
      gameUiBlocked() ||
      useGame.getState().pendingTeleport
    )
      return;

    // The server validates the stopped vehicle outside. Only its visual crosses the wall.
    const parked = { ...pose, speed: 0 };
    renderedVehicles.set(car.id, parked);
    const seat = rideSeatPose(car, parked, connectionId);
    useGame.getState().setPlayerPos([seat.x, seat.y, seat.z], false, parked.yaw);
    useVehicleInput.setState({ throttle: 0, steer: 0, brake: false });
    cancelVehicleBoost();
    startService(car.id, lot, parked, true);
  });
  return (
    <>
      <WorkshopFacade lot={lot} />
      <group position-z={lot.depth / 2}>
        <OutdoorBatch items={signals} material={signal} shadows={false} />
      </group>
      <group ref={shutter} position={[0, 3.9, lot.depth / 2 - 0.1]} name={"shutter-" + lot.id}>
        <OutdoorBatch items={shutterSlats} shadows={false} />
      </group>
    </>
  );
}

// The full-screen preview has its own canvas. Keep physics and network ticks running
// behind it, drawing the world only when an upload needs a real frame.
function WorkshopBackground() {
  useFrame(({ gl, scene, camera }) => {
    const warm = useVehicleWarmup.getState();
    if (warm.scene && warm.pending.length) gl.render(scene, camera);
  }, 1);
  return null;
}

export function ServiceBays({ mandalika = false }: { mandalika?: boolean }) {
  const active = useWorkshop((s) => s.service?.phase);
  const driving = useMobility((s) =>
    s.vehicles?.some(
      (v) =>
        v.mine &&
        v.occupants.some(
          (o) => o.connectionId === connectionId && o.seat === 0 && o.status === "active",
        ),
    ),
  );
  if (active === "quote") return <WorkshopBackground />;
  const bays = mandalika ? [PIT_BAY] : WORKSHOPS;
  return bays.map(({ id, position: [x, , z], label }) => (
    <RangeCull key={id} x={x} z={z} range={90}>
      {!active && !driving && (
        <EntryRing position={[x, 0.04, z]} label={label + " · Servis"} groundY={0.05} />
      )}
      <group
        position={[x, 0.057, z]}
        rotation-y={mandalika ? 0 : id === "bengkel-jaya" ? -Math.PI / 2 : Math.PI}
      >
        <OutdoorBatch items={laneMarks} shadows={false} />
      </group>
    </RangeCull>
  ));
}

const laneMarks: OutdoorPart[] = [-1, 1].flatMap((s): OutdoorPart[] => [
  {
    p: [s * 1.72, 0, -0.16],
    s: [0.1, 0.01, 3.45],
    color: "#ffc448",
  },
  ...[0, 0.82].map((z): OutdoorPart => ({
    p: [0.37 * s, 0, z],
    s: [0.91, 0.012, 0.14],
    ry: -0.52 * s,
    color: "#ffca49",
  })),
]);
