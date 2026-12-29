/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { useMemo, useState } from "react";
import * as THREE from "three";

type Measured = THREE.Mesh & { textRenderInfo?: { blockBounds: ArrayLike<number> } };
const FRAME = 0.06;

/**
 * A physical, auto-sized sign (plang) so no label floats in the air.
 * - wall: board flat on a facade, `position` = board centre on the wall surface, +z faces out.
 * - post: free-standing on posts, `position` = ground point under the board centre.
 * - hanging: board hung from two rods, `position` = board centre (rods go up to the canopy).
 */
export function Plang({
  text,
  sub,
  position,
  rotationY = 0,
  mode = "wall",
  board = "#24533c",
  frameColor,
  textColor = "#fff1d4",
  subColor,
  size = 0.3,
  width,
  twoSided = false,
  withCollider = false,
  neon = false,
}: {
  text: string;
  sub?: string;
  position: [number, number, number];
  rotationY?: number;
  mode?: "wall" | "post" | "hanging";
  board?: string;
  frameColor?: string;
  textColor?: string;
  subColor?: string;
  /** Font size of the main line. */
  size?: number;
  /** Fixed board width. Long names scale to fit on one line. */
  width?: number;
  twoSided?: boolean;
  /** Post mode only: solid posts. */
  withCollider?: boolean;
  /** Unlit glowing text (neon). */
  neon?: boolean;
}) {
  const [tw, setTw] = useState(0);
  const [sw, setSw] = useState(0);
  const measure = (set: (w: number) => void) => (mesh: Measured) => {
    const b = mesh.textRenderInfo?.blockBounds;
    if (b) set(b[2]! - b[0]!);
  };
  const subSize = size * 0.55;
  const w = width ?? Math.max(tw, sw) + size * 1.1;
  const h = size * 1.5 + (sub ? subSize * 1.5 : 0);
  const depth = mode === "wall" ? 0.05 : 0.1;
  const baseY = mode === "post" ? 1 + size * 1.5 : 0;
  const cy = baseY + (mode === "post" ? h / 2 : 0);
  const mainY = sub ? h / 2 - size * 0.8 : 0;
  const frame = frameColor ?? `#${new THREE.Color(board).offsetHSL(0, 0, 0.12).getHexString()}`;
  const textArea = w - size * 1.1;
  const mainScale = width && tw > textArea ? textArea / tw : 1;
  const subScale = width && sw > textArea ? textArea / sw : 1;
  const faces = twoSided && mode !== "wall" ? [0, Math.PI] : [0];
  const postX = w > 1.8 ? w / 2 - 0.15 : 0;
  const postXs = postX ? [-postX, postX] : [0];
  const z0 = mode === "wall" ? depth / 2 : 0;
  const parts = useMemo(() => {
    const boxes: OutdoorPart[] = [{ p: [0, cy, z0], s: [w, h, depth], color: board }];
    for (const side of [-1, 1]) {
      boxes.push(
        { p: [0, (side * h) / 2 + cy, z0], s: [w + FRAME, FRAME, depth + 0.03], color: frame },
        { p: [(side * w) / 2, cy, z0], s: [FRAME, h, depth + 0.03], color: frame },
      );
    }
    if (mode === "post") {
      const height = cy - h / 2;
      for (const x of postX ? [-postX, postX] : [0]) {
        boxes.push(
          {
            p: [x, height / 2 + 0.05, -depth / 2 - 0.06],
            s: [0.12, height + 0.1, 0.12],
            color: "#6b4a2f",
          },
          { p: [x, 0.06, -depth / 2 - 0.06], s: [0.3, 0.12, 0.3], color: "#b8a888" },
        );
      }
    }
    return boxes;
  }, [board, cy, depth, frame, h, mode, postX, w, z0]);
  return (
    <group position={position} rotation-y={rotationY}>
      <OutdoorBatch items={parts} shadows={false} castShadow />
      <group position={[0, cy, z0]}>
        {faces.map((ry) => (
          <group key={ry} rotation-y={ry}>
            <Text
              position={[0, mainY, depth / 2 + 0.016]}
              scale={mainScale}
              fontSize={size}
              fontWeight={700}
              color={textColor}
              anchorX="center"
              anchorY="middle"
              maxWidth={9}
              whiteSpace={width ? "nowrap" : "normal"}
              textAlign="center"
              onSync={measure(setTw)}
            >
              {text}
              {neon && <meshBasicMaterial color={textColor} toneMapped={false} />}
            </Text>
            {sub && (
              <Text
                position={[0, -h / 2 + subSize * 1.0, depth / 2 + 0.016]}
                scale={subScale}
                fontSize={subSize}
                fontWeight={700}
                color={subColor ?? textColor}
                anchorX="center"
                anchorY="middle"
                maxWidth={9}
                whiteSpace={width ? "nowrap" : "normal"}
                textAlign="center"
                onSync={measure(setSw)}
              >
                {sub}
              </Text>
            )}
          </group>
        ))}
        {mode === "hanging" &&
          [-1, 1].map((s) => (
            <mesh key={s} position={[s * (w / 2 - 0.12), h / 2 + 0.2, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 0.4, 6]} />
              <meshStandardMaterial color="#3a3a3a" metalness={0.6} roughness={0.5} />
            </mesh>
          ))}
      </group>
      {mode === "post" && withCollider && (
        <RigidBody type="fixed" colliders={false}>
          {postXs.map((x) => (
            <CuboidCollider
              key={x}
              args={[0.15, (cy - h / 2) / 2 + 0.1, 0.15]}
              position={[x, (cy - h / 2) / 2 + 0.1, -depth / 2 - 0.06]}
            />
          ))}
        </RigidBody>
      )}
    </group>
  );
}
