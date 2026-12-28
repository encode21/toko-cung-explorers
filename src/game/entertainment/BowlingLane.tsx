/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BallCollider,
  CylinderCollider,
  interactionGroups,
  RigidBody,
  useAfterPhysicsStep,
  type RapierRigidBody,
} from "@react-three/rapier";
import {
  Color,
  Float32BufferAttribute,
  LatheGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector2,
  type Group,
} from "three";
import { useHud } from "@/state/hud-store";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { LANES } from "./layout";
import { PINS, bowlingShot, scoreRoll, useBowling } from "./bowling";

const pin = new LatheGeometry(
  [
    [0, 0],
    [0.083, 0],
    [0.122, 0.12],
    [0.117, 0.2],
    [0.054, 0.37],
    [0.052, 0.405],
    [0.05, 0.42],
    [0.05, 0.45],
    [0.058, 0.47],
    [0.077, 0.51],
    [0.08, 0.56],
    [0.064, 0.6],
    [0.035, 0.625],
    [0, 0.635],
  ].map(([x, y]) => new Vector2(x, y)),
  16,
);
const colors: number[] = [];
const vertices = pin.getAttribute("position");
for (let i = 0; i < vertices.count; i++) {
  const y = vertices.getY(i);
  colors.push(...new Color(y > 0.4 && y < 0.46 ? "#ee2938" : "#fffaf1").toArray());
}
pin.setAttribute("color", new Float32BufferAttribute(colors, 3));
const enamel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.28 });
const groups = interactionGroups(3, [3]);
const dots = Array.from({ length: 14 }, (_, i) => ({
  p: [0, 0.24, 2.5 - i * 0.76] as [number, number, number],
  s: [0.09, 0.015, 0.31] as [number, number, number],
  color: "#fff577",
}));
const line = new MeshBasicMaterial({ toneMapped: false });

function Ball() {
  return (
    <mesh>
      <sphereGeometry args={[0.21, 24, 16]} />
      <meshStandardMaterial color="#ff5238" roughness={0.22} />
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[i * 0.046, 0.186, i === 0 ? 0.08 : -0.064]}>
          <sphereGeometry args={[0.021, 8, 6]} />
          <meshBasicMaterial color="#4c202a" />
        </mesh>
      ))}
    </mesh>
  );
}

function LaneGame() {
  const { phase, fallen, attempt } = useBowling();
  const guide = useRef<Group>(null);
  const pins = useRef<(RapierRigidBody | null)[]>([]);
  const time = useRef(0);
  const offset = useRef(0);
  useFrame(({ clock }, dt) => {
    if (guide.current) {
      offset.current = Math.sin(clock.elapsedTime * 2.25) * 1.3;
      guide.current.position.x = offset.current;
    }
    const target = phase === "rolling" ? Math.min(12.2, time.current * 8.4) : 0;
    bowlingShot.travel += (target - bowlingShot.travel) * (1 - Math.exp(-9 * dt));
  });
  useAfterPhysicsStep((world) => {
    if (phase !== "rolling" || useBowling.getState().phase !== "rolling") return;
    time.current += world.timestep;
    if (time.current < 3.4) return;
    time.current = 0;
    const down = PINS.flatMap((_, i) => {
      const body = pins.current[i];
      if (fallen.includes(i) || !body?.isValid()) return [i];
      const q = body.rotation();
      return 1 - 2 * (q.x * q.x + q.z * q.z) < 0.75 || body.translation().y < 0.16 ? [i] : [];
    });
    scoreRoll(down);
  });
  const rolling = phase === "rolling";
  return (
    <>
      {PINS.map(({ x, z }, i) =>
        fallen.includes(i) ? null : rolling ? (
          <RigidBody
            key={i}
            ref={(body) => {
              pins.current[i] = body;
            }}
            position={[x, 0.23, z]}
            colliders={false}
            gravityScale={0.5}
            angularDamping={0.8}
          >
            <CylinderCollider
              args={[0.105, 0.111]}
              position={[0, 0.105, 0]}
              mass={1.15}
              collisionGroups={groups}
            />
            <CylinderCollider
              args={[0.19, 0.061]}
              position={[0, 0.4, 0]}
              mass={0.42}
              collisionGroups={groups}
            />
            <mesh geometry={pin} material={enamel} />
          </RigidBody>
        ) : (
          <mesh key={i} position={[x, 0.23, z]} geometry={pin} material={enamel} />
        ),
      )}
      {rolling ? (
        <RigidBody
          key={attempt}
          position={[offset.current, 0.44, 3.2]}
          linearVelocity={[0, 0, 8.4]}
          angularVelocity={[39, 0, 0]}
          colliders={false}
          gravityScale={0.5}
          ccd
        >
          <BallCollider args={[0.21]} mass={6.5} collisionGroups={groups} restitution={0.32} />
          <Ball />
        </RigidBody>
      ) : phase === "aim" ? (
        <group ref={guide}>
          <OutdoorBatch items={dots} material={line} shadows={false} />
          <group position={[0, 0.44, 3.2]}>
            <Ball />
          </group>
        </group>
      ) : null}
    </>
  );
}

const idlePins = PINS.map(({ x, z }) => ({
  p: [x, 0.23, z] as [number, number, number],
  s: [1, 1, 1] as [number, number, number],
  color: "#ffffff",
}));
export function BowlingLanes() {
  const active = useHud((s) => s.sheet === "bowling");
  const lane = useBowling((s) => s.lane);
  return LANES.map(({ x }, i) => (
    <group key={x} position-x={x}>
      {active && lane === i ? (
        <LaneGame />
      ) : (
        <OutdoorBatch items={idlePins} geometry={pin} material={enamel} shadows={false} />
      )}
    </group>
  ));
}
