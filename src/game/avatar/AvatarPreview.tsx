/** @jsxImportSource @/game/jsx */
import { useLayoutEffect } from "react";
import { WARDROBE } from "@/identity/wardrobe";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { BaseAvatarV2 } from "./BaseAvatarV2";
import type { AvatarConfig } from "@/identity/avatar";
import { isChatEmoteAnimation } from "@/game/social/chat-emotes";

function WingFraming() {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    // At the starting orbit the camera shows 1.88 world units vertically.
    // Reserve 3 horizontally for the open wings and the side controls.
    camera.zoom = Math.min(1, (1.88 * size.width) / (3 * size.height));
    camera.updateProjectionMatrix();
    return () => {
      camera.zoom = 1;
      camera.updateProjectionMatrix();
    };
  }, [camera, size.width, size.height]);
  return null;
}

/** Uses the caller's single appearance draft; never owns or saves profile state. */
export default function AvatarPreview({
  avatar,
  character,
  animation,
}: {
  avatar: AvatarConfig;
  character?: string | null | undefined;
  animation?: string | undefined;
}) {
  return (
    <div
      className="game-avatar-preview"
      style={{ height: "100%", minHeight: 100, touchAction: "none" }}
      aria-label="Live 3D avatar preview"
    >
      <Canvas dpr={[1, 1.25]} camera={{ position: [1.0, 1.1, 2.9], fov: 34 }}>
        {WARDROBE.some((item) => item.wing && item.id === avatar.explorer?.back) && <WingFraming />}
        <hemisphereLight args={["#eef6ff", "#baa58d", 2]} />
        <directionalLight position={[3, 4, 4]} intensity={2} />
        <directionalLight position={[-3, 2, -2]} intensity={0.6} />
        <BaseAvatarV2
          playerAvatar
          previewTrail
          avatar={avatar}
          character={character}
          animation={isChatEmoteAnimation(animation) ? animation : "Idle"}
        />
        <OrbitControls
          target={[0, 0.9, 0]}
          enablePan={false}
          minDistance={2.5}
          maxDistance={5}
          maxPolarAngle={Math.PI * 0.55}
        />
      </Canvas>
    </div>
  );
}
