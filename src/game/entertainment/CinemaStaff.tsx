/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { useGame } from "@/state/game-store";
import type { AvatarAnimation } from "../avatar/avatar-source";
import { WAVE_SECONDS } from "../avatar/social-clips";
import { useMovingInteractable } from "../interactions/dynamic";
import { turnToward } from "../npc/behavior";
import { LodAvatar } from "../npc/LodAvatar";
import { NPC_SCRIPTS, useNpcScript } from "../npc/scripts";
import { NpcLabel } from "../world/NpcLabel";
import { CINEMA, CEILING } from "./layout";

// Local +Z faces the street. Only the two attendants behind counters stand on risers.
const staff = [
  { id: "bioskop-welcome", x: -1.67, z: 3.05, y: 0.02, yaw: 0.18, radius: 2.1 },
  { id: "bioskop-tickets", x: 5.3, z: 3, y: 0.18, yaw: 0, radius: 2.9 },
  { id: "bioskop-snacks", x: 8.56, z: 9, y: 0.18, yaw: -Math.PI / 2, radius: 2.9 },
  { id: "bioskop-usher-01", x: -1.76, z: -2.64, y: 0.02, yaw: 1.15, radius: 1.9 },
  { id: "bioskop-usher-02", x: 1.76, z: -2.64, y: 0.02, yaw: -1.15, radius: 1.9 },
].map(({ id, x, y, z, yaw, radius }) => {
  const [px, , pz] = CINEMA.point(x, z);
  const script = NPC_SCRIPTS[id]!;
  return {
    id,
    radius,
    avatar: script.avatar!,
    label: script.name + " · " + script.role,
    yaw: yaw + (CINEMA.facing === 1 ? 0 : Math.PI),
    position: [px, y, pz] as [number, number, number],
  };
});

function Attendant({ person }: { person: (typeof staff)[number] }) {
  const { id, label, avatar, position, yaw, radius } = person;
  const actor = useRef<Group>(null);
  const greetedAt = useRef<number | null>(null);
  const animation = useRef<AvatarAnimation>("Idle");
  useMovingInteractable(actor, { id, label, role: "warga", persona: "", avatarId: avatar, radius });
  useFrame(({ clock }, dt) => {
    const root = actor.current;
    if (!root) return;
    const [x, , z] = useGame.getState().playerPos;
    const dx = x - position[0],
      dz = z - position[2];
    const distance = Math.hypot(dx, dz);
    const talking = useNpcScript.getState().id === id;
    const welcome = id === "bioskop-welcome";
    const near = distance < radius + (welcome ? 1.6 : 0.25);
    if (distance > radius + 2.2) greetedAt.current = null;
    if (near && welcome) greetedAt.current ??= clock.elapsedTime;
    const wave =
      near && greetedAt.current !== null && clock.elapsedTime - greetedAt.current < WAVE_SECONDS;
    animation.current = talking ? "Talk" : wave ? "Wave" : "Idle";
    root.rotation.y = turnToward(root.rotation.y, near || talking ? Math.atan2(dx, dz) : yaw, dt);
  });
  return (
    <group ref={actor} name={id} position={position} rotation-y={yaw}>
      <LodAvatar lodId={id} avatarId={avatar} animation={animation} speed={0} groundToWorld />
      <NpcLabel text={label} />
    </group>
  );
}

export function CinemaStaff() {
  // Mount on approach so the lobby is populated when the doors open. Unmount
  // across the studio partition to remove the labels and the talk targets together.
  const active = useGame(({ playerPos: [x, y, z] }) => {
    const b = CINEMA.block;
    const u = Math.abs(x - b.x),
      v = (z - b.z) * CINEMA.facing;
    if (y < -0.3 || y > CEILING || u >= b.w / 2 || v < -b.d / 2 || v > b.d / 2 + 5) return false;
    return v > 2.1 || u < 2.4;
  });
  return active ? staff.map((person) => <Attendant key={person.id} person={person} />) : null;
}
