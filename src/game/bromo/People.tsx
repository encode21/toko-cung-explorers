/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { Group } from "three";
import { useGame } from "@/state/game-store";
import { mobilityNow } from "../mobility/store";
import { LodAvatar } from "../npc/LodAvatar";
import { people, personAt, personHeight, positions, type Person } from "./places";
import { useBromoTrip } from "./trip";

/** Drivers, stall keepers and travellers, drawn with the game's own characters. */
export function BromoPeople() {
  const cx = useGame((s) => Math.round(s.playerPos[0] / 30) * 30),
    cz = useGame((s) => Math.round(s.playerPos[2] / 30) * 30);
  const talk = useBromoTrip((s) => s.talk);
  useEffect(() => {
    if (!talk) return;
    const timer = setTimeout(() => useBromoTrip.setState({ talk: null }), 4500);
    return () => clearTimeout(timer);
  }, [talk]);
  useEffect(() => () => useBromoTrip.setState({ talk: null }), []);
  return people
    .filter((p) => Math.hypot(p.x - cx, p.z - cz) < 115)
    .map((p) => <Local key={p.id} person={p} said={talk?.id === p.id ? talk.text : undefined} />);
}

function Local({ person, said }: { person: Person; said: string | undefined }) {
  const root = useRef<Group>(null);
  const speed = useRef(0);
  const pause = useRef(0);
  useEffect(
    () => () => {
      positions.delete(person.id);
    },
    [person.id],
  );
  const seen = useRef(false);
  useFrame(() => {
    if (!root.current) return;
    const [px, , pz] = useGame.getState().playerPos;
    const now = mobilityNow() / 1000;
    // Stop to talk, then carry on from the shared timetable.
    if (said && !seen.current) pause.current = now;
    seen.current = !!said;
    const at = personAt(person, said ? pause.current : now);
    speed.current = said ? 0 : at.speed;
    root.current.position.set(at.x, personHeight(person, at.x, at.z), at.z);
    root.current.rotation.y = said && !person.pose ? Math.atan2(px - at.x, pz - at.z) : at.yaw;
    positions.set(person.id, at);
  });
  return (
    <group ref={root}>
      <LodAvatar
        lodId={person.id}
        avatarId={person.avatar}
        speed={speed}
        animation={person.pose ?? (said ? "Talk" : undefined)}
      />
    </group>
  );
}
