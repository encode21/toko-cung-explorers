/** @jsxImportSource @/game/jsx */
import { Billboard, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { Color, type Group, MeshStandardMaterial, type Sprite } from "three";
import { connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { mobilityNow } from "../mobility/store";
import { reducedMotion } from "../vehicles/visual";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { GRILL, satayStage, type Satay } from "./camping";
import { puff } from "./puff";

const sticks: OutdoorPart[] = [],
  meat: OutdoorPart[] = [];
for (const x of [-0.24, -0.08, 0.08, 0.24]) {
  sticks.push({ p: [x, 0, 0.055], s: [0.019, 0.72, 0.019], rx: Math.PI / 2, color: "#ffdc96" });
  for (let i = 0; i < 4; i++)
    meat.push({
      p: [x, 0, (i - 1.5) * 0.11],
      s: [0.11, 0.088, 0.096],
      rz: Math.sin(i + x) * 0.22,
      color: i % 2 ? "#ffe3c3" : "#fff",
    });
}
const raw = new Color("#ff9d82"),
  cooked = new Color("#aa501d"),
  charred = new Color("#382319");

export function SatayGrill({ skewers }: { skewers: Satay }) {
  const mine = skewers.cook === connectionId;
  const cook = useNet((s) => s.roster.find((p) => p.id === skewers.cook)?.name);
  const flipStart = useRef(0);
  const material = useMemo(() => new MeshStandardMaterial({ roughness: 0.68 }), []);
  useEffect(() => () => material.dispose(), [material]);
  const rack = useRef<Group>(null);
  const smoke = useRef<Sprite>(null);
  const [stage, setStage] = useState(() => satayStage(skewers, mobilityNow()));
  const still = reducedMotion();
  useFrame(() => {
    const now = mobilityNow(),
      age = Math.max(0, now - skewers.started) / 1000;
    const next = satayStage(skewers, now);
    if (next !== stage) setStage(next);
    const group = rack.current!;
    // A neighbouring player can receive the flip after the short turn has already ended.
    if (!skewers.flipped) flipStart.current = 0;
    else if (!flipStart.current) flipStart.current = age < 1.5 ? now : skewers.started;
    const flip = skewers.flipped ? Math.min(1, Math.max(0, now - flipStart.current) / 470) : 0;
    group.position.y = still ? 0 : Math.sin(flip * Math.PI) * 0.41;
    group.rotation.z = still ? 0 : flip * Math.PI;
    material.color
      .copy(raw)
      .lerp(cooked, Math.min(1, (Number(skewers.flipped) + age / 2.3) / 2))
      .lerp(charred, Math.min(1, Math.max(0, (age - 6) / 3.5)));
    const rise = still ? 0.4 : (age * 0.74) % 1;
    smoke.current!.position.set(-0.1 + rise * 0.26, 0.09 + rise * 0.75, 0);
    smoke.current!.scale.setScalar(0.45 + rise * 0.7);
    smoke.current!.material.opacity = Math.sin(rise * Math.PI) * (next === "burnt" ? 0.95 : 0.47);
  });
  return (
    <group name="SatayGrill" position={[GRILL.side, GRILL.height + 0.055, GRILL.front]}>
      <group ref={rack}>
        <OutdoorBatch items={sticks} shape="round" />
        <OutdoorBatch items={meat} material={material} shape="bevel" />
      </group>
      <sprite ref={smoke}>
        <spriteMaterial
          map={puff}
          transparent
          depthWrite={false}
          color={stage === "burnt" ? "#534339" : "#fff3d3"}
        />
      </sprite>
      <Billboard position={[0, 1.05, 0]}>
        <Text fontSize={0.16} color="#ffedbb" outlineWidth={0.018} outlineColor="#442410">
          {!mine && cook ? cook + " · " : ""}
          {stage === "burnt"
            ? "Gosong!"
            : !mine
              ? stage === "serve"
                ? "Sate matang"
                : "Memanggang sate"
              : stage === "serve"
                ? "Angkat sate!"
                : stage === "flip"
                  ? "Balik sate!"
                  : "Memanggang…"}
        </Text>
      </Billboard>
    </group>
  );
}
