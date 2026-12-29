import { createRoot } from "react-dom/client";
import { StrictMode, Suspense, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Physics, useRapier } from "@react-three/rapier";
import { OutdoorNeighborhood } from "@/game/world/OutdoorNeighborhood";
import { TokoCung } from "@/game/world/TokoCung";
import { HalteJpo } from "@/game/world/HalteJpo";
import { GangScene, GangGate } from "@/game/gang/GangScene";
import { DeliveryTruck } from "@/game/warung/KulakanDeliveryScene";
import { deliveryRoute, deliveryJourney } from "@/game/warung/delivery-route";
import { cityBusLegs, cityBusReturn, BUS_STOPS } from "@/game/world/bus-routes";
import { pathLength, sampleRide } from "@/game/world/bus-motion";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { useGame } from "@/state/game-store";
import { useGang } from "@/game/gang/store";
import { useWarung } from "@/game/warung/store";
import { WarungScene } from "@/game/warung/WarungScene";
import { warungOrigin } from "@/game/warung/model";
import { trafficVehicles } from "@/game/traffic/traffic-runtime";
import { startGangFixture } from "../obby/gang";
import { createSnapshot } from "../warung/data";
import { BusRide } from "@/game/world/BusRide";
import { CityBusFleet } from "@/game/world/CityBusFleet";
import { BusCollider } from "@/game/world/BusCollider";
import { busPose, useBusRide, startBusRide } from "@/game/world/bus-ride";
import { SwimmingBeach } from "@/game/swimming/SwimmingBeach";
import { useNet } from "@/net/net-store";
import { playerId } from "@/net/useWorldChannel";
import { vehiclesOverlap } from "@/game/traffic/traffic-math";
import { Npcs } from "@/game/npc/Npc";
import { crossingPhase } from "@/game/traffic/crossing-signals";
const busTest = new URLSearchParams(location.search).has("bus");
const area = (new URLSearchParams(location.search).get("area") ?? "city") as
  "city" | "gang" | "interior";
const qa: Partial<
  Record<"blocker" | "checkRoutes" | "snapshot" | "startBus" | "advance" | "view" | "at", unknown>
> & { ready: boolean; frames: number } = { ready: false, frames: 0 };
Object.assign(window, { transitQA: qa });
if (busTest)
  useNet.setState({
    connected: true,
    roster: [{ id: playerId, name: "QA", available: true, busScene: "city" }],
  });
startGangFixture();
useGang.setState((state) => ({
  data: { ...state.data!, layout: { ...state.data!.layout, gate: { x: -12, z: 100 } } },
}));
const layout = useGang.getState().data!.layout;
useGang.setState({ inside: area === "gang" ? 1 : null });
useGame.setState({
  overlay: "none",
  playerPos: area === "city" ? [8, 0.83, -26] : [6000, 0.83, 3010],
});
const wallNow = Date.now.bind(Date);
let time = busTest
  ? Number(new URLSearchParams(location.search).get("clock") ?? 195010000)
  : wallNow();
Date.now = () => time;
// The passenger bus, the two street buses and their mock server share one simulation clock.
if (busTest) {
  Object.assign(window, { busServerTime: time });
  performance.now = () => time;
}
const base = time;
const trip = {
  id: 900,
  warungId: 37,
  gang: 1,
  house: 1,
  departAt: base,
  etaAt: base + 150000,
  returnAt: base + 285000,
};
const route = deliveryRoute(1);
function Probe() {
  const three = useThree(),
    { world, rapier } = useRapier();
  const blocker = useRef<ReturnType<typeof world.createRigidBody> | null>(null);
  const collisions = useRef(new Set<string>());
  qa.blocker = (x: number, z: number) => {
    const target = { x, z, dx: 0, dz: 1, speed: 0, halfWidth: 0.92, halfLength: 2.05 };
    for (const [id, vehicle] of trafficVehicles)
      if (id !== "ride-junction-regression" && vehiclesOverlap(target, vehicle)) return false;
    if (!blocker.current) {
      blocker.current = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased());
      blocker.current.userData = { rideId: "junction-regression" };
      world.createCollider(
        rapier.ColliderDesc.cuboid(0.92, 0.75, 2.05).setTranslation(0, 0.85, 0),
        blocker.current,
      );
    }
    blocker.current.setTranslation({ x, y: 0, z }, true);
    blocker.current.setNextKinematicTranslation({ x, y: 0, z });
    trafficVehicles.set("ride-junction-regression", target);
    return true;
  };
  useFrame(() => {
    qa.frames++;
    qa.ready = true;
    if (busTest) {
      const vehicles = [...trafficVehicles];
      for (let i = 0; i < vehicles.length; i++)
        for (let j = i + 1; j < vehicles.length; j++)
          if (vehiclesOverlap(vehicles[i]![1], vehicles[j]![1]))
            collisions.current.add([vehicles[i]![0], vehicles[j]![0]].sort().join(" / "));
    }
  });
  qa.checkRoutes = (bus = false) => {
    const shape = bus
      ? new rapier.Cuboid(area === "gang" ? 1.35 : 1.4, 1.4, area === "gang" ? 4.15 : 5.65)
      : new rapier.Cuboid(...VEHICLE_DEFINITIONS.truck.collision.half);
    const paths = bus
      ? area === "gang"
        ? [
            [
              {
                x: -1.6,
                z:
                  Math.ceil(useGang.getState().data!.houses.length / 2) * layout.house_spacing +
                  155,
              },
              { x: -1.6, z: -7 },
            ],
            [
              { x: -1.6, z: -7 },
              { x: -1.6, z: -160 },
            ],
          ]
        : [
            [BUS_STOPS.gerbang.pose, { x: -28.4, z: 200 }],
            cityBusReturn(200),
            ...cityBusLegs("pasar", "kota").map((l) => l.path),
            ...cityBusLegs("kota", "keliling").map((l) => l.path),
          ]
      : area === "gang"
        ? [route.gangOut, route.gangBack]
        : [route.cityOut, route.cityBack];
    const blocked = [];
    for (let k = 0; k < paths.length; k++)
      for (let d = 0; d <= pathLength(paths[k]); d += bus ? 0.1 : 0.5) {
        const p = sampleRide(paths[k], d);
        const x = p.x + (area === "gang" ? 6000 : 0),
          z = p.z + (area === "gang" ? 3000 : 0);
        const c = world.intersectionWithShape(
          { x, y: bus ? 1.85 : VEHICLE_DEFINITIONS.truck.collision.centerY, z },
          { x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) },
          shape,
          rapier.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined,
          undefined,
          undefined,
          (c) => !!c.parent()?.isFixed(),
        );
        if (c) blocked.push({ leg: k, d, x, z, collider: c.translation() });
      }
    return blocked;
  };
  qa.snapshot = () => {
    const root = three.scene.getObjectByName(`DeliveryTrip:${trip.id}`);
    const truck = root?.getObjectByName("DeliveryVehicle");
    return {
      bus: { ...busPose, ...useBusRide.getState() },
      collisions: [...collisions.current],
      signals: { x: crossingPhase(time, "x"), z: crossingPhase(time, "z") },
      nearbyTraffic: [...trafficVehicles].filter(
        ([, v]) => Math.hypot(v.x - busPose.x, v.z - busPose.z) < 35,
      ),
      visible: root?.visible,
      position: truck?.getWorldPosition(truck.position.clone()).toArray(),
      porter: root?.getObjectByName("DeliveryPorter")?.visible,
      traffic: [...trafficVehicles].filter(([id]) => id.startsWith("kulakan-trip")),
    };
  };
  qa.startBus = () => {
    void startBusRide({
      title: "Keliling kota",
      from: BUS_STOPS.kota,
      legs: cityBusLegs("kota", "keliling"),
      arrive: async () => true,
    });
  };
  qa.advance = async (frames: number) => {
    three.setFrameloop("never");
    const render = three.gl.render;
    three.gl.render = () => {};
    for (let i = 0; i < frames; i++) {
      time += 1000 / 60;
      if (busTest) Object.assign(window, { busServerTime: time });
      three.advance(three.clock.elapsedTime + 1 / 60);
      if (i % 30 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    }
    three.gl.render = render;
    three.advance(three.clock.elapsedTime + 1 / 60);
  };
  qa.view = (eye: number[], target: number[]) => {
    three.camera.position.set(...(eye as [number, number, number]));
    three.camera.lookAt(...(target as [number, number, number]));
    three.gl.render(three.scene, three.camera);
  };
  return null;
}
function Scene() {
  const [revision, setRevision] = useState(0);
  qa.at = (seconds: number) => {
    time = base + seconds * 1000;
    setRevision((v) => v + 1);
  };
  if (area === "interior") {
    const data = createSnapshot("waiting");
    data.warung!.id = 37;
    data.warung!.deliveryTrips = [trip];
    useWarung.setState({ inside: { ...data.warung!, ownerName: "QA" }, data, serviceView: true });
  }
  return (
    <Canvas
      camera={{
        position:
          area === "gang"
            ? [6016, 12, 3025]
            : area === "interior"
              ? [warungOrigin(37)[0], 3.1, warungOrigin(37)[2] - 4.15]
              : [24, 12, -8],
        far: 700,
      }}
      onCreated={({ camera }) =>
        camera.lookAt(
          ...((area === "gang"
            ? [6000, 1, 3010]
            : area === "interior"
              ? [warungOrigin(37)[0], 0.7, warungOrigin(37)[2] + 1]
              : [8, 1, -26]) as [number, number, number]),
        )
      }
    >
      <color attach="background" args={["#c8d5dc"]} />
      <ambientLight intensity={1.7} />
      <directionalLight position={[40, 60, 20]} intensity={2} />
      <Suspense fallback={null}>
        <Physics>
          <Probe />
          {area === "city" ? (
            <>
              <OutdoorNeighborhood />
              <TokoCung />
              <HalteJpo />
              <GangGate />
              <SwimmingBeach />
              {busTest && (
                <>
                  <BusCollider />
                  <CityBusFleet />
                  <Npcs />
                </>
              )}
            </>
          ) : area === "gang" ? (
            <GangScene />
          ) : (
            <WarungScene key={revision} />
          )}
          {area !== "interior" && !busTest && (
            <DeliveryTruck
              key={revision}
              card={{ id: 37, truckEta: trip.etaAt }}
              depth={15.4}
              journey={{ trip, area, layout }}
            />
          )}
        </Physics>
      </Suspense>
      {busTest && <BusRide service="city" />}
    </Canvas>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div style={{ height: "100vh" }}>
      <Scene />
    </div>
  </StrictMode>,
);
