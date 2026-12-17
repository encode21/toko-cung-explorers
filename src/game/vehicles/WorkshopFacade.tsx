/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CanvasTexture, MeshBasicMaterial, Path, Shape, SRGBColorSpace } from "three";
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import type { Vec3 } from "@/game/world/layout";
import type { BuildingLot } from "@/game/world/outdoor-layout";
import { OutdoorBatch } from "@/game/world/OutdoorBatch";
import { workshopEquipment } from "./workshop-equipment";

const ink = "#172832",
  steel = "#374e59",
  silver = "#dce5e4",
  orange = "#ff8524";
const illuminated = new MeshBasicMaterial({ toneMapped: false });

function workshopParts({ width, depth, height }: BuildingLot) {
  const front = depth / 2,
    half = width / 2;
  const parts = workshopEquipment(front);
  const box = (p: Vec3, s: Vec3, color: string, extra: Partial<AssetPart> = {}) =>
    parts.push({ p, s, color, shape: "box", finish: "metal", ...extra });

  // A clear drive-in bay with a short ramp to the city's lowered curb.
  box([0, -0.054, 0], [width, 0.3, depth], "#859294", { finish: "concrete" });
  box([0, 0.042, front + 0.5], [4.9, 0.06, 1.02], "#838c8b", { rx: 0.046 });
  box([0, 2, -front + 0.08], [width, 4, 0.16], "#c5d4d4");
  box([0, 0.48, -front + 0.18], [width, 0.8, 0.06], steel);
  box([0, 1.06, -front + 0.18], [width, 0.16, 0.06], orange);
  box([0, 4.04, 0], [width, 0.15, depth], "#a4afb3");
  box([0, 0.1, 0], [3.12, 0.01, depth], "#43565c");
  for (const side of [-1, 1]) {
    box([1.46 * side, 0.109, 0], [0.085, 0.01, depth], "#ffc14d");
    box([0.89 * side, 0.108, 0], [0.44, 0.01, depth], "#263238");
    box([(half - 0.1) * side, 2, 0], [0.2, 4, depth], steel);
    box([(half - 0.21) * side, 2.46, 0], [0.03, 3, depth], "#c0cecf");
    // Recessed equipment displays with steel transoms and a pale blue shopfront.
    const x = 3.84 * side;
    box([x, 0.24, front - 0.05], [2.52, 0.48, 0.27], ink);
    box([x, 0.5, front + 0.04], [2.49, 0.06, 0.32], silver);
    box([x, 3.36, front + 0.01], [2.37, 0.072, 0.11], steel);
    box([x, 3.65, front + 0.01], [0.055, 0.56, 0.1], steel);
    box([x, 3.91, front], [2.52, 0.14, 0.22], ink);
    box([(half - 0.14) * side, 2, front], [0.28, 4, 0.34], silver);
    box([(half - 0.14) * side, 0.35, front], [0.31, 0.7, 0.36], ink);
    // The portal stays clear of the wings and the car's automatic path.
    const post = side * 2.46;
    box([post, 2.04, front], [0.44, 4.08, 0.44], ink);
    box([post, 2.05, front + 0.24], [0.34, 3.85, 0.14], orange);
    box([post, 3.21, front + 0.33], [0.23, 0.81, 0.08], ink);
    box([post, 0.66, front + 0.26], [0.41, 1.28, 0.17], ink);
    for (let i = 0; i < 4; i++)
      box([post, 0.26 + i * 0.28, front + 0.35], [0.382, 0.12, 0.025], "#ffb629", {
        rz: side * 0.48,
      });
    box([post, 1.33, front + 0.25], [0.41, 0.065, 0.22], silver);
    for (const y of [1.04, 3.76, 4.35])
      box([side * (half + 0.01), y, 0], [0.055, 0.11, depth], y === 1.04 ? orange : ink);
  }

  // Deep canopy, standing seams and an asymmetric mast for the raised spanner.
  box([0, (height + 4) / 2, 0], [width, height - 4, depth], ink);
  box([0, height, 0], [width + 0.2, 0.14, depth + 0.24], silver);
  box([0, 4.15, front + 0.29], [width + 0.28, 0.34, 1.3], ink);
  box([0, 4.28, front + 0.93], [width + 0.29, 0.105, 0.052], orange);
  box([0, 4.02, front + 0.93], [width + 0.28, 0.063, 0.05], silver);
  for (let x = -half + 0.08; x < half; x += 0.19)
    box([x, (height + 4.32) / 2, front + 0.03], [0.06, height - 4.32, 0.08], steel);
  box([1.28, 5.36, front + 0.145], [7.26, 1.82, 0.21], steel);
  box([-3.78, 5.84, front - 0.61], [2.55, 3.1, 1.98], ink);
  box([-3.78, 5.86, front + 0.4], [2.56, 2.98, 0.16], orange);
  box([-3.78, 7.39, front - 0.61], [2.72, 0.13, 2.28], silver);
  box([-3.78, 5.86, front + 0.44], [2.24, 0.16, 2.24], ink, { shape: "cylinder", rx: Math.PI / 2 });
  box([-3.78, 5.86, front + 0.536], [2.02, 2.02, 0.35], silver, { shape: "rim" });
  // Stepped skylight visible down the street, distinct from the round showroom tower.
  box([1.16, height + 0.34, -0.45], [6.77, 0.75, 2.5], steel);
  for (let i = 0; i < 7; i++)
    box([-1.67 + i * 0.94, height + 0.34, 0.82], [0.86, 0.56, 0.07], "#789bad", {
      finish: "glass",
    });
  box([1.16, height + 0.76, -0.45], [7.02, 0.13, 2.75], ink);
  return parts;
}

const wrench = new Shape();
wrench.moveTo(-0.105, -0.43);
wrench.lineTo(-0.105, 0.29);
wrench.bezierCurveTo(-0.39, 0.42, -0.35, 0.77, -0.15, 0.86);
wrench.lineTo(-0.15, 0.56);
wrench.lineTo(0, 0.46);
wrench.lineTo(0.15, 0.56);
wrench.lineTo(0.15, 0.86);
wrench.bezierCurveTo(0.35, 0.77, 0.39, 0.42, 0.105, 0.29);
wrench.lineTo(0.105, -0.43);
wrench.absarc(0, -0.63, 0.226, 1.09, Math.PI - 1.09, true);
wrench.closePath();
const socket = new Path();
socket.absarc(0, -0.63, 0.105, 0, Math.PI * 2);
wrench.holes.push(socket);

function WorkshopSign({ front }: { front: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, 1024, 256);
    ctx.textAlign = "center";
    ctx.font = "italic 900 121px system-ui, sans-serif";
    ctx.fillStyle = "#fff7df";
    ctx.fillText("BENGKEL JAYA", 506, 132, 932);
    ctx.fillStyle = "#ffaf40";
    ctx.font = "800 48px system-ui, sans-serif";
    ctx.fillText("SERVIS MOBIL & MOTOR", 512, 211, 718);
    for (const x of [58, 840]) ctx.fillRect(x, 190, 126, 7);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <>
      <mesh position={[1.28, 5.36, front + 0.26]}>
        <planeGeometry args={[7.14, 1.73]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh
        name="Bengkel Jaya Wrench"
        position={[-3.78, 5.84, front + 0.57]}
        rotation-z={-0.73}
        castShadow
      >
        <extrudeGeometry
          args={[
            wrench,
            { depth: 0.11, bevelSize: 0.028, bevelThickness: 0.028, bevelSegments: 2 },
          ]}
        />
        <meshStandardMaterial
          color="#fbf9e5"
          emissive="#fff2cd"
          emissiveIntensity={0.45}
          roughness={0.32}
          metalness={0.32}
        />
      </mesh>
    </>
  );
}

export function WorkshopFacade({ lot }: { lot: BuildingLot }) {
  const front = lot.depth / 2;
  const parts = useMemo(() => workshopParts(lot), [lot]);
  const strips = useMemo(
    () =>
      [-3.84, 0, 3.84].flatMap((x) => [
        {
          p: [x, 3.957, front + 0.66] as Vec3,
          s: [x ? 2.04 : 4.28, 0.05, 0.14] as Vec3,
          color: "#fff4d5",
        },
        { p: [x, 3.91, 0.28] as Vec3, s: [0.24, 0.08, 4.85] as Vec3, color: "#fffbe3" },
      ]),
    [front],
  );
  return (
    <group name="WorkshopFacade">
      <StyledBatch items={parts} />
      {[-3.84, 3.84].map((x) => (
        <mesh key={x} position={[x, 2.21, front - 0.06]} renderOrder={3}>
          <planeGeometry args={[2.36, 3.37]} />
          <meshStandardMaterial color="#9dbfcf" transparent opacity={0.2} depthWrite={false} />
        </mesh>
      ))}
      <WorkshopSign front={front} />
      <OutdoorBatch items={strips} material={illuminated} shadows={false} />
    </group>
  );
}
