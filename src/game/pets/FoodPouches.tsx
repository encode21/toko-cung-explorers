/** @jsxImportSource @/game/jsx */
import { useTexture } from "@react-three/drei";
import { useMemo } from "react";
import { SRGBColorSpace } from "three";
import { foodPacks } from "./shop-display";

export function FoodPouches() {
  const texture = useTexture("/assets/pets/cung-bites.svg");
  texture.colorSpace = SRGBColorSpace;
  const geometry = useMemo(foodPacks, []);
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial map={texture} roughness={0.68} />
    </mesh>
  );
}
