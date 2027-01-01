/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useSceneryModel } from "../engine/model-memory";
import { createPortal, useFrame } from "@react-three/fiber";
import {
  BackSide,
  Color,
  Float32BufferAttribute,
  Group,
  MathUtils,
  type Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
} from "three";
import { Speedboat } from "../seribu/Speedboat";
import { useProfile } from "@/identity/profile-store";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { CrowdAvatar } from "../npc/CrowdAvatar";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { CROSSING_MS, useMountain, type MountainFlight } from "./store";
import { LOW_QUALITY } from "../engine/quality";
import { BowSpray } from "../swimming/BoatWater";
import { floatHull, waterGrid, waveSeconds } from "../swimming/wave-contact";
import { tideTime } from "../swimming/shoreline";
import { mobilityNow } from "../mobility/store";
import { reducedMotion } from "../vehicles/visual";
import { crossingSky, crossingVertex, crossingWater, seaVertex } from "./crossing-water";

const { smoothstep } = MathUtils;

function Coast({ trip }: { trip: MountainFlight }) {
  const hills = useMemo(() => {
    const hill = new PlaneGeometry(2, 2, 36, 36).rotateX(-Math.PI / 2);
    const positions = hill.getAttribute("position");
    const colors: number[] = [];
    const forest = new Color(trip.landing ? "#926742" : "#113f44");
    const meadow = new Color(trip.landing ? "#daa368" : "#65964d");
    const sand = new Color("#ffe2a2");
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i),
        z = positions.getZ(i);
      const r = Math.hypot(x, z);
      const ridge =
        0.65 +
        0.22 * Math.sin(7 * x + 3 * z) +
        0.11 * Math.cos(11 * z) +
        0.055 * Math.sin(32 * x - 17 * z);
      const y = (1 - r) * ridge - 0.045;
      positions.setY(i, y);
      const color =
        y < 0.035
          ? sand
          : forest
              .clone()
              .lerp(meadow, ridge * 0.47 + y * 0.4 + 0.085 * Math.sin(x * 476 + z * 78));
      colors.push(color.r, color.g, color.b);
    }
    hill.setAttribute("color", new Float32BufferAttribute(colors, 3));
    hill.computeVertexNormals();
    return hill;
  }, [trip.landing]);
  useEffect(() => () => hills.dispose(), [hills]);
  const islands = [
    [-157, -163, 126, 61, 75],
    [35, -230, 160, 50, 85],
    [-113, -14, 62, 22, 49],
    [-222, 174, 124, 78, 79],
    [112, 112, 59, 33, 58],
    [128, 286, 92, 60, 127],
    [-89, 374, 143, trip.to === "mandalika" ? 50 : 136, 103],
    [50, 393, 140, trip.to === "city" ? 38 : 82, 100],
  ] as const;
  return (
    <>
      {islands.map(([x, z, w, h, d], i) => (
        <mesh
          key={i}
          geometry={hills}
          position={[x, 0, z]}
          scale={[w, trip.to === "seribu" ? h * 0.17 : h, d]}
          rotation-y={i * 2.3}
        >
          <meshStandardMaterial vertexColors flatShading />
        </mesh>
      ))}
      {trip.to === "city" &&
        Array.from({ length: 22 }, (_, i) => {
          const height = 16 + 42 * Math.sin(7 * i) ** 2;
          return (
            <mesh key={i} position={[-55 + i * 8, height / 2 - 1, 300 + Math.cos(i) * 13]}>
              <boxGeometry args={[7, height, 10]} />
              <meshStandardMaterial color={i % 2 ? "#49607a" : "#acc3c6"} />
            </mesh>
          );
        })}
    </>
  );
}

function DeparturePad({ startedAt }: { startedAt: number }) {
  const shadow = useRef<MeshBasicMaterial>(null);
  useFrame(() => {
    if (shadow.current)
      shadow.current.opacity =
        0.42 * (1 - smoothstep((Date.now() - startedAt) / CROSSING_MS, 0, 0.18));
  });
  return (
    <group>
      <mesh position-y={2.05} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[3.2, 32]} />
        <meshBasicMaterial ref={shadow} color="#112433" transparent opacity={0.38} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[9, 8.5, 4, 48]} />
        <meshStandardMaterial color="#405460" />
      </mesh>
      <mesh position-y={2.016} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[6.8, 7.15, 64]} />
        <meshBasicMaterial color="#ffbb43" />
      </mesh>
      {[-1.6, 0, 1.6].map((x) => (
        <mesh key={x} position={[x, 2.02, 0]}>
          <boxGeometry args={x ? [0.7, 0.02, 5.6] : [3.2, 0.02, 0.7]} />
          <meshBasicMaterial color="#fff7db" />
        </mesh>
      ))}
    </group>
  );
}

function SpeedboatCrew() {
  const profile = useProfile((s) => s.profile);
  const draft = useProfile((s) => s.appearanceDraft);
  return (
    <>
      <group position={[-0.46, 0.83, -0.35]}>
        <CrowdAvatar avatarId="npc-satpam" animation="RideDrive" speed={0} />
      </group>
      <group position={[0.46, 0.78, -0.35]}>
        <BaseAvatarV2
          playerAvatar
          avatar={draft ?? profile?.avatar}
          character={profile?.equippedCharacter}
          animation="Sit"
          speed={0}
        />
      </group>
    </>
  );
}

/** Render only the crossing in the existing canvas. The walking camera and physics stay at the pier. */
function Shot({ trip, model }: { trip: MountainFlight; model?: Group }) {
  const sailing = trip.mode !== "helicopter";
  const fast = trip.mode === "speedboat";
  const { scene, camera, body, rotor, tail, uniforms } = useMemo(() => {
    const body = model?.clone();
    return {
      scene: new Scene(),
      camera: new PerspectiveCamera(40, 1, 0.2, 1800),
      body,
      rotor: body?.getObjectByName("MainRotor"),
      tail: body?.getObjectByName("Fenestron"),
      uniforms: {
        craft: { value: new Vector3() },
        seconds: { value: 0 },
        tideTime,
        sailing: { value: sailing },
        wakeScale: { value: fast ? 0.6 : 1 },
      },
    };
  }, [model, sailing, fast]);
  const sea = useMemo(() => waterGrid(1100, LOW_QUALITY), []);
  useEffect(() => () => sea.dispose(), [sea]);
  const craft = useRef<Group>(null);
  const water = useRef<Mesh>(null);
  useFrame(({ gl, size, scene: world }) => {
    const vehicle = craft.current;
    if (!vehicle) return;
    const u = MathUtils.clamp((Date.now() - trip.startedAt) / CROSSING_MS, 0, 1);
    const t = (uniforms.seconds.value = (u * CROSSING_MS) / 1000);
    const sweep = smoothstep(u, 0, 1);
    const lift = smoothstep(u, 0, 0.36);
    const turn = smoothstep(u, 0.43, 0.96);
    tideTime.value = reducedMotion() ? 0 : waveSeconds(mobilityNow());
    if (sailing) {
      const z = (fast ? 1.46 : 1) * (60 * u + 39 * u * u);
      vehicle.position.z = z;
      floatHull(vehicle, 0, z, 0, tideTime.value, fast ? 8.18 : 16.4, 3.6);
      vehicle.rotation.x -= fast ? 0.072 : 0.026;
    } else {
      vehicle.position.set(17 * turn, 2.03 + lift * 9 + u * u * 26, 172 * u * u);
      vehicle.rotation.set(
        0.13 * lift - 0.08 * turn,
        0.19 * turn,
        -0.15 * Math.sin(turn * Math.PI),
      );
      if (rotor) rotor.rotation.y = t * 38;
      if (tail) tail.rotation.x = t * 44;
    }
    const { x, y, z } = vehicle.position;
    uniforms.craft.value.copy(vehicle.position);
    const angle = (sailing ? 0.63 : 0.42) + 2.16 * sweep;
    const radius = fast
      ? 9 + 3 * sweep + 5 * turn
      : sailing
        ? 17 + 4 * sweep + 8 * turn
        : 10.5 + 6 * sweep;
    const rise = fast ? 2.45 + 4.2 * turn : sailing ? 3.65 + 5.4 * turn : 1.95 + 5.7 * turn;
    camera.aspect = size.width / size.height;
    camera.fov = 40 * Math.max(1, 1.65 / camera.aspect);
    camera.updateProjectionMatrix();
    camera.position.set(x + Math.sin(angle) * radius, y + rise, z + Math.cos(angle) * radius);
    camera.lookAt(x, y + (fast ? 1.1 : sailing ? 1.85 : 1.48), z + (sailing ? 0.3 : -0.7));
    water.current!.position.z = z;
    scene.environment = world.environment;
    gl.render(scene, camera);
  }, 1);
  return createPortal(
    <>
      <fogExp2 attach="fog" args={["#ffdab7", 0.003]} />
      <hemisphereLight args={["#fff6df", "#91bcd0", 1.8]} />
      <directionalLight position={[-90, 44, 25]} intensity={3.1} color="#ffe0b4" />
      <directionalLight position={[45, 18, -20]} intensity={1.4} color="#fff4df" />
      <mesh>
        <sphereGeometry args={[1250, 36, 18]} />
        <shaderMaterial
          side={BackSide}
          uniforms={uniforms}
          vertexShader={crossingVertex}
          fragmentShader={crossingSky}
        />
      </mesh>
      <mesh ref={water} rotation-x={-Math.PI / 2} geometry={sea}>
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={seaVertex}
          fragmentShader={crossingWater}
        />
      </mesh>
      <Coast trip={trip} />
      {!sailing && <DeparturePad startedAt={trip.startedAt} />}
      <group ref={craft}>
        {sailing && <BowSpray length={fast ? 8.18 : 16.4} width={3.6} />}
        {body ? (
          <primitive
            object={body}
            scale={sailing ? 0.46 : 1}
            position={sailing ? [0, 5.25, 0.57] : [0, 0, 0]}
            dispose={null}
          />
        ) : (
          fast && (
            <>
              <Speedboat accent={trip.berth.accent} />
              <OptionalAsset>
                <SpeedboatCrew />
              </OptionalAsset>
            </>
          )
        )}
      </group>
    </>,
    scene,
    { camera },
  );
}

function ModelShot({ trip }: { trip: MountainFlight }) {
  const { scene } = useSceneryModel(
    trip.mode === "yacht" ? "/assets/world/yacht.glb" : "/assets/world/ec135.glb",
    trip.mode === "yacht",
  );
  return <Shot trip={trip} model={scene} />;
}

export function TravelFilm() {
  const trip = useMountain((s) => s.flight);
  return trip && !trip.pilot && !trip.arriving ? (
    <OptionalAsset>
      {trip.mode === "speedboat" ? <Shot trip={trip} /> : <ModelShot trip={trip} />}
    </OptionalAsset>
  ) : null;
}
