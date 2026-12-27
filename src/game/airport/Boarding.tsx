/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useRef, useState, type RefObject } from "react";
import type { Group } from "three";
import { turnToward } from "../npc/behavior";
import type { AvatarAnimation } from "../avatar/avatar-source";
import { useGame } from "@/state/game-store";
import { CUNG_AIR_CREW } from "@/identity/air-crew";
import { WAVE_SECONDS } from "../avatar/social-clips";
import { ExplorerAvatar } from "../avatar/ExplorerAvatar";
import { selectBudgetLow, useRenderBudget } from "../engine/AdaptiveQuality";
import { CrowdAvatar } from "../npc/CrowdAvatar";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { Plang } from "../world/Plang";
import { Model } from "../world/Model";
import { useCharter } from "./charter";
import { CGK, CHECK_IN } from "./model";
import { TerminalSigns } from "./TerminalSigns";
import { passengerPose } from "./passenger";

// One local batch for signs, queue dividers and lane markings. Leave the central aisle clear.
const hall: OutdoorPart[] = [];
for (const side of [-1, 1]) {
  const screen = side * 4.24;
  const accent = side < 0 ? "#218589" : "#3063a1";
  hall.push(
    { p: [3163.93, 1.32, screen], s: [0.025, 0.36, 0.68], color: accent },
    { p: [3163.91, 1.42, screen], s: [0.015, 0.045, 0.59], color: "#ffdb81" },
    { p: [3163.91, 1.32, screen - 0.08], s: [0.015, 0.035, 0.43], color: "#e1fff9" },
    { p: [3163.91, 1.24, screen - 0.15], s: [0.015, 0.035, 0.29], color: "#e1fff9" },
    { p: [3163.4, 0.42, side * 3.35], s: [0.04, 0.06, 3.86], color: accent },
    { p: [3161, 0.84, side * 1.67], s: [3.6, 0.085, 0.04], color: "#c64038" },
    { p: [3161.1, 0.03, side * 3.3], s: [0.1, 0.012, 2.6], color: "#f3bc51" },
  );
  // Timber entrance divider, a lane-coloured carpet and a matching strip under the board.
  hall.push(
    { p: [3156.36, 1.19, side * 4.85], s: [0.16, 2.38, 1.56], color: "#784733" },
    { p: [3156.36, 2.4, side * 4.85], s: [0.21, 0.06, 1.6], color: "#e7b962" },
    { p: [3162.39, 0.018, side * 3.24], s: [1.72, 0.008, 2.49], color: accent },
    { p: [3163.85, 2.45, side * 3.35], s: [0.08, 0.08, 4.1], color: accent },
  );
  // Inlaid panels between the existing terminal pillars. No separate materials or lights.
  for (const x of [3158, 3162, 3166]) {
    hall.push(
      { p: [x, 2.86, side * 5.68], s: [3.41, 2.9, 0.1], color: "#794536" },
      { p: [x, 2.86, side * 5.61], s: [3.24, 2.72, 0.05], color: "#183d4a" },
      { p: [x, 4.42, side * 5.53], s: [3.48, 0.08, 0.29], color: "#f6ca86" },
    );
    if (x === 3162) continue;
    for (const k of [-1, 0, 1]) {
      const size = k ? 0.56 : 1.04;
      hall.push(
        {
          p: [x + k * 1.13, 2.86, side * 5.55],
          s: [size, size, 0.06],
          rz: Math.PI / 4,
          color: "#f4bd71",
        },
        {
          p: [x + k * 1.13, 2.86, side * 5.51],
          s: [size * 0.74, size * 0.74, 0.06],
          rz: Math.PI / 4,
          color: k ? "#ac5235" : accent,
        },
      );
    }
  }
  // A pass printer at counter 01 and a document scanner at counter 02.
  if (side < 0) {
    hall.push(
      { p: [3163.91, 1.24, -2.22], s: [0.36, 0.21, 0.43], color: "#294152" },
      { p: [3163.72, 1.25, -2.22], s: [0.025, 0.06, 0.34], color: "#101c25" },
      { p: [3163.58, 1.19, -2.22], s: [0.33, 0.02, 0.29], color: "#fef2d6", rz: 0.32 },
      { p: [3163.58, 1.15, -2.22], s: [0.45, 0.04, 0.38], color: accent },
    );
  } else {
    hall.push(
      { p: [3163.72, 1.17, 2.24], s: [0.54, 0.08, 0.43], color: "#162e3f" },
      { p: [3163.9, 1.34, 2.24], s: [0.1, 0.3, 0.28], color: "#294152" },
      { p: [3163.78, 1.48, 2.24], s: [0.36, 0.1, 0.43], color: accent },
      { p: [3163.59, 1.45, 2.24], s: [0.025, 0.035, 0.32], color: "#8bfcee" },
      { p: [3163.62, 1.22, 2.24], s: [0.24, 0.02, 0.32], color: "#80cccc" },
    );
  }
  // A differently coloured slatted panel wraps each outer corner.
  for (let i = 0; i < 7; i++) {
    hall.push({
      p: [3163.39, 0.6, side * (4.28 + i * 0.14)],
      s: [0.08, 0.84, 0.1],
      color: i === 0 ? "#ffbd5e" : accent,
    });
  }
  for (const x of [3159.2, 3161, 3162.8]) {
    const z = side * 1.67;
    hall.push(
      { p: [x, 0.45, z], s: [0.065, 0.9, 0.065], color: "#36434a" },
      { p: [x, 0.91, z], s: [0.092, 0.06, 0.092], color: "#e6ba67" },
      { p: [x, 0.055, z], s: [0.31, 0.08, 0.31], color: "#425663" },
    );
  }
}
function suitcase(color: string): OutdoorPart[] {
  const parts: OutdoorPart[] = [
    { p: [0, 0.39, 0], s: [0.47, 0.63, 0.31], color },
    { p: [0, 0.39, 0], s: [0.075, 0.64, 0.32], color: "#ffcf7a" },
    { p: [0, 0.93, 0], s: [0.26, 0.055, 0.055], color: "#42312f" },
  ];
  for (const side of [-1, 1]) {
    parts.push(
      { p: [side * 0.1, 0.81, 0], s: [0.027, 0.24, 0.027], color: "#776d61" },
      { p: [side * 0.17, 0.05, 0], s: [0.08, 0.1, 0.21], color: "#393137" },
    );
  }
  return parts;
}
const passengers = [
  { id: "npc-pedestrian-2", bag: suitcase("#da8444") },
  { id: "npc-hijab-b", bag: suitcase("#a3454d") },
  { id: "npc-shopper-1", bag: suitcase("#39787a") },
  { id: "npc-hijab-a", bag: suitcase("#388594") },
  { id: "npc-pedestrian-1", bag: suitcase("#55689e") },
  { id: "npc-shopper-3", bag: suitcase("#a25c39") },
];

function Passenger({ side, staff }: { side: -1 | 1; staff: RefObject<AvatarAnimation> }) {
  const root = useRef<Group>(null);
  const action = useRef<AvatarAnimation>("Idle");
  const time = useRef(side < 0 ? 7 : 1);
  const [visit, setVisit] = useState(0);
  const guest = passengers[(side < 0 ? 0 : 3) + (visit % 3)]!;
  useFrame((_, dt) => {
    const g = root.current;
    if (!g) return;
    time.current += Math.min(dt, 0.15);
    const pose = passengerPose(side, visit, time.current);
    g.position.set(pose.x, 0.02, pose.z);
    g.rotation.y = turnToward(g.rotation.y, pose.yaw, dt);
    action.current = pose.action;
    staff.current = pose.staff;
    // Change guests only behind the entrance divider, still one rig per lane.
    if (time.current >= pose.duration) {
      time.current -= pose.duration;
      setVisit(visit + 1);
    }
  });
  return (
    <group ref={root} rotation-y={Math.PI / 2}>
      <CrowdAvatar ambient avatarId={guest.id} animation={action} />
      <group position={[side * 0.51, 0, -0.12]}>
        <OutdoorBatch items={guest.bag} shadows={false} />
      </group>
    </group>
  );
}

export function Boarding({ film }: { film: boolean }) {
  const low = useRenderBudget(selectBudgetLow);
  const left = useRef<AvatarAnimation>("Idle");
  const right = useRef<AvatarAnimation>("Idle");
  const nearHall = useGame(
    ({ playerPos: [x, , z] }) => Math.hypot(x - CHECK_IN[0], z - CHECK_IN[2]) < 28,
  );
  const paid = useCharter((s) => s.charter?.paid && !s.charter.flown);
  // A passenger who lost their seat can still walk back to the counter.
  const inside = useGame(
    ({ playerPos: [x, , z] }) => x > 3171 && x < 3236 && Math.abs(z - CGK.z) < 3,
  );
  return (
    <group position={[0, 0, CGK.z]}>
      {nearHall && (
        <>
          <TerminalSigns />
          <OutdoorBatch items={hall} shadows={false} />
          <Passenger side={-1} staff={left} />
          <Passenger side={1} staff={right} />
        </>
      )}
      {[-1, 1].map((side) => (
        <group key={side} position={[3165.35, 0, side * 3.35]} rotation-y={-Math.PI / 2}>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[1.95, 0.19, 0.73]} position={[0, 0.19, 0]} />
            <mesh position={[0, 0.19, 0]} receiveShadow>
              <boxGeometry args={[3.9, 0.38, 1.46]} />
              <meshStandardMaterial color="#224b57" />
            </mesh>
          </RigidBody>
          {nearHall && (
            <group position={[0, 0.38, 0]}>
              {low ? (
                <CrowdAvatar
                  avatarId={side < 0 ? "npc-air-left" : "npc-air-right"}
                  animation={side < 0 ? left : right}
                />
              ) : (
                <ExplorerAvatar
                  avatar={side < 0 ? CUNG_AIR_CREW.counterLeft : CUNG_AIR_CREW.counterRight}
                  animation={side < 0 ? left : right}
                />
              )}
            </group>
          )}
        </group>
      ))}
      <pointLight color="#ffe6c2" position={[3162, 4, 0]} intensity={24} distance={12} />
      {!paid && !inside && !film && (
        <RigidBody type="fixed" colliders={false} position={[3171, 0, 0]}>
          <Plang
            position={[-0.08, 1.55, 0]}
            rotationY={-Math.PI / 2}
            text="Check-in di konter dahulu"
            size={0.225}
            board="#12364b"
            neon
          />
          <CuboidCollider args={[0.1, 3.5, 3]} position={[0, 3.5, 0]} />
          <mesh position={[0, 1.55, 0]}>
            <boxGeometry args={[0.1, 3.1, 6]} />
            <meshStandardMaterial transparent opacity={0.38} color="#5696a6" />
          </mesh>
          <mesh position={[0, 1.15, 0]}>
            <boxGeometry args={[0.14, 0.18, 6]} />
            <meshBasicMaterial color="#e55b43" />
          </mesh>
        </RigidBody>
      )}
      <RigidBody type="fixed" colliders={false} userData={{ mountainTrail: true }}>
        <CuboidCollider
          position={[3183, 1.2, 0]}
          rotation={[0, 0, Math.atan2(2.6, 20)]}
          args={[Math.hypot(10, 1.3), 0.1, 3]}
        />
      </RigidBody>
      <group position={[3193, 0, 0]} scale-x={film ? 0.72 : 1}>
        <Model url="/assets/airport/Aviobridge.glb" groundAlign={false} />
        <Plang
          position={[41.84, 4.56, 0]}
          text="←   A1"
          sub="Masuk pesawat"
          width={3.55}
          size={0.52}
          rotationY={-Math.PI / 2}
          board="#12364b"
          textColor="#ffcf72"
          neon
        />
      </group>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[3192.8, 1.2, 0]} args={[0.1, 1.2, 3]} />
        <CuboidCollider position={[3214, 2.38, 0]} args={[21, 0.22, 2.28]} />
        <CuboidCollider position={[3214, 6.58, 0]} args={[21, 0.12, 2.28]} />
        <CuboidCollider position={[3234.96, 4.54, 0]} args={[0.075, 1.95, 2.2]} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <CuboidCollider position={[3214, 4.55, s * 2.17]} args={[21, 2, 0.1]} />
            {[3200, 3213, 3227].map((x) => (
              <CuboidCollider key={x} position={[x, 1.25, s * 1.51]} args={[0.32, 1.25, 0.32]} />
            ))}
          </group>
        ))}
      </RigidBody>
    </group>
  );
}

/** First-person welcome. The network player remains at the validated aircraft door. */
export function Cabin() {
  const greeting = useRef<AvatarAnimation>("Wave");
  const elapsed = useRef(0);
  useFrame(({ gl, scene, camera }, delta) => {
    elapsed.current += Math.min(0.1, delta);
    if (elapsed.current >= WAVE_SECONDS) greeting.current = "Idle";
    camera.position.set(3232, 4, -2994);
    camera.lookAt(3235, 3.55, -2994);
    gl.render(scene, camera);
  }, 1);
  return (
    <group position={[3232, 2.6, -2994]} rotation-y={-Math.PI / 2}>
      <Model url="/assets/airport/Cabin.glb" groundAlign={false} />
      <pointLight position={[-0.5, 2.13, -0.8]} intensity={6} distance={5} color="#ffe7cb" />
      <pointLight position={[0, 2.1, -6]} intensity={9} distance={8} color="#edf6ff" />
      <group position={[0.12, 0, -1.94]}>
        <ExplorerAvatar avatar={CUNG_AIR_CREW.attendant} animation={greeting} />
      </group>
    </group>
  );
}
