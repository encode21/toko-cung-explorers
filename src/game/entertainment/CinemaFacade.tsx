/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, type MeshBasicMaterial } from "three";
import { ScreenPicture } from "../home/HomeScreen";
import { streetLevel } from "../time/lighting";
import { CINEMA } from "./layout";
import { billboard, makeFacade } from "./cinema-facade";
import { facadeArt } from "./cinema-facade-art";

const front = CINEMA.block.d / 2;
export function CinemaFacade() {
  const { shell, light } = useMemo(makeFacade, []);
  const artwork = useMemo(facadeArt, []);
  const print = useRef<MeshBasicMaterial>(null);
  useEffect(
    () => () => {
      for (const g of [shell, light, artwork.geometry]) g.dispose();
      artwork.map.dispose();
    },
    [shell, light, artwork],
  );
  useFrame(() => {
    print.current?.color.setScalar(0.99 - 0.44 * streetLevel.value);
  });
  return (
    <group name="Marquee Cung Cinema" position-z={front}>
      <mesh geometry={shell} castShadow receiveShadow>
        <meshLambertMaterial vertexColors side={DoubleSide} emissive="#1e100e" />
      </mesh>
      <mesh geometry={light}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <mesh geometry={artwork.geometry}>
        <meshBasicMaterial ref={print} map={artwork.map} alphaTest={0.5} toneMapped={false} />
      </mesh>
      <Suspense fallback={null}>
        <ScreenPicture display="computer" face={billboard} />
      </Suspense>
    </group>
  );
}
