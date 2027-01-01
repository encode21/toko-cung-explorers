/** @jsxImportSource @/game/jsx */
import * as T from "three";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ownVehicle, renderedVehicleMotion, renderedVehicles } from "../vehicles/runtime";
import { reducedMotion } from "../vehicles/visual";
import { puff } from "../bromo/puff";
import { wetness } from "../time/atmosphere";
import { rainLevel } from "../time/lighting";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { useTouringGeometry } from "./use-touring-geometry";

export function RoadCover({ grass, gravel }: { grass: OutdoorPart[]; gravel: OutdoorPart[] }) {
  const blades = useTouringGeometry("Rumput");
  const stones = useTouringGeometry("Kerikil");
  return (
    <>
      <MountainNatureBatch
        name="Rumput"
        rustle
        items={grass}
        geometry={blades}
        distance={40}
        wind
      />
      {!!gravel.length && (
        <MountainNatureBatch name="Kerikil" items={gravel} geometry={stones} distance={29} />
      )}
    </>
  );
}

// Like the Bromo track, throw stones from the tyre and let the dust settle in rain.
const chip = new T.IcosahedronGeometry(0.044, 0);
const grit = new T.MeshStandardMaterial({ color: "#85796a", roughness: 1 });
export function GravelSpray() {
  const spray = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    const root = spray.current!;
    root.visible = false;
    const car = ownVehicle();
    if (!car || reducedMotion()) return;
    const p = renderedVehicles.get(car.id);
    if (!p || Math.abs(p.speed) < 3) return;
    const contact = renderedVehicleMotion.get(car.id)?.gravel;
    if (!contact) return;
    const { x, y, z, strength } = contact;
    root.visible = true;
    root.position.set(p.x, y, p.z);
    root.rotation.y = p.yaw;
    const time = clock.elapsedTime,
      force = Math.min(1, Math.abs(p.speed) / 13);
    const dry = Math.max(0, 1 - 1.6 * Math.max(wetness.value, rainLevel.value));
    root.children.forEach((m, i) => {
      const dust = i >= 6;
      const age = (time * (dust ? 1.6 : 2.8) + i * 0.373) % 1;
      const drift = (i % 2 ? 1 : -1) * age * (0.16 + 0.08 * (i % 4));
      if (dust) {
        m.visible = dry > 0;
        m.position.set(x + drift, 0.11 + age * 0.54, z - age * p.speed * 0.48);
        m.scale.setScalar(0.52 + age * 1.86);
        (m as T.Sprite).material.opacity = dry * force * strength * 0.36 * (1 - age);
      } else {
        m.visible = i < 6 * strength;
        m.position.set(
          x + drift,
          0.02 + 4 * age * (1 - age) * (0.16 + 0.09 * (i % 4)) * force,
          z - age * p.speed * 0.23,
        );
        m.rotation.set(time * 9 + i, time * 7, i);
        m.scale.setScalar(0.6 + 0.16 * (i % 4));
      }
    });
  });
  return (
    <group ref={spray} name="TouringGravelSpray" visible={false}>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} geometry={chip} material={grit} dispose={null} />
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <sprite key={i}>
          <spriteMaterial map={puff} transparent depthWrite={false} color="#b9a485" />
        </sprite>
      ))}
    </group>
  );
}
