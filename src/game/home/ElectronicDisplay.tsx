/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type BufferGeometry,
  type MeshBasicMaterial,
} from "three";
import { screens, timers } from "./electronic-parts";
import { ScreenPicture } from "./HomeScreen";

type Light = [number, number, number, number, number, string];
const indicator: Record<string, Light> = {
  telkantor: [0.054, 0.093, -0.096, 0.12, 0.044, "#89ffb9"],
  telmint: [0, 0.758, 0.129, 0.143, 0.031, "#8cfff4"],
  telbiru: [0.071, 0.421, 0.062, 0.129, 0.043, "#80eeff"],
  acsejuk: [0.466, 0.233, 0.137, 0.137, 0.04, "#65e4ff"],
  pcputih: [-0.045, 0.352, 0.281, 0.015, 0.592, "#54faff"],
  pcwild: [0.079, 0.323, 0.232, 0.027, 0.017, "#51ff9a"],
  kameravideo: [0.116, 0.095, 0.056, 0.024, 0.018, "#ff3131"],
  dispenser: [0, 0.939, 0.22, 0.174, 0.018, "#64faff"],
  fotokopi: [0.106, 0.807, 0.353, 0.179, 0.061, "#58f2ff"],
};

function Status({ itemId }: { itemId: string }) {
  const lamp = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (lamp.current) lamp.current.opacity = 0.75 + 0.25 * Math.cos(clock.elapsedTime * 4);
  });
  const [x, y, z, w, h, color] = indicator[itemId]!;
  return (
    <group name="HomeStatusLight">
      <mesh position={[x, y, z]} rotation-x={itemId === "telkantor" ? -Math.PI / 2 : 0}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial ref={lamp} color={color} transparent toneMapped={false} />
      </mesh>
      {itemId === "fotokopi" && <Scanner />}
    </group>
  );
}

function Scanner() {
  const line = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (line.current) line.current.position.z = -0.077 + 0.18 * Math.sin(clock.elapsedTime * 3);
  });
  return (
    <group ref={line} position-y={1.011}>
      <mesh>
        <boxGeometry args={[0.55, 0.006, 0.018]} />
        <meshBasicMaterial color="#9affdf" toneMapped={false} />
      </mesh>
    </group>
  );
}

function Spin({ washer = false }: { washer?: boolean }) {
  const rotor = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    if (!rotor.current) return;
    if (washer)
      rotor.current.rotation.z += Math.sin(clock.elapsedTime * 1.4) * Math.min(dt, 0.05) * 7;
    else
      rotor.current.children.forEach((light, i) => {
        const glow = light as Mesh<BufferGeometry, MeshBasicMaterial>;
        glow.material.color.setHSL((clock.elapsedTime * 0.18 + i * 0.135) % 1, 1, 0.64);
      });
  });
  return washer ? (
    <group ref={rotor} name="HomeWasherDrum" position={[0, 0.393, 0.416]}>
      <mesh>
        <circleGeometry args={[0.193, 24]} />
        <meshBasicMaterial color="#2384b9" />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          position={[0.121 * Math.sin(i * 1.047), 0.121 * Math.cos(i * 1.047), 0.002]}
          rotation-z={-i * 1.047}
        >
          <circleGeometry args={[0.032 + i * 0.003, 10]} />
          <meshBasicMaterial color={i % 2 ? "#89e5ff" : "#d6f8ff"} toneMapped={false} />
        </mesh>
      ))}
    </group>
  ) : (
    <group ref={rotor} name="HomeTowerRGB">
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.166 + i * 0.194, 0.296]}>
          <ringGeometry args={[0.05, 0.084, 24]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Countdown({ itemId }: { itemId: string }) {
  const { x, y, z, w, h, color } = timers[itemId]!;
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 144;
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => {
    const ctx = texture.image.getContext("2d")!;
    const start = performance.now();
    const draw = () => {
      const seconds = Math.max(0, 60 - Math.floor((performance.now() - start) / 1000));
      ctx.fillStyle = "#091728";
      ctx.fillRect(0, 0, 256, 144);
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.font = "bold 17px sans-serif";
      ctx.fillText("T I M E R", 128, 24);
      ctx.font = "bold 122px monospace";
      ctx.fillText(String(seconds).padStart(2, "0"), 128, 125);
      texture.needsUpdate = true;
      if (!seconds) window.clearInterval(interval);
    };
    const interval = window.setInterval(draw, 1000);
    draw();
    return () => {
      window.clearInterval(interval);
      texture.dispose();
    };
  }, [texture, color]);
  return (
    <mesh name="HomeCountdown" position={[x, y, z + 0.004]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

export function ElectronicDisplay({ itemId }: { itemId: string }) {
  const face = screens[itemId];
  if (face)
    return (
      <Suspense fallback={null}>
        <ScreenPicture display={itemId.startsWith("tv") ? "tv" : "computer"} face={face} />
      </Suspense>
    );
  if (timers[itemId]) return <Countdown itemId={itemId} />;
  if (itemId === "pcrgb" || itemId === "mesincuci") return <Spin washer={itemId === "mesincuci"} />;
  return indicator[itemId] ? <Status itemId={itemId} /> : null;
}
