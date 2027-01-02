/** @jsxImportSource @/game/jsx */
import { PATROL_WAGON, type PatrolSignal } from "./patrol-car";
import { GlbCar, type AnimateCar } from "../assets/cars/GlbCar";
import type { WheelSetup } from "../assets/cars/rims";
import { isGlbCar } from "../assets/cars/car";
import { MotorcycleBody } from "../assets/MotorcycleBody";
import { hasMotorcycleBody } from "../vehicles/motorcycles";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Box3,
  Matrix4,
  Color,
  type InstancedMesh,
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  Group,
  MeshStandardMaterial,
  Object3D,
  SpotLight,
  Vector3,
  PlaneGeometry,
} from "three";
import {
  VEHICLE_DEFINITIONS,
  visualDefinition,
  type VehicleDefinition,
} from "@/game/vehicles/definitions";
import { blueprintGeometries } from "../assets/blueprint-geometry";
import { carBlueprint, isSportBody, sculptedNose } from "../vehicles/blueprints";
import type { VehicleKind } from "@/game/assets/vehicles";
import { showroomCarGeometries } from "@/game/assets/showroom-car-geometry";
import { sceneLighting, rainLevel } from "@/game/time/lighting";
import { renderedVehicleMotion, renderedVehicles } from "@/game/vehicles/runtime";
import { wetness } from "../time/atmosphere";
import { LOW_QUALITY } from "../engine/quality";
import { useRenderBudget, selectBudgetLow } from "../engine/AdaptiveQuality";

// Locate the lenses on the actual body, including the single tail on a bike.
// Some models combine both lenses in one mesh, others split them into several parts.
function lensCenters(node: Group, front: MeshStandardMaterial, rear: MeshStandardMaterial) {
  const bounds = [new Box3(), new Box3()];
  node.parent!.updateWorldMatrix(true, true);
  const inverse = node.matrixWorld.clone().invert();
  const local = new Matrix4();
  node.parent!.traverse((o) => {
    if (!(o instanceof Mesh) || (o.material !== front && o.material !== rear)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const box = o.geometry.boundingBox
      .clone()
      .applyMatrix4(local.multiplyMatrices(inverse, o.matrixWorld));
    bounds[o.material === front ? 0 : 1]!.union(box);
  });
  return bounds.flatMap((box, i) => {
    if (box.isEmpty()) return [];
    const width = box.max.x - box.min.x;
    const center = box.getCenter(new Vector3());
    const xs = width > 0.65 ? [box.min.x + 0.11, box.max.x - 0.11] : [center.x];
    return xs.map((x) => ({
      tail: i === 1,
      position: new Vector3(x, center.y, i ? box.min.z - 0.018 : box.max.z + 0.018),
    }));
  });
}

const vehicles = new Map<
  Group,
  {
    x: number;
    back: number;
    height: number;
    rear: MeshStandardMaterial;
    lenses: ReturnType<typeof lensCenters>;
  }
>();
const maxGlints = 24;
const beamGeometry = new PlaneGeometry(1, 1);
let beamMaterial: MeshBasicMaterial | undefined;

// The two pools stay visible to every observer, even when another car owns the dynamic lights.
function roadBeams() {
  if (beamMaterial) return beamMaterial;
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
  beamMaterial = new MeshBasicMaterial({
    map: new CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    color: "#fff4d7",
  });
  return beamMaterial;
}

export function RoadBeams({
  kind,
  warmup = false,
  headlights = VEHICLE_DEFINITIONS[kind].headlights,
}: {
  kind: VehicleKind;
  warmup?: boolean;
  headlights?: VehicleDefinition["headlights"];
}) {
  const { x, z } = headlights;
  const mesh = useRef<Mesh<PlaneGeometry, MeshBasicMaterial>>(null);
  const position = useMemo(() => new Vector3(), []);
  useFrame(({ camera }) => {
    const beam = mesh.current;
    if (!beam || warmup) return;
    beam.visible =
      sceneLighting.street > 0.01 &&
      beam.getWorldPosition(position).distanceToSquared(camera.position) < 45 * 45;
    beam.material.opacity = 0.235 * sceneLighting.street ** 2 * (1 + 0.36 * rainLevel.value);
  });
  if (hasMotorcycleBody(kind) || !x) return null;
  return (
    <mesh
      ref={mesh}
      name="TwinRoadBeams"
      rotation-x={-Math.PI / 2}
      position={[0, 0.064, z + 6]}
      scale={[14 * x, 12, 1]}
      geometry={beamGeometry}
      material={roadBeams()}
      frustumCulled={!warmup}
      dispose={null}
    />
  );
}
/** Lens geometry follows the same +Z-forward contract as every existing traffic vehicle. */
export function VehicleLights({
  kind,
  enabled,
  color,
  stockColor,
  setup,
  glossy,
  rideId,
  distant = false,
  npcTraffic = false,
  patrol,
  carMotion,
  cabin = false,
  occupants = false,
  cargoOpen = false,
}: {
  enabled: boolean;
  cargoOpen?: boolean;
  occupants?: boolean;
  carMotion?: AnimateCar | undefined;
  cabin?: boolean;
  kind: VehicleKind;
  color: string;
  stockColor?: string | undefined;
  setup?: WheelSetup | undefined;
  glossy: boolean;
  rideId?: string | undefined;
  distant?: boolean;
  npcTraffic?: boolean;
  patrol?: PatrolSignal | undefined;
}) {
  const root = useRef<Group>(null);
  const brake = useRef({ speed: 0, glow: 0 });
  const velocity = kind === "cung-velocity";
  const imperial = kind === "cung-imperial";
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
  const bike = hasMotorcycleBody(kind);
  const d = patrol ? PATROL_WAGON : visualDefinition(kind, setup?.bodyKit);
  const { x, y, z, round } = d.headlights;
  useLayoutEffect(() => {
    // Keep the lenses and car mounted, but release both pooled spotlights
    // and clear brake afterglow as soon as the driver starts getting out.
    if (!enabled) {
      front.emissiveIntensity = rear.emissiveIntensity = 0;
      brake.current.speed = brake.current.glow = 0;
      return;
    }
    const node = root.current!;
    vehicles.set(node, {
      x: bike ? 0 : x,
      back: z + d.size[2] / 2,
      height: node.position.y,
      rear,
      lenses: lensCenters(node, front, rear),
    });
    return () => {
      vehicles.delete(node);
    };
  }, [enabled, bike, x, z, d.size, front, rear]);
  useFrame((_, dt) => {
    if (!enabled) return;
    front.emissiveIntensity = sceneLighting.street * 5;
    // Brake lights: player rides glow while slowing hard (works for remote drivers too).
    const b = brake.current;
    const speed = Math.abs((rideId && renderedVehicles.get(rideId)?.speed) || 0);
    const braking =
      (rideId ? renderedVehicleMotion.get(rideId)?.braking : undefined) ??
      (dt > 0 && b.speed - speed > 6 * dt);
    b.glow += ((braking ? 1 : 0) - b.glow) * (1 - Math.exp(-(braking ? 20 : 6) * dt));
    b.speed = speed;
    rear.emissiveIntensity = sceneLighting.street * 2.7 + b.glow * 3.8;
  });
  if (carMotion && isGlbCar(kind)) {
    return (
      <>
        <group
          ref={root}
          name="VehicleHeadlights"
          position={[0, kind === "sport" ? 0.765 : y, z]}
        />
        <GlbCar
          cabin={cabin}
          distant={distant}
          lite={rideId === undefined}
          npcTraffic={npcTraffic}
          patrol={patrol}
          cargoOpen={cargoOpen}
          model={kind}
          color={color}
          stockColor={stockColor}
          setup={setup}
          lamps={{ front, rear }}
          occupants={occupants}
          animate={carMotion}
          rideId={rideId}
        />
      </>
    );
  }
  if (kind === "bromo-jeep") {
    return (
      <group ref={root} name="VehicleHeadlights" position={[0, y, z]}>
        {[-1, 1].map((side) => (
          <group key={side}>
            <mesh position={[side * x, 0, 0.03]}>
              <circleGeometry args={[0.12, 24]} />
              <primitive attach="material" object={front} />
            </mesh>
            <mesh position={[side * 0.845, 1.144 - y, -2.13 - z]}>
              <boxGeometry args={[0.11, 0.17, 0.13]} />
              <primitive attach="material" object={rear} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  if (bike) {
    return (
      <>
        <group ref={root} name="VehicleHeadlights" position={[0, y, z]} />
        <MotorcycleBody
          setup={setup}
          animate={carMotion}
          model={kind}
          color={color}
          glossy={glossy}
          lights={{ front, rear }}
          rideId={rideId}
        />
      </>
    );
  }
  return (
    <group ref={root} name="VehicleHeadlights" position={[0, y, z]}>
      {showroomCar ? (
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
                  blueprint
                    ? [0, round ? 0 : 0.045, blueprint === "city-car" ? 0.111 : 0.08]
                    : [0, 0, 0]
                }
                rotation-x={blueprint === "pickup" ? Math.PI / 2 : 0}
                rotation-z={blueprint && !round ? Math.sign(offset) * 0.095 : 0}
              >
                {blueprint === "pickup" ? (
                  <cylinderGeometry args={[0.145, 0.145, 0.018, 24]} />
                ) : round ? (
                  <sphereGeometry args={[0.16, 12, 8]} />
                ) : blueprint ? (
                  <boxGeometry args={[blueprint === "city-car" ? 0.21 : 0.405, 0.037, 0.018]} />
                ) : (
                  <boxGeometry
                    args={[
                      kind === "truck" || kind === "mpv" ? 0.29 : 0.42,
                      kind === "mpv" ? 0.08 : kind === "car" ? 0.12 : 0.17,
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
              <mesh
                position={[
                  0,
                  blueprint ? 0.035 : -0.01,
                  -z - d.size[2] / 2 + (blueprint ? -0.057 : 0.04),
                ]}
              >
                <boxGeometry
                  args={
                    blueprint
                      ? [round || blueprint === "city-car" ? 0.18 : 0.4, 0.045, 0.016]
                      : [0.25, 0.14, 0.025]
                  }
                />
                <primitive attach="material" object={rear} />
              </mesh>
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
    </group>
  );
}

/** A fixed pool illuminates the road for the nearest vehicles; no per-car shadow maps. */
export function VehicleLightPool() {
  const glints = useRef<InstancedMesh>(null);
  const halos = useRef<InstancedMesh>(null);
  const plane = useMemo(() => new Object3D(), []);
  const tint = useMemo(() => new Color(), []);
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
    const bulbs = halos.current;
    if (bulbs) {
      let count = 0;
      for (const { node } of candidates) {
        if (count >= maxGlints - 3) break;
        const info = vehicles.get(node)!;
        for (const lens of info.lenses) {
          const strength = lens.tail ? info.rear.emissiveIntensity * 0.32 : sceneLighting.street;
          if (strength < 0.01) continue;
          point.copy(lens.position).applyMatrix4(node.matrixWorld);
          target.copy(camera.position).sub(point).normalize();
          const forward = node.matrixWorld.elements;
          const angle = (target.x * forward[8]! + target.z * forward[10]!) * (lens.tail ? -1 : 1);
          if (angle <= 0.08) continue;
          plane.matrix.makeTranslation(point.x, point.y, point.z);
          bulbs.setMatrixAt(count, plane.matrix);
          bulbs.setColorAt(
            count++,
            tint.set(lens.tail ? "#ff2311" : "#fff1ce").multiplyScalar(strength * angle),
          );
        }
      }
      bulbs.visible = count > 0;
      bulbs.count = count;
      if (count) {
        bulbs.instanceMatrix.needsUpdate = true;
        bulbs.instanceColor!.needsUpdate = true;
      }
    }
    // Wet trails share a single draw and the same visibility and distance tests as the lamps.
    const batch = glints.current;
    if (batch) {
      const strength = wetness.value * sceneLighting.street;
      const limit = LOW_QUALITY || selectBudgetLow(useRenderBudget.getState()) ? 2 : maxGlints / 4;
      let n = 0;
      if (strength > 0.015)
        for (let k = 0; k < limit && k < candidates.length; k++) {
          const { node } = candidates[k]!;
          const info = vehicles.get(node)!;
          for (let i = info.x ? -1 : 0; i <= 1; i += 2) {
            for (let end = -1; end <= 1; end += 2) {
              const tail = end < 0;
              plane.position.set(i * info.x, 0.068 - info.height, tail ? -info.back - 1.46 : 2.58);
              plane.rotation.x = -Math.PI / 2;
              plane.scale.set(tail ? 1.32 : 1.72, tail ? 3.42 : 5.4, 1);
              plane.updateMatrix();
              batch.setMatrixAt(n, plane.matrix.premultiply(node.matrixWorld));
              tint
                .set(tail ? "#ff3720" : "#ffefd0")
                .multiplyScalar(strength * (tail ? 0.18 * info.rear.emissiveIntensity : 0.38));
              batch.setColorAt(n++, tint);
            }
          }
        }
      // Prepare the instanced shader once, before the first car on a wet road.
      if (!n && !batch.instanceColor) {
        plane.scale.setScalar(0);
        plane.updateMatrix();
        batch.setMatrixAt(0, plane.matrix);
        batch.setColorAt(n++, tint.setScalar(0));
      }
      batch.visible = n > 0;
      batch.count = n;
      if (n) {
        batch.instanceMatrix.needsUpdate = true;
        batch.instanceColor!.needsUpdate = true;
      }
    }
    const sources = candidates.flatMap(({ node }) => {
      const { x } = vehicles.get(node)!;
      return (x ? [-x, x] : [0]).map((offset) => ({ node, offset }));
    });
    lights.forEach((light, i) => {
      const source = sources[i];
      light.intensity = source
        ? (source.offset ? 13 : 36) * sceneLighting.street * (1 + 0.25 * wetness.value)
        : 0;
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
      <instancedMesh
        ref={halos}
        name="VehicleLensGlow"
        args={[undefined, undefined, maxGlints]}
        frustumCulled={false}
        visible={false}
      >
        <planeGeometry />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          vertexShader={`varying vec2 at; varying vec3 tint;
          void main(){
            at=2.*uv-1.;
            tint=instanceColor;
            vec4 focus=modelViewMatrix*instanceMatrix[3];
            focus.xy+=position.xy*(1.12+min(.4,-focus.z*.018));
            focus.z+=.055;
            gl_Position=projectionMatrix*focus;
          }`}
          fragmentShader={`varying vec2 at; varying vec3 tint;
          void main(){
            float r=dot(at,at);
            gl_FragColor=vec4(tint*(.28*exp(-5.*r)+.9*exp(-76.*r)),1.);
          }`}
        />
      </instancedMesh>
      <instancedMesh
        ref={glints}
        name="WetVehicleLights"
        args={[undefined, undefined, maxGlints]}
        frustumCulled={false}
        visible={false}
      >
        <planeGeometry />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          vertexShader={`varying vec2 at;varying vec3 tint;
            void main(){
              at=uv*2.-1.;tint=instanceColor;
              gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
            }`}
          fragmentShader={`varying vec2 at;varying vec3 tint;
            void main(){
              float grain=fract(52.982*fract(floor(at.y*35.)*.0671+floor(at.x*8.)*.00584));
              float a=max(0.,1.-dot(at,at));
              gl_FragColor=vec4(tint*a*a*(.42+.78*grain),1.);
            }`}
        />
      </instancedMesh>
      {lights.map((light, i) => (
        <group key={i}>
          <primitive object={light} />
          <primitive object={light.target} />
        </group>
      ))}
    </>
  );
}
