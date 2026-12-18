/** @jsxImportSource @/game/jsx */
import { useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ChevronLeft, ChevronRight, Rotate3D } from "lucide-react";
import { NoToneMapping } from "three";
import type { GarasiItem } from "@/game/garasi/store";
import { GearObject } from "@/game/garasi/GearObject";
import { motocross, type GearKind } from "@/game/garasi/racing-livery";
import { GameIconButton } from "@/ui/game-ui/GamePanel";

type Product = { kind: GearKind; item: GarasiItem };

function Studio({ kind, item, angle }: { angle: number } & Product) {
  const { width, height } = useThree((s) => s.size);
  const scale = Math.min(width / 1.04, height / 0.78);
  return (
    <>
      <hemisphereLight args={["#fffaff", "#c3c9d7", 1.75]} />
      <directionalLight position={[4, 6, 4]} intensity={2.05} />
      <directionalLight position={[-4, 1.5, 1]} intensity={0.85} />
      <directionalLight position={[1, 3, -4]} intensity={2.4} color="#e0f6ff" />
      <group scale={scale} rotation={[kind === "helmet" ? 0.16 : 0.06, angle, 0]}>
        <GearObject kind={kind} item={item} />
      </group>
    </>
  );
}

export function ShowroomGearPreview({ kind, item }: Product) {
  const start = kind === "helmet" ? 0.89 : 0.22;
  const [yaw, setYaw] = useState(0);
  const drag = useRef<{ id: number; x: number; yaw: number } | null>(null);
  const turn = (direction: number) => setYaw((a) => a + (direction * Math.PI) / 4);
  const surface =
    kind === "helmet" ? "Helm full-face" : motocross(item) ? "Jaket motocross" : "Jaket balap";
  return (
    <section className="gear-preview" aria-label={"Pratinjau " + item.name}>
      <div className="gear-stripes" aria-hidden />
      <div className="gear-product">
        <h3>{item.name}</h3>
        <p>{surface}</p>
      </div>
      <div
        className="gear-turntable"
        role="group"
        tabIndex={0}
        aria-label="Putar model 3D dengan menggeser atau menekan panah kiri dan kanan"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, yaw };
        }}
        onPointerMove={(e) => {
          const hand = drag.current;
          if (hand?.id === e.pointerId)
            setYaw(hand.yaw + ((e.clientX - hand.x) * Math.PI * 2) / e.currentTarget.clientWidth);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          e.stopPropagation();
          turn(e.key === "ArrowLeft" ? -1 : 1);
        }}
      >
        <Canvas
          orthographic
          frameloop="demand"
          dpr={[1, 2]}
          flat
          gl={{ antialias: true, toneMapping: NoToneMapping }}
          camera={{ position: [0, 0, 1500], near: 1, far: 4000 }}
        >
          <Studio kind={kind} item={item} angle={start + yaw} />
        </Canvas>
      </div>
      <div className="gear-rotate">
        <GameIconButton label="Putar ke kiri" className="game-button-soft" onClick={() => turn(-1)}>
          <ChevronLeft />
        </GameIconButton>
        <button type="button" aria-label="Kembali ke sudut awal" onClick={() => setYaw(0)}>
          <Rotate3D size={20} aria-hidden />
          360°
        </button>
        <GameIconButton label="Putar ke kanan" className="game-button-soft" onClick={() => turn(1)}>
          <ChevronRight />
        </GameIconButton>
      </div>
    </section>
  );
}
