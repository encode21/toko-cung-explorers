/** @jsxImportSource @/game/jsx */
import { useRef, useState, type RefObject } from "react";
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
  type Object3D,
  MathUtils,
} from "three";
import { useHud } from "@/state/hud-store";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { useGame } from "@/state/game-store";
import { SoftShadow } from "../avatar/SoftShadow";
import { CrowdAvatar } from "../npc/CrowdAvatar";
import { turnToward } from "../npc/behavior";
import { BOWLING, LANES } from "./layout";
import { BOWLERS, approachLane, bowlerTurn, bowlingPose, turnSeconds } from "./bowler";
import { CAMERA_TRAVEL, PINS, bowlingShot, scoreRoll, useBowling } from "./bowling";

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

const playerBall = "#ff5238";
function Ball({ color }: { color: string }) {
  return (
    <mesh>
      <sphereGeometry args={[0.21, 24, 16]} />
      <meshStandardMaterial color={color} roughness={0.22} />
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[i * 0.046, 0.186, i === 0 ? 0.08 : -0.064]}>
          <sphereGeometry args={[0.021, 8, 6]} />
          <meshBasicMaterial color="#4c202a" />
        </mesh>
      ))}
    </mesh>
  );
}

function LanePieces({
  rolling,
  offset,
  pins,
  fallen = [],
  mask = groups,
  color = playerBall,
}: {
  rolling: boolean;
  offset: number;
  pins?: RefObject<(RapierRigidBody | null)[]>;
  fallen?: number[];
  mask?: number;
  color?: string;
}) {
  return (
    <>
      {PINS.map(({ x, z }, i) =>
        fallen.includes(i) ? null : rolling ? (
          <RigidBody
            key={i}
            ref={(body) => {
              if (pins) pins.current[i] = body;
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
              collisionGroups={mask}
            />
            <CylinderCollider
              args={[0.19, 0.061]}
              position={[0, 0.4, 0]}
              mass={0.42}
              collisionGroups={mask}
            />
            <mesh geometry={pin} material={enamel} />
          </RigidBody>
        ) : (
          <mesh key={i} position={[x, 0.23, z]} geometry={pin} material={enamel} />
        ),
      )}
      {rolling ? (
        <RigidBody
          position={[offset, 0.44, 3.2]}
          linearVelocity={[0, 0, 8.4]}
          angularVelocity={[39, 0, 0]}
          colliders={false}
          gravityScale={0.5}
          ccd
        >
          <BallCollider args={[0.21]} mass={6.5} collisionGroups={mask} restitution={0.32} />
          <Ball color={color} />
        </RigidBody>
      ) : null}
    </>
  );
}

function LaneGame() {
  const { phase, fallen } = useBowling();
  const guide = useRef<Group>(null);
  const pins = useRef<(RapierRigidBody | null)[]>([]);
  const time = useRef(0);
  const offset = useRef(0);
  useFrame(({ clock }, dt) => {
    if (guide.current) {
      offset.current = Math.sin(clock.elapsedTime * 2.25) * 1.3;
      guide.current.position.x = offset.current;
    }
    const target = phase === "rolling" ? Math.min(CAMERA_TRAVEL, time.current * 8.4) : 0;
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
      <LanePieces rolling={rolling} offset={offset.current} pins={pins} fallen={fallen} />
      {phase === "aim" ? (
        <group ref={guide}>
          <OutdoorBatch items={dots} material={line} shadows={false} />
          <group position={[0, 0.44, 3.2]}>
            <Ball color={playerBall} />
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

function GuestLane({
  index,
  reserved,
  active,
}: {
  index: number;
  reserved: boolean;
  active: boolean;
}) {
  const { avatar, color } = BOWLERS[index]!;
  const body = useRef<Group>(null);
  const held = useRef<Group>(null);
  const speed = useRef(0);
  const time = useRef(1.2 - index * (turnSeconds / LANES.length));
  const round = useRef(0);
  const swing = useRef<number | null>(null);
  const [shot, setShot] = useState<number | null>(null);
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.1);
    // Let a ball already in motion finish while its bowler makes way for the player.
    if (reserved && (shot === null || active)) time.current = -0.6;
    else time.current += step;
    if (time.current >= turnSeconds) {
      time.current -= turnSeconds;
      round.current++;
    }
    const pose = bowlerTurn(time.current, index, round.current);
    const actor = body.current!;
    const side = index === 0 ? -1 : 1;
    const dx = (reserved ? side * 2.4 : pose.x) - actor.position.x;
    const dz = (reserved ? 4.8 : pose.z) - actor.position.z;
    const distance = Math.hypot(dx, dz);
    const move = Math.min(distance, (reserved ? 4 : 2.8) * step);
    if (distance > 0) {
      actor.position.x += (dx * move) / distance;
      actor.position.z += (dz * move) / distance;
    }
    actor.position.y = 0.05 + 0.19 * (1 - MathUtils.smoothstep(actor.position.z, 4.15, 4.55));
    const yaw = reserved ? Math.PI + side * 0.55 : pose.yaw;
    actor.rotation.y = turnToward(actor.rotation.y, distance > 0.18 ? Math.atan2(dx, dz) : yaw, dt);
    speed.current = step > 0 ? move / step : 0;
    swing.current = reserved ? null : pose.swing;
    held.current!.visible = !reserved && pose.holding;
    if (pose.shot !== shot) setShot(pose.shot);
  });
  function pose(scene: Object3D) {
    if (swing.current === null) return;
    bowlingPose(scene, swing.current);
    const ball = held.current!;
    if (!ball.visible) return;
    scene.getObjectByName("RightWrist")!.getWorldPosition(ball.position);
    body.current!.worldToLocal(ball.position);
    ball.position.x += 0.06;
    ball.position.y -= 0.18;
    ball.position.z += 0.09;
  }
  return (
    <>
      <group name={"Bowler:" + avatar} ref={body} position={[0, 0.05, 5.9]} rotation-y={Math.PI}>
        <CrowdAvatar ambient avatarId={avatar} speed={speed} sportPose={pose} />
        <group ref={held} visible={false}>
          <Ball color={color} />
        </group>
        <SoftShadow />
      </group>
      {active ? (
        <LaneGame />
      ) : shot !== null ? (
        <LanePieces
          rolling
          offset={shot}
          color={color}
          mask={interactionGroups(4 + index, [4 + index])}
        />
      ) : (
        <OutdoorBatch items={idlePins} geometry={pin} material={enamel} shadows={false} />
      )}
    </>
  );
}

export function BowlingLanes() {
  const active = useHud((s) => s.sheet === "bowling");
  const lane = useBowling((s) => s.lane);
  const nearby = useGame(
    ({ playerPos: [x, , z] }) =>
      Math.abs(x - BOWLING.block.x) < 18 && Math.abs(z - BOWLING.block.z) < 20,
  );
  const free = useGame(({ playerPos: [x, , z] }) => approachLane(x, z));
  return LANES.map(({ x }, i) => (
    <group key={x} position-x={x}>
      {nearby ? (
        <GuestLane
          index={i}
          reserved={i === (active ? lane : free)}
          active={active && lane === i}
        />
      ) : (
        <OutdoorBatch items={idlePins} geometry={pin} material={enamel} shadows={false} />
      )}
    </group>
  ));
}
