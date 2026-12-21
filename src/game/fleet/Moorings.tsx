/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { Quaternion, Vector3, type Group } from "three";
import { BERTHS, BOAT_STOPS } from "../fishing/pier-layout";
import { EntryRing } from "../home/EntryRing";
import { BEACH } from "../swimming/model";
import { reducedMotion } from "../vehicles/visual";
import { OptionalModel } from "../world/Model";
import { Plang } from "../world/Plang";
import { boatClass } from "./voyage";

function MooredBoat({ berth }: { berth: (typeof BERTHS)[number] }) {
  const { x, z, post, model, height } = berth;
  const { level, url } = boatClass(model);
  const hull = useRef<Group>(null);
  const reduced = reducedMotion();
  useFrame(({ clock }) => {
    if (reduced || !hull.current) return;
    const t = clock.elapsedTime * 1.3 + x;
    hull.current.position.y = Math.sin(t) * 0.05;
    hull.current.rotation.z = Math.cos(t) * 0.018;
  });
  const dx = post - x;
  const dy = 1.02 - BEACH.surface - height;
  return (
    <group
      name={`MooredBoat-${model === "perahu" ? model : level}`}
      position={[x, BEACH.surface, z]}
    >
      <group ref={hull}>
        <OptionalModel url={url} rotationY={Math.PI} groundAlign={false} />
      </group>
      {[-1, 1].map((side) => {
        const startZ = side * level * 1.25;
        const rope = new Vector3(dx * 0.55, dy, -62.4 + side * 2.8 - z - startZ);
        const length = rope.length();
        return (
          <mesh
            key={side}
            position={[dx * 0.725, height + dy / 2, startZ + rope.z / 2]}
            quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), rope.normalize())}
          >
            <cylinderGeometry args={[0.032, 0.032, length, 6]} />
            <meshStandardMaterial color="#e9c08a" />
          </mesh>
        );
      })}
    </group>
  );
}

export function Moorings({ atSea }: { atSea: Set<string> }) {
  const [near, setNear] = useState(false);
  useFrame(({ camera }) => {
    const distance = Math.hypot(camera.position.x + 559, camera.position.z + 61);
    if (near ? distance > 105 : distance < 90) setNear(!near);
  });
  if (!near) return null;
  return (
    <group name="FishingHarbour">
      {BERTHS.map((berth) => {
        const { model, x, post } = berth;
        const { level } = boatClass(model);
        const capacity = level === 1 ? "SOLO" : level + " ORANG";
        const title = { umum: "Umum", perahu: "Jukung", sedang: "Motor", besar: "Pukat" }[model];
        return (
          <group key={model}>
            {!atSea.has(model) && <MooredBoat berth={berth} />}
            <Plang
              text={`Lv. ${level} · ${title}`}
              sub={
                atSea.has(model)
                  ? model === "umum"
                    ? "TETAP TERSEDIA"
                    : "SEDANG MELAUT"
                  : capacity
              }
              position={[post, 1.48, -59.6]}
              rotationY={Math.sign(post - x) * 0.62}
              board="#164f59"
              frameColor="#eab55f"
              size={0.23}
              width={1.92}
            />
          </group>
        );
      })}
      {BOAT_STOPS.map((position, i) => (
        <EntryRing
          key={i}
          position={position}
          groundY={0.2}
          label={i === 2 ? "" : "Nelayan"}
          labelMinCameraDistance={4}
        />
      ))}
    </group>
  );
}
