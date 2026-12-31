/** @jsxImportSource @/game/jsx */
import { useLayoutEffect } from "react";
import { WARDROBE } from "@/identity/wardrobe";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useLocalAvatar } from "@/state/local-avatar";
import { previewAetherHair } from "./aether-hair";
import { BaseAvatarV2 } from "./BaseAvatarV2";
import type { AvatarConfig } from "@/identity/avatar";
import { isChatEmoteAnimation } from "@/game/social/chat-emotes";

function PreviewFraming({
  hair,
  aether,
  wings,
  salon,
  lift,
}: {
  hair: boolean;
  aether: boolean;
  wings: boolean;
  salon: boolean;
  lift: number;
}) {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    // The starting orbit shows 1.88 m vertically. Leave room for the highest
    // tufts and widest pigtails, preserving the player's chosen orbit angle.
    const width = (1.88 * size.width) / size.height;
    camera.position.y += lift;
    camera.zoom = hair
      ? aether
        ? Math.min(3.95, width / 0.56)
        : Math.min(1.48, width / 1.45)
      : Math.min(salon ? 0.91 : 1, wings ? width / 3 : 1);
    camera.updateProjectionMatrix();
    return () => {
      camera.position.y -= lift;
      camera.zoom = 1;
      camera.updateProjectionMatrix();
    };
  }, [camera, size.width, size.height, hair, aether, wings, salon, lift]);
  return null;
}

/** Uses the caller's single appearance draft; never owns or saves profile state. */
export default function AvatarPreview({
  avatar,
  character,
  animation,
  hairPreview = false,
  focusHair = false,
  wardrobePreview = false,
}: {
  avatar: AvatarConfig;
  character?: string | null | undefined;
  animation?: string | undefined;
  hairPreview?: boolean;
  focusHair?: boolean;
  wardrobePreview?: boolean;
}) {
  const model = useLocalAvatar();
  // Only a compatible salon preview uses the character rig. Other wardrobe
  // sections must still show the Explorer body, clothes and accessories.
  const aether = hairPreview && !character && previewAetherHair(model, avatar.hair);
  const lift = focusHair ? (aether ? 0.74 : avatar.explorer?.age === "child" ? 0.21 : 0.39) : 0;
  const salon = avatar.hair.startsWith("salon-");
  return (
    <div
      className="game-avatar-preview"
      style={{ height: "100%", minHeight: 100, touchAction: "none" }}
      aria-label="Live 3D avatar preview"
    >
      <Canvas dpr={[1, 1.25]} camera={{ position: [1.0, 1.1, 2.9], fov: 34 }}>
        <PreviewFraming
          hair={focusHair}
          aether={aether}
          wings={WARDROBE.some((item) => item.wing && item.id === avatar.explorer?.back)}
          salon={salon}
          lift={lift}
        />
        <hemisphereLight args={["#eef6ff", "#baa58d", 2]} />
        <directionalLight position={[3, 4, 4]} intensity={2} />
        <directionalLight position={[-3, 2, -2]} intensity={0.6} />
        <BaseAvatarV2
          playerAvatar
          localTrial={aether ? "aether" : undefined}
          previewTrail
          wardrobePreview={wardrobePreview}
          avatar={avatar}
          character={character}
          animation={isChatEmoteAnimation(animation) ? animation : "Idle"}
        />
        <OrbitControls
          target={[0, 0.9 + lift, 0]}
          enablePan={false}
          minDistance={focusHair ? 3.06 : 2.5}
          maxDistance={5}
          maxPolarAngle={Math.PI * 0.55}
        />
      </Canvas>
    </div>
  );
}
