/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, type RefObject } from "react";
import { MeshBasicMaterial, TorusGeometry, type Group } from "three";
import { halfWidth } from "./garage-floor";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { rollingShutter, villageView, workshopProps } from "./workshop-art-props";
import { workshopSign, workshopTextures } from "./workshop-art-textures";

const fittings = new MeshBasicMaterial({ toneMapped: false });
const ring = new TorusGeometry(0.38, 0.12, 6, 14);
const panels = rollingShutter();
const outside = villageView();

export function WorkshopShell({
  capacity,
  shutter,
  owner,
}: {
  capacity: number;
  owner: string;
  shutter: RefObject<Group | null>;
}) {
  const half = halfWidth(capacity);
  const shell = useMemo(() => workshopProps(half), [half]);
  const sign = useMemo(() => workshopSign(owner), [owner]);
  useEffect(() => () => sign.dispose(), [sign]);
  const maps = useMemo(() => workshopTextures(capacity, half), [capacity, half]);
  useEffect(
    () => () => {
      for (const map of Object.values(maps)) map.dispose();
    },
    [maps],
  );

  return (
    <group name={`Garasi ${owner}`}>
      <hemisphereLight args={["#fff0db", "#88715d", 1.5]} />
      <directionalLight color="#ffe1b3" intensity={1.8} position={[4, 8, 5]} />
      <directionalLight color="#d1e8ff" intensity={1.2} position={[-4, 5, -6]} />

      <mesh rotation-x={-Math.PI / 2} position-z={0.5} receiveShadow>
        <planeGeometry args={[2 * half, 23]} />
        <meshStandardMaterial map={maps.floor} roughness={0.82} />
      </mesh>
      <mesh position={[0, 3.35, -11]}>
        <planeGeometry args={[2 * half, 6.7]} />
        <meshBasicMaterial map={maps.rear} toneMapped={false} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[half * s, 3.35, 0.5]} rotation-y={(-s * Math.PI) / 2}>
          <planeGeometry args={[23, 6.7]} />
          <meshBasicMaterial map={maps.sides} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 4.27, -10.744]}>
        <planeGeometry args={[10, 2.1]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      <mesh position={[0, 5.79, 11.546]} rotation-y={Math.PI}>
        <planeGeometry args={[3, 0.64]} />
        <meshBasicMaterial map={maps.exit} toneMapped={false} />
      </mesh>
      <OutdoorBatch items={shell.metal} shadows={false} />
      <OutdoorBatch items={shell.round} shape="round" shadows={false} />
      <OutdoorBatch items={shell.rings} geometry={ring} shadows={false} />
      <OutdoorBatch items={shell.lit} material={fittings} shadows={false} />

      <group ref={shutter} name="Pintu keluar" position={[0, 4.6, 12]}>
        <OutdoorBatch items={panels.metal} shadows={false} />
        <OutdoorBatch items={panels.lit} material={fittings} shadows={false} />
      </group>
      <group name="Kampung di luar garasi">
        <mesh position={[0, 8, 37]} rotation-y={Math.PI}>
          <planeGeometry args={[76, 26]} />
          <meshBasicMaterial color="#c6e5f1" toneMapped={false} />
        </mesh>
        <OutdoorBatch items={outside.metal} material={fittings} shadows={false} />
        <OutdoorBatch items={outside.round} shape="round" shadows={false} />
        <OutdoorBatch items={outside.lit} material={fittings} shape="foliage" shadows={false} />
      </group>
    </group>
  );
}
