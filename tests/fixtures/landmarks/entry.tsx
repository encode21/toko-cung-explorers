/* eslint-disable react-refresh/only-export-components -- Standalone QA fixture. */
// Fixed-camera stills of authored landmarks: ?cam=x,y,z,tx,ty,tz&worldTime=HH:MM
import { Suspense, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics, useRapier } from "@react-three/rapier";
import { InstancedMesh, Mesh, Vector3 } from "three";
import { siteAt } from "@/game/venues/layout";
import { VenueFronts } from "@/game/venues/VenueFronts";
import VenueScene from "@/game/venues/VenueScene";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { OutdoorNeighborhood } from "@/game/world/OutdoorNeighborhood";
import { SwimmingBeach } from "@/game/swimming/SwimmingBeach";
import { FishingPier } from "@/game/fishing/FishingPier";
import { CityHelipad } from "@/game/mountain/CityHelipad";
import { MountainScene } from "@/game/mountain/MountainScene";
import { ClubFacade } from "@/game/club/ClubFacade";
import { PrincipalBuilding } from "@/game/dungeon/DungeonScene";
import { BusModel } from "@/game/world/BusModel";
import { brtStop, BRT_BRIDGE, BRT_PLATFORM, BRT_STOPS } from "@/game/world/transjakarta";
import { LodAvatar } from "@/game/npc/LodAvatar";
import { MOSQUE_TERRACE } from "@/game/world/mosque-layout";
import { useGame } from "@/state/game-store";
import "@/styles.css";

const cam = (new URLSearchParams(location.search).get("cam") ?? "22,3,18,22,3,35")
  .split(",")
  .map(Number);
const benchmark = new URLSearchParams(location.search).has("benchmark");
const arena = siteAt(cam[0]!, cam[2]!);
const checkFlags = new URLSearchParams(location.search).has("flags");
const hi = Math.abs(cam[2]! + 1000) < 100;
const stop = brtStop(hi ? "tj-thamrin" : "tj-sudirman");
const busway = !hi && Math.abs(cam[2]! - stop.board[2]) < 44;
if (
  cam[0]! < -200 ||
  hi ||
  busway ||
  cam[2]! < -1200 ||
  (cam[0]! > 90 && cam[0]! < 145 && cam[2]! > 90)
) {
  // Outdoor district loading follows the player even in this free-camera fixture.
  useGame.setState({ playerPos: [cam[0]!, 0.83, cam[2]!] });
}
function Camera() {
  useFrame(({ camera, gl }) => {
    Object.assign(window, {
      drawQA: { calls: gl.info.render.calls, triangles: gl.info.render.triangles },
    });
    camera.position.set(cam[0]!, cam[1]!, cam[2]!);
    camera.lookAt(cam[3]!, cam[4]!, cam[5]!);
    window.landmarksReady = true;
  });
  return null;
}
function MosqueProbe() {
  const { world, rapier } = useRapier();
  const connections = useRef(0);
  const [origin, direction] = useMemo(() => [new Vector3(), new Vector3()] as const, []);
  useFrame(({ scene }) => {
    const ray = () => {
      const hit = world.castRay(new rapier.Ray(origin, direction), 30, true);
      return hit?.timeOfImpact ?? null;
    };
    if (cam[0]! < -500 || cam[2]! > 350) {
      const city = cam[0]! < -500;
      const waves = scene
        .getObjectByName(city ? "OpenOcean" : "MountainOcean")
        ?.getObjectByName("water") as Mesh | undefined;
      Object.assign(window, {
        yachtReady: !!scene
          .getObjectByName(city ? "Yacht-city" : "Yacht-mountain")
          ?.getObjectByProperty("isMesh", true),
        waveFrame: waves?.morphTargetInfluences?.findIndex((v) => v > 0.01),
      });
      return;
    }
    if (Math.abs(cam[0]! - 60) < 10 && Math.abs(cam[2]! - 49) < 10) {
      Object.assign(window, {
        ec135Ready: !!scene.getObjectByName("Helicopter-city")?.getObjectByName("MainRotor"),
      });
      return;
    }
    if (checkFlags) {
      const flags = scene.getObjectsByProperty(
        "name",
        cam[0]! > 0 ? "MountainRedWhiteFlagCloth" : "RedWhiteFlagCloth",
      ) as Mesh[];
      const folds = flags.map(({ geometry }) => {
        const positions = geometry.getAttribute("position");
        return [positions.getZ(0), positions.getZ(positions.count - 1)];
      });
      Object.assign(window, { folds });
      return;
    }
    if (arena) {
      origin.set(arena.spawn[0], 1, arena.spawn[2]);
      direction.set(0, -1, 0);
      const floor = ray();
      if (floor === null) return;
      origin.set(arena.x, 1, arena.z + arena.depth / 2 - 2);
      const exit = ray();
      direction.set(0, 1, 0);
      const roof = ray();
      Object.assign(window, { arenaQA: { floor, exit, roof, indoor: arena.indoor } });
      return;
    }
    if (hi) {
      Object.assign(window, { hiReady: !!scene.getObjectByName("bundaran-hi") });
      return;
    }
    if (busway) {
      const [x, , z] = stop.board;
      direction.set(0, -1, 0);
      origin.set(x, 3, z);
      const floor = ray();
      origin.set(x, 5, z + (BRT_PLATFORM.length + BRT_PLATFORM.ramp) / 2);
      const ramp = ray();
      origin.set(x, 8, z + BRT_BRIDGE.z);
      const span = ray();
      const stairs = [-1, 1].map((side) => {
        origin.set(x + (side < 0 ? -BRT_BRIDGE.busStairsX : BRT_BRIDGE.stairsX), 5, z + 9.4);
        return ray();
      });
      // Sample the walkable surface from both sidewalks across each bridge to its platform.
      const gaps: string[] = [];
      if (floor !== null && connections.current < BRT_STOPS.length) {
        connections.current = BRT_STOPS.filter(({ board, yaw, id }) => {
          const c = Math.round(Math.cos(yaw)),
            s = Math.round(Math.sin(yaw));
          const { height, z, halfDepth, stairsX, stairStart } = BRT_BRIDGE;
          function clear(side: number, along: number, y: number) {
            origin.set(board[0] + side * c + along * s, y + 1.8, board[2] - side * s + along * c);
            const dist = ray() ?? 0;
            if (Math.abs(dist - 1.8) < 0.02) return true;
            gaps.push([id, side, along, y, dist].join(" "));
            return false;
          }
          for (const side of [-BRT_BRIDGE.busStairsX, 0, stairsX]) {
            const start = side ? stairStart : BRT_PLATFORM.length / 2;
            const bottom = side ? BRT_BRIDGE.floor : BRT_PLATFORM.height;
            for (let k = 0; k <= 24; k++) {
              const t = k / 24;
              if (!clear(side, start + t * (z - halfDepth - start), bottom + t * (height - bottom)))
                return false;
              if (!clear(side * t, z, height)) return false;
            }
          }
          return true;
        }).length;
      }
      const passenger = scene.getObjectByName("qa-passenger");
      let meshes = 0;
      passenger?.traverseVisible((o) => {
        if (o instanceof Mesh) meshes++;
      });
      Object.assign(window, {
        stationQA: {
          detailed: !!scene.getObjectByName("busway"),
          connections: connections.current,
          gaps,
          floor,
          ramp,
          span,
          stairs,
          meshes,
        },
      });
      return;
    }
    const mosque = scene.getObjectByName("MasjidCung");
    if (!mosque) return;
    const mosqueRay = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => {
      mosque.localToWorld(origin.set(x, y, z));
      direction.set(dx, dy, dz).transformDirection(mosque.matrixWorld);
      return ray();
    };
    origin.set(MOSQUE_TERRACE.position[0], 2, MOSQUE_TERRACE.bounds.maxZ - 0.7);
    direction.set(0, -1, 0);
    const terrace = ray();
    let instances = 0,
      meshes = 0;
    mosque.traverseVisible((o) => {
      if (o instanceof Mesh) meshes++;
      if (o instanceof InstancedMesh) instances += o.count;
    });
    Object.assign(window, {
      mosqueQA: {
        courtyardToHall: mosqueRay(0, 1, 12, 0, 0, -1),
        floor: mosqueRay(0, 2, 5.5, 0, -1, 0),
        dome: mosqueRay(0, 28, -3.1, 0, -1, 0),
        minaret: mosqueRay(-9, 1, 12, 0, 0, -1),
        portico: mosqueRay(0, 10, 6, 0, -1, 0),
        colonnade: mosqueRay(8.75, 6, 7, 0, -1, 0),
        terrace,
        cathedral: !!scene.getObjectByName("katedral"),
        office: !!scene.getObjectByName("wali-kota"),
        detailed: !!scene.getObjectByName("istiqlal"),
        retiredDungeon: !!scene.getObjectByName("principal-dungeon"),
        instances,
        meshes,
      },
    });
  });
  return null;
}
declare global {
  interface Window {
    landmarksReady?: boolean;
  }
}
createRoot(document.getElementById("root")!).render(
  <main style={{ height: "100dvh" }}>
    <Canvas camera={{ fov: 55, far: 500 }} dpr={1} shadows>
      <Camera />
      <SceneEnvironment outdoor={!arena?.indoor} />
      <Suspense fallback={null}>
        <Physics>
          {arena ? (
            <VenueScene site={arena} />
          ) : (
            <>
              <OutdoorNeighborhood />
              {cam[0]! < -500 && (
                <>
                  <SwimmingBeach />
                  <FishingPier />
                </>
              )}
              {Math.abs(cam[0]! - 60) < 10 && Math.abs(cam[2]! - 49) < 10 && <CityHelipad />}
              {!benchmark && cam[0]! < -200 && <VenueFronts />}
              {(busway || hi) && (
                <>
                  <group position={[stop.pose.x, 0, stop.pose.z]} rotation-y={stop.yaw}>
                    <BusModel line={stop.line} />
                  </group>
                  <group
                    name="qa-passenger"
                    position={[
                      stop.board[0] + Math.sin(stop.yaw) * 4,
                      BRT_PLATFORM.height,
                      stop.board[2] + Math.cos(stop.yaw) * 4,
                    ]}
                  >
                    <LodAvatar lodId="qa-passenger" avatarId="npc-shopper-1" speed={0} />
                  </group>
                </>
              )}
              <MountainScene />
              <PrincipalBuilding />
              <ClubFacade />
            </>
          )}
          <MosqueProbe />
        </Physics>
      </Suspense>
    </Canvas>
  </main>,
);
