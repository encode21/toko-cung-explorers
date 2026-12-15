/** @jsxImportSource @/game/jsx */
import { isMotorcycle } from "../vehicles/motorcycles";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  Group,
  MeshStandardMaterial,
  Object3D,
  SpotLight,
  Vector3,
  type PlaneGeometry,
} from "three";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { blueprintGeometries } from "../assets/blueprint-geometry";
import { carBlueprint, isSportBody, sculptedNose } from "../vehicles/blueprints";
import type { VehicleKind } from "@/game/assets/vehicles";
import { showroomCarGeometries } from "@/game/assets/showroom-car-geometry";
import { sceneLighting } from "@/game/time/lighting";
import { renderedVehicleMotion, renderedVehicles } from "@/game/vehicles/runtime";

const vehicles = new Map<Group, number>();
let headlightMap: CanvasTexture | undefined;

// The two pools stay visible to every observer, even when another car owns the dynamic lights.
function roadBeams() {
  if (headlightMap) return headlightMap;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  // One continuous intensity field. At the bumper the two sources are distinct,
  // then the wider cones overlap into a soft pool without a hot centre seam.
  const pixels = ctx.createImageData(256, 256);
  for (let row = 0; row < 256; row++) {
    const t = row / 255;
    const spread = 0.049 + t * 0.235;
    const falloff = (1 - Math.exp(-((t / 0.123) ** 2))) * (1 - t) ** 1.55;
    for (let col = 0; col < 256; col++) {
      const x = col / 255 - 0.5;
      const beam = (dx: number) => Math.exp(-0.5 * (dx / spread) ** 2);
      const edge = Math.min(1, (0.5 - Math.abs(x)) * 10);
      const light = 1 - (1 - beam(x - 1 / 14)) * (1 - beam(x + 1 / 14));
      const i = 4 * (row * 256 + col);
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
      pixels.data[i + 3] = 255 * light * falloff * edge;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return (headlightMap = new CanvasTexture(canvas));
}

export function RoadBeams({ kind }: { kind: VehicleKind }) {
  const { x, z } = VEHICLE_DEFINITIONS[kind].headlights;
  const mesh = useRef<Mesh<PlaneGeometry, MeshBasicMaterial>>(null);
  const position = useMemo(() => new Vector3(), []);
  useFrame(({ camera }) => {
    const beam = mesh.current;
    if (!beam) return;
    beam.visible =
      sceneLighting.street > 0.01 &&
      beam.getWorldPosition(position).distanceToSquared(camera.position) < 45 * 45;
    beam.material.opacity = 0.235 * sceneLighting.street ** 2;
  });
  if (isMotorcycle(kind) || !x) return null;
  return (
    <mesh ref={mesh} name="TwinRoadBeams" rotation-x={-Math.PI / 2} position={[0, 0.064, z + 6]}>
      <planeGeometry args={[14 * x, 12]} />
      <meshBasicMaterial
        map={roadBeams()}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
        color="#fff4d7"
      />
    </mesh>
  );
}
/** Lens geometry follows the same +Z-forward contract as every existing traffic vehicle. */
export function VehicleLights({
  kind,
  rideId,
}: {
  kind: VehicleKind;
  rideId?: string | undefined;
}) {
  const root = useRef<Group>(null);
  const brake = useRef({ speed: 0, glow: 0 });
  const velocity = kind === "cung-velocity";
  const imperial = kind === "cung-imperial";
  const eclipse = kind === "cung-eclipse";
  const showroomCar = velocity || imperial;
  const blueprint = carBlueprint(kind);
  const sculpted = blueprint && sculptedNose(blueprint);
  const lens = velocity ? "#82ddfb" : imperial ? "#a4e5f6" : blueprint ? "#e5f4ff" : "#fff1c6";
  const glow = showroomCar ? lens : "#fff0c6";
  const front = useMemo(
    () => new MeshStandardMaterial({ color: lens, emissive: glow, emissiveIntensity: 0 }),
    [lens, glow],
  );
  const rear = useMemo(
    () => new MeshStandardMaterial({ color: "#d6313d", emissive: "#ff3025", emissiveIntensity: 0 }),
    [],
  );
  useLayoutEffect(
    () => () => {
      front.dispose();
      rear.dispose();
    },
    [front, rear],
  );
  const bike = isMotorcycle(kind);
  const d = VEHICLE_DEFINITIONS[kind];
  const { x, y, z, round } = d.headlights;
  useLayoutEffect(() => {
    const node = root.current!;
    vehicles.set(node, bike ? 0 : x);
    return () => {
      vehicles.delete(node);
    };
  }, [bike, x]);
  useFrame((_, dt) => {
    front.emissiveIntensity = sceneLighting.street * 3;
    // Brake lights: player rides glow while slowing hard (works for remote drivers too).
    const b = brake.current;
    const speed = Math.abs((rideId && renderedVehicles.get(rideId)?.speed) || 0);
    const braking =
      (rideId ? renderedVehicleMotion.get(rideId)?.braking : undefined) ??
      (dt > 0 && b.speed - speed > 6 * dt);
    b.glow += ((braking ? 1 : 0) - b.glow) * (1 - Math.exp(-(braking ? 20 : 6) * dt));
    b.speed = speed;
    rear.emissiveIntensity = sceneLighting.street * 2 + b.glow * 2.6;
  });
  return (
    <group ref={root} name="VehicleHeadlights" position={[0, y, z]}>
      {kind === "baja-ev" ? (
        <>
          <mesh geometry={blueprintGeometries["baja-ev-daylight"]} position={[0, -y, -z + 0.002]}>
            <primitive attach="material" object={front} />
          </mesh>
          <mesh geometry={blueprintGeometries["baja-ev-tailLed"]} position={[0, -y, -z - 0.002]}>
            <primitive attach="material" object={rear} />
          </mesh>
        </>
      ) : showroomCar ? (
        <mesh geometry={showroomCarGeometries[`${kind}-daylight`]} position={[0, -y + 0.004, -z]}>
          <primitive attach="material" object={front} />
        </mesh>
      ) : (
        (x === 0 ? [0] : [-x, x]).map((offset) => (
          <group key={offset} position={[offset, 0, 0]}>
            {sculpted ? (
              <mesh
                geometry={blueprintGeometries[`${blueprint}-daylight${offset < 0 ? "-left" : ""}`]}
                position={[-offset, -y, -z + 0.002]}
              >
                <primitive attach="material" object={front} />
              </mesh>
            ) : (
              <mesh
                position={
                  eclipse
                    ? [0, 0, 0.036]
                    : blueprint
                      ? [0, round ? 0 : 0.045, blueprint === "city-car" ? 0.111 : 0.08]
                      : [0, 0, 0]
                }
                scale-z={eclipse ? 0.17 : 1}
                rotation-x={blueprint === "pickup" ? Math.PI / 2 : 0}
                rotation-z={
                  bike && x !== 0
                    ? -Math.sign(offset) * 0.2
                    : blueprint && !round
                      ? Math.sign(offset) * 0.095
                      : 0
                }
                rotation-y={bike && x !== 0 ? Math.sign(offset) * 0.5 : 0}
              >
                {blueprint === "pickup" ? (
                  <cylinderGeometry args={[0.145, 0.145, 0.018, 24]} />
                ) : round ? (
                  <sphereGeometry args={[eclipse ? 0.05 : 0.16, 12, 8]} />
                ) : blueprint ? (
                  <boxGeometry args={[blueprint === "city-car" ? 0.21 : 0.405, 0.037, 0.018]} />
                ) : (
                  <boxGeometry
                    args={[
                      bike ? 0.2 : kind === "truck" || kind === "mpv" ? 0.29 : 0.42,
                      bike ? 0.045 : kind === "mpv" ? 0.08 : kind === "car" ? 0.12 : 0.17,
                      kind === "mpv" ? 0.008 : 0.025,
                    ]}
                  />
                )}
                <primitive attach="material" object={front} />
              </mesh>
            )}
            {isSportBody(blueprint) ? (
              <mesh
                geometry={blueprintGeometries[`${blueprint}-tailLed${offset < 0 ? "-left" : ""}`]}
                position={[-offset, -y, -z - 0.002]}
              >
                <primitive attach="material" object={rear} />
              </mesh>
            ) : (
              !eclipse &&
              (!bike || offset === -x) && (
                <mesh
                  position={[
                    bike ? -offset : 0,
                    bike
                      ? (kind === "sport-bike" ? 0.94 : kind === "scooter" ? 0.8 : 0.68) - y
                      : blueprint
                        ? 0.035
                        : -0.01,
                    bike ? -z - 1.02 : -z - d.size[2] / 2 + (blueprint ? -0.057 : 0.04),
                  ]}
                >
                  <boxGeometry
                    args={
                      bike
                        ? [0.22, 0.065, 0.025]
                        : blueprint
                          ? [round || blueprint === "city-car" ? 0.18 : 0.4, 0.045, 0.016]
                          : [0.25, 0.14, 0.025]
                    }
                  />
                  <primitive attach="material" object={rear} />
                </mesh>
              )
            )}
          </group>
        ))
      )}
      {velocity &&
        [-0.62, -0.39, 0.39, 0.62].map((offset) => (
          <mesh
            key={offset}
            position={[offset, 0.76 - y, -d.size[2] / 2 - z - 0.058]}
            rotation-y={Math.PI}
          >
            <ringGeometry args={[0.05, 0.071, 12]} />
            <primitive attach="material" object={rear} />
          </mesh>
        ))}
      {imperial &&
        [-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * (d.size[0] / 2 - 0.39), 0.77 - y, -d.size[2] / 2 - z - 0.035]}
            rotation-y={side * -0.25}
          >
            <boxGeometry args={[0.155, 0.07, 0.014]} />
            <primitive attach="material" object={rear} />
          </mesh>
        ))}
      {eclipse && (
        <mesh position={[0, 0.947 - y, -1.161 - z]}>
          <boxGeometry args={[0.18, 0.036, 0.012]} />
          <primitive attach="material" object={rear} />
        </mesh>
      )}
    </group>
  );
}

/** A fixed pool illuminates the road for the nearest vehicles; no per-car shadow maps. */
export function VehicleLightPool() {
  const lights = useMemo(
    () =>
      Array.from({ length: 2 }, () => {
        const light = new SpotLight("#fff1d4", 0, 25, 0.405, 0.94, 1.25);
        light.name = "VehicleRoadLight";
        light.castShadow = false;
        light.target = new Object3D();
        return light;
      }),
    [],
  );
  const point = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);
  useFrame(({ camera }) => {
    const candidates = [...vehicles.keys()]
      .filter((node) => {
        let visible = node.visible;
        node.traverseAncestors((parent) => {
          if (!parent.visible) visible = false;
        });
        return visible;
      })
      .map((node) => {
        node.updateWorldMatrix(true, false);
        node.getWorldPosition(point);
        return { node, distance: point.distanceToSquared(camera.position) };
      })
      .filter((v) => v.distance < 45 * 45)
      .sort((a, b) => a.distance - b.distance);
    const sources = candidates.flatMap(({ node }) => {
      const x = vehicles.get(node)!;
      return (x ? [-x, x] : [0]).map((offset) => ({ node, offset }));
    });
    lights.forEach((light, i) => {
      const source = sources[i];
      light.intensity = source ? (source.offset ? 13 : 36) * sceneLighting.street : 0;
      if (!source) return;
      const { node: vehicle, offset } = source;
      vehicle.localToWorld(light.position.set(offset, 0, 0.085));
      target.set(offset * 1.12, -1.04, 8);
      vehicle.localToWorld(target);
      light.target.position.copy(target);
      light.target.updateMatrixWorld();
    });
  });
  return (
    <>
      {lights.map((light, i) => (
        <group key={i}>
          <primitive object={light} />
          <primitive object={light.target} />
        </group>
      ))}
    </>
  );
}
