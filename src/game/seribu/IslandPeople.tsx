/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useRef } from "react";
import type { Group } from "three";
import { useGame } from "@/state/game-store";
import type { AvatarAnimation } from "../avatar/avatar-source";
import { WAVE_SECONDS } from "../avatar/social-clips";
import { residentPose } from "../gang/ambient";
import { useMovingInteractable } from "../interactions/dynamic";
import { turnToward } from "../npc/behavior";
import { LodAvatar } from "../npc/LodAvatar";
import { NPC_SCRIPTS, useNpcScript } from "../npc/scripts";
import { PersonCollider } from "../physics/PersonCollider";
import { NpcLabel } from "../world/NpcLabel";
import { grillGeometry } from "./grill";
import { resortPoint } from "./model";
import { COUNTER_STEP, GRILL, ISLAND_PEOPLE, type IslandPerson } from "./people";

function Resident({ person }: { person: IslandPerson }) {
  const root = useRef<Group>(null);
  const elapsed = useRef(0);
  const greetedAt = useRef<number | null>(null);
  const animation = useRef<AvatarAnimation>("Idle");
  const speed = useRef(0);
  const { id, radius, avatar, from, y, yaw } = person;
  const script = NPC_SCRIPTS[id]!;
  const label = script.name + " · " + script.role;
  useMovingInteractable(root, { id, radius, label, role: "warga", persona: "", avatarId: avatar });

  useFrame(({ clock }, dt) => {
    const actor = root.current;
    if (!actor) return;
    const [px, py, pz] = useGame.getState().playerPos;
    const dx = px - actor.position.x,
      dz = pz - actor.position.z;
    const distance = Math.hypot(dx, dz);
    actor.visible = distance < 80;
    const talking = useNpcScript.getState().id === id;
    const host = person.speed === 0;
    // Keep visitors from pushing a player down the boardwalk. Pause their route
    // clock as well, so they don't jump ahead when the conversation closes.
    const nearby = distance < (host ? radius + 0.6 : 1.3) && Math.abs(py - y) < 1.85;
    if (distance > radius + 2) greetedAt.current = null;
    if (talking || nearby) {
      greetedAt.current ??= clock.elapsedTime;
      actor.rotation.y = turnToward(actor.rotation.y, Math.atan2(dx, dz), dt);
      animation.current = talking
        ? "Talk"
        : host && clock.elapsedTime - greetedAt.current < WAVE_SECONDS
          ? "Wave"
          : "Idle";
      speed.current = 0;
      return;
    }
    if (host) {
      actor.rotation.y = turnToward(actor.rotation.y, yaw, dt);
      animation.current = "Idle";
      return;
    }
    elapsed.current += Math.min(dt, 0.12);
    const pose = residentPose(person, elapsed.current);
    actor.position.set(pose.x, y, pose.z);
    actor.rotation.y = turnToward(actor.rotation.y, pose.yaw, dt);
    speed.current = pose.moving ? person.speed : 0;
    animation.current = pose.moving ? person.walk : person.activity;
  });
  return (
    <>
      <group ref={root} name={id} position={[from[0], y, from[1]]} rotation-y={yaw}>
        <LodAvatar lodId={id} avatarId={avatar} animation={animation} speed={speed} groundToWorld />
        <NpcLabel text={label} />
      </group>
      <PersonCollider target={root} escapeOverlap />
      {(id === "seribu-bar" || id === "seribu-lobby") && (
        <RigidBody
          type="fixed"
          colliders={false}
          position={[from[0], y - COUNTER_STEP / 2, from[1]]}
          rotation={[0, yaw, 0]}
        >
          <mesh receiveShadow>
            <boxGeometry args={[1.05, COUNTER_STEP, 0.74]} />
            <meshStandardMaterial color="#976446" />
          </mesh>
          <CuboidCollider args={[0.525, COUNTER_STEP / 2, 0.37]} />
        </RigidBody>
      )}
    </>
  );
}

export function IslandPeople() {
  return (
    <>
      <RigidBody
        type="fixed"
        colliders={false}
        position={resortPoint(GRILL, 0, 0)}
        rotation={[0, GRILL.yaw, 0]}
      >
        <mesh geometry={grillGeometry} castShadow receiveShadow dispose={null}>
          <meshStandardMaterial vertexColors roughness={0.7} />
        </mesh>
        <CuboidCollider args={[1.02, 0.46, 0.37]} position={[0, 0.46, 0]} />
      </RigidBody>
      {ISLAND_PEOPLE.map((person) => (
        <Resident key={person.id} person={person} />
      ))}
    </>
  );
}
