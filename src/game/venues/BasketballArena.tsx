/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { BasketballHall } from "./BasketballHall";
import { basketballTime } from "./basketball-motion";
import { useSports } from "./sports";
import { MatchView } from "./MatchView";
import type { Site } from "./layout";
import { slab } from "./parts";

const navy = "#162036",
  orange = "#f36328",
  white = "#fffefd",
  blue = "#244d9f";
const hoopZ = 12.425;
const ends = [-1, 1];

// Paint once in court-local metres so lines, planks and decals share a single draw call.
function floorTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(64, 64);
  ctx.translate(10, 16);
  ctx.fillStyle = navy;
  ctx.fillRect(-10, -16, 20, 32);
  const circle = (x: number, z: number, r: number, fill?: string, from = 0, to = Math.PI * 2) => {
    ctx.beginPath();
    ctx.arc(x, z, r, from, to);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.stroke();
  };
  const planks = ["#dbb47f", "#dec08f", "#e7c99c", "#e4c497", "#eacc9d", "#e4c394", "#e1be8c"];
  let seed = 481;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-7.5, -14, 15, 28);
  ctx.clip();
  ctx.fillStyle = "#b19265";
  ctx.fillRect(-7.5, -14, 15, 28);
  for (let i = 0; i < 100; i++) {
    const x = -7.5 + i * 0.15;
    for (let z = -16 - rand() * 2; z < 14;) {
      const length = 1.3 + rand() * 1.9;
      ctx.fillStyle = planks[Math.floor(rand() * planks.length)]!;
      ctx.fillRect(x, z, 0.149, length - 0.006);
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = j % 2 ? "#ffeeda50" : "#ae6f421c";
        ctx.fillRect(
          x + rand() * 0.138,
          z + rand() * length * 0.34,
          0.008 + rand() * 0.008,
          rand() * length * 0.6,
        );
      }
      z += length;
    }
  }
  // Warm pools under the bright central rows, fading toward the stands.
  const light = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
  light.addColorStop(0, "#fffacf5a");
  light.addColorStop(0.64, "#fff6d327");
  light.addColorStop(1, "#93623326");
  ctx.fillStyle = light;
  ctx.fillRect(-7.5, -14, 15, 28);
  for (const x of [-5, 5]) {
    for (let z = -13; z < 14; z += 2.6) {
      ctx.save();
      ctx.translate(x, z);
      ctx.scale(0.58, 1.45);
      const reflection = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.4);
      reflection.addColorStop(0, "#fffef158");
      reflection.addColorStop(1, "#fffef100");
      ctx.fillStyle = reflection;
      ctx.fillRect(-1.5, -1.5, 3, 3);
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.strokeStyle = white;
  ctx.lineWidth = 0.085;
  ctx.strokeRect(-7.5, -14, 15, 28);
  ctx.fillStyle = white;
  ctx.fillRect(-7.5, -0.04, 15, 0.08);
  for (const team of [blue, orange]) {
    ctx.fillStyle = "#ae601f2a";
    ctx.fillRect(-2.45, -14, 4.9, 5.8);
    ctx.strokeRect(-2.45, -14, 4.9, 5.8);
    circle(0, -8.2, 1.8);
    circle(0, -hoopZ, 1.25, undefined, 0, Math.PI);
    // Distinguish the three-point line players must clear on a turnover.
    ctx.save();
    ctx.strokeStyle = "#274675";
    ctx.fillStyle = "#274675";
    ctx.lineWidth = 0.106;
    const angle = Math.acos(6.6 / 6.75);
    circle(0, -hoopZ, 6.75, undefined, angle, Math.PI - angle);
    for (const sign of ends)
      ctx.fillRect(sign * 6.6 - 0.053, -14, 0.106, 14 - hoopZ + 6.75 * Math.sin(angle));
    ctx.restore();
    for (const sign of ends) {
      ctx.fillStyle = white;
      for (let i = 0; i < 4; i++) ctx.fillRect(sign * 2.45, -12 + i * 0.9, sign * 0.23, 0.085);
      ctx.fillStyle = team;
      ctx.fillRect(sign * 7.8, -14, sign * 0.15, 14);
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.translate(sign * (3.9 + 0.5 * i), -15);
        ctx.transform(1, 0, sign * -0.45, 1, 0, 0);
        ctx.fillRect(0, -0.38, 0.32, 0.76);
        ctx.restore();
      }
    }
    ctx.fillStyle = white;
    ctx.textAlign = "center";
    ctx.font = "900 0.63px sans-serif";
    ctx.fillText("HALL BASKET", -2.37, -14.85, 3.9);
    ctx.fillText("G B K", 2.3, -14.85);
    // Bake the soft shadow under each padded base into the surrounding floor.
    const shade = ctx.createRadialGradient(0, -15.68, 0.35, 0, -15.68, 1.75);
    shade.addColorStop(0, "#020617d6");
    shade.addColorStop(1, "#02061700");
    ctx.fillStyle = shade;
    ctx.fillRect(-2, -16, 4, 2.2);
    ctx.rotate(Math.PI);
  }
  circle(0, 0, 1.84, navy);
  circle(0, 0, 1.56, blue);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.64 : 1.33;
    ctx.lineTo(Math.sin((i * Math.PI) / 5) * r, -Math.cos((i * Math.PI) / 5) * r);
  }
  ctx.fillStyle = orange;
  ctx.fill();
  ctx.stroke();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function rimNet() {
  const points = [];
  for (let i = 0; i < 12; i++) {
    for (const dir of ends) {
      for (let j = 0; j < 4; j++) {
        for (const n of [j, j + 1]) {
          const angle = ((i + (dir * n) / 2) * Math.PI) / 6;
          const r = 0.26 - Math.min(3, n) * 0.03;
          points.push(Math.cos(angle) * r, -0.12 * n, Math.sin(angle) * r);
        }
      }
    }
  }
  return new Float32Array(points);
}
const net = rimNet();
function Hoop({ clock }: { clock: string }) {
  const structure = useMemo(() => {
    const bars = [
      slab([0, 0.19, -3.42], [1.24, 0.33, 1.94], navy),
      slab([0, 0.84, -3.38], [1.12, 1.47, 1.74], blue),
      { ...slab([0, 1.11, -2.69], [1.14, 2.17, 0.52], blue), rx: -0.16 },
      slab([0, 3.04, -0.32], [0.18, 0.08, 0.22], orange),
      slab([0, 4.45, -0.49], [0.09, 0.72, 0.09], navy),
      slab([0, 4.65, -0.46], [0.97, 0.7, 0.2], "#161724"),
      slab([0, 4.65, -0.35], [0.88, 0.6, 0.04], "#090b10"),
    ];
    for (const s of ends) {
      bars.push(
        { ...slab([0.38 * s, 2.35, -2.83], [0.14, 2.78, 0.16], white), rx: 0.48 },
        { ...slab([0.38 * s, 2.34, -3.03], [0.12, 2.65, 0.12], white), rx: 0.22 },
        slab([0.38 * s, 3.52, -1.4], [0.15, 0.2, 1.91], white),
        { ...slab([0.38 * s, 3.17, -1.83], [0.095, 0.1, 1.41], white), rx: -0.55 },
        slab([s * 1.07, 3.56, -0.45], [0.07, 1.41, 0.15], navy),
        slab([0, 3.56 + s * 0.67, -0.45], [2.15, 0.08, 0.15], navy),
        slab([s * 0.98, 3.56, -0.4], [0.046, 1.17, 0.035], white),
        slab([0, 3.56 + s * 0.57, -0.4], [2, 0.046, 0.035], white),
        slab([s * 0.35, 3.32, -0.4], [0.055, 0.55, 0.05], white),
        slab([0, 3.32 + s * 0.25, -0.4], [0.73, 0.055, 0.05], white),
      );
    }
    return bars;
  }, []);
  return (
    <>
      <OutdoorBatch items={structure} shadows={false} />
      <mesh position={[0, 3.56, -0.46]}>
        <boxGeometry args={[2.15, 1.32, 0.05]} />
        <meshStandardMaterial
          color="#a4d5e6"
          roughness={0.24}
          transparent
          opacity={0.38}
          depthWrite={false}
        />
      </mesh>
      <Text position={[0, 4.65, -0.32]} fontSize={0.49} fontWeight={800} color="#ff4830">
        {clock}
      </Text>
      <Text
        position={[0, 1.1, -2.4]}
        rotation-x={-0.16}
        color="#fff9eb"
        fontWeight={800}
        fontSize={0.27}
      >
        GBK
      </Text>
      <mesh position-y={3.05} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.27, 0.032, 8, 36]} />
        <meshStandardMaterial color="#f6400c" />
      </mesh>
      <lineSegments position-y={3.05}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[net, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="white" />
      </lineSegments>
    </>
  );
}

function digits(n: number) {
  return String(n).padStart(2, "0");
}

// Both ends share this display. Redraw only for a clock or score change.
function useBoard() {
  const blueScore = useSports((s) => s.matches[0]?.score[0] ?? 0);
  const redScore = useSports((s) => s.matches[0]?.score[1] ?? 0);
  const time = useSports((s) => basketballTime(s.matches[0]?.seconds ?? 180));
  const clock = useSports((s) => {
    const m = s.matches[0];
    return m?.phase === "finished" ? "00" : digits(Math.ceil((m?.basket?.clock ?? 720) / 30));
  });
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 320;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => {
    const c = (map.image as HTMLCanvasElement).getContext("2d")!;
    c.fillStyle = "#080e1e";
    c.fillRect(0, 0, 768, 320);
    c.textAlign = "center";
    c.fillStyle = "#152444";
    c.fillRect(0, 0, 768, 54);
    c.font = "900 30px sans-serif";
    c.fillStyle = "#ecf4fc";
    c.fillText("HALL BASKET  •  GBK", 384, 38);
    for (const [i, score] of [blueScore, redScore].entries()) {
      const x = i ? 633 : 135;
      c.fillStyle = i ? "#ff624b" : "#50baff";
      c.fillRect(x - 100, 70, 200, 6);
      c.font = "900 38px sans-serif";
      c.fillText(i ? "MERAH" : "BIRU", x, 120);
      c.font = "bold 132px monospace";
      c.fillStyle = "#fff0ad";
      c.fillText(digits(score), x, 252);
    }
    c.font = "bold 90px monospace";
    c.fillStyle = "#ff4932";
    c.fillText(time, 384, 165);
    c.fillStyle = "#b8cef5";
    c.font = "700 31px sans-serif";
    c.fillText("3 × 3   /   11 POIN", 384, 236);
    c.fillStyle = "#293556";
    c.fillRect(28, 282, 712, 3);
    map.needsUpdate = true;
  }, [map, time, blueScore, redScore]);
  return { clock, map };
}

export function BasketballArena({ site }: { site: Site }) {
  const surface = useMemo(floorTexture, []);
  useEffect(() => () => surface.dispose(), [surface]);
  const field = site.fields[0]!;
  const { clock, map } = useBoard();
  return (
    <>
      <BasketballHall site={site} />
      <RigidBody type="fixed" colliders={false}>
        {ends.map((s) => (
          <CuboidCollider
            key={s}
            position={[0, 1.1, field.z + s * (hoopZ + 3.34)]}
            args={[0.6, 1.1, 0.97]}
          />
        ))}
      </RigidBody>
      {ends.map((s) => (
        <group key={s} rotation-y={s === 1 ? Math.PI : 0}>
          <group position={[11.25, 5.5, -site.depth / 2 + 0.66]}>
            <mesh>
              <boxGeometry args={[8.86, 3.85, 0.45]} />
              <meshStandardMaterial color="#252936" />
            </mesh>
            <mesh position-z={0.235}>
              <planeGeometry args={[8.6, 3.58]} />
              <meshBasicMaterial map={map} toneMapped={false} />
            </mesh>
          </group>
          <group position={[-11.45, 5.46, -site.depth / 2 + 0.54]}>
            <mesh>
              <boxGeometry args={[12.7, 3.56, 0.22]} />
              <meshStandardMaterial color={navy} />
            </mesh>
            <Text position={[0, 0.34, 0.13]} fontSize={1.0} fontWeight={800} color={white}>
              HALL BASKET GBK
            </Text>
            <Text position={[0, -0.76, 0.13]} fontSize={0.47} letterSpacing={0.28} color="#67defe">
              SENAYAN • JAKARTA
            </Text>
          </group>
        </group>
      ))}
      <group position={[field.x, 0, field.z]}>
        <mesh position-y={0.045} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[20, 32]} />
          <meshStandardMaterial map={surface} roughness={0.44} />
        </mesh>
        {ends.map((s) => (
          <group key={s} position-z={s * hoopZ} rotation-y={s === 1 ? Math.PI : 0}>
            <Hoop clock={clock} />
          </group>
        ))}
        <MatchView site={site} court={0} />
      </group>
    </>
  );
}
