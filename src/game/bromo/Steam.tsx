/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Sprite } from "three";
import { useGame } from "@/state/game-store";
import { tables } from "./places";
import { puff } from "./puff";

/** Cups on the post's tables, as modelled by table() in bromo.py. */
const cups = tables.flatMap(([x, z]) => [[x - 0.3, z] as const, [x + 0.35, z + 0.1] as const]);
const PUFFS = 4;

export function Steam() {
  const root = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = root.current;
    if (!g) return;
    const [x, , z] = useGame.getState().playerPos;
    g.visible = Math.hypot(x + 8532, z + 1832) < 45;
    if (!g.visible) return;
    g.children.forEach((child, i) => {
      const [u, v] = cups[Math.floor(i / PUFFS)]!;
      const rise = (clock.elapsedTime * 0.32 + i * 0.27) % 1;
      child.position.set(u + 0.04 * Math.sin(rise * 5 + i), 850.92 + rise * 0.55, v);
      child.scale.setScalar(0.1 + rise * 0.26);
      (child as Sprite).material.opacity = 0.5 * Math.sin(Math.PI * rise);
    });
  });
  return (
    <group ref={root}>
      {Array.from({ length: cups.length * PUFFS }, (_, i) => (
        <sprite key={i}>
          <spriteMaterial map={puff} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}
