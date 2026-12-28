/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { CanvasTexture, DoubleSide, type Group, type MeshBasicMaterial } from "three";
import { streetLevel } from "../time/lighting";
import { reducedMotion } from "../vehicles/visual";
import { createJetSkiWake, type WakePose } from "./jet-ski-wake";

// Soft core with irregular clusters of tiny white bubbles on the fringes.
function foamTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  const wash = ctx.createRadialGradient(48, 48, 4, 48, 48, 44);
  wash.addColorStop(0, "rgba(255,255,255,.84)");
  wash.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 96, 96);
  ctx.fillStyle = "white";
  for (let i = 0; i < 132; i++) {
    const angle = i * 2.4;
    const r = Math.sqrt(i / 132);
    const distance = r * (37 + 7 * Math.sin(i * 4));
    const size = 1 + (1 - r) * (6 + 5 * Math.sin(i * 1.7));
    ctx.globalAlpha = 0.58 + 0.3 * Math.sin(i * 2.71);
    ctx.beginPath();
    ctx.arc(48 + Math.cos(angle) * distance, 48 + Math.sin(angle) * distance, size, 0, 2 * Math.PI);
    ctx.fill();
  }
  return new CanvasTexture(canvas);
}

type WakeSource = { pose: WakePose } | { remoteGroup: RefObject<Group | null> };

/** A sibling of the hull so the emitted foam stays in world space. */
export function JetSkiWake(source: WakeSource) {
  const material = useRef<MeshBasicMaterial>(null);
  const wake = useMemo(createJetSkiWake, []);
  const texture = useMemo(foamTexture, []);
  useEffect(
    () => () => {
      wake.geometry.dispose();
      texture.dispose();
    },
    [wake, texture],
  );
  useFrame((_, dt) => {
    if ("pose" in source) wake.update(source.pose, dt, reducedMotion());
    else wake.updateRemote(source.remoteGroup.current, dt, reducedMotion());
    if (material.current) material.current.opacity = 1 - streetLevel.value * 0.55;
  });
  return (
    <mesh name="JetSkiWake" geometry={wake.geometry} renderOrder={2} raycast={() => {}}>
      <meshBasicMaterial
        ref={material}
        map={texture}
        vertexColors
        transparent
        side={DoubleSide}
        forceSinglePass
        depthWrite={false}
      />
    </mesh>
  );
}
