/** @jsxImportSource @/game/jsx */
import type { ReactNode } from "react";
import type { BarnPartId } from "./model";

type Vec = [number, number, number];
type Shape = {
  k: "box" | "tube" | "ring" | "disc";
  /** box: size. tube: radius, length. ring: radius, thickness. disc: radius, thickness. */
  a: number[];
  p?: Vec;
  r?: Vec;
  c: string;
  metal?: number;
};
const Q = Math.PI / 2;
const spokes = (n: number, length: number, c: string): Shape[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return {
      k: "box",
      a: [0.07, length, 0.05],
      p: [(-Math.sin(a) * length) / 2, (Math.cos(a) * length) / 2, 0],
      r: [0, 0, a],
      c,
      metal: 0.6,
    };
  });

// Slightly larger than life so each part reads from a few metres away.
const MODELS: Record<BarnPartId, { at: Vec; tilt: Vec; shapes: Shape[] }> = {
  kunci: {
    at: [0, 0.07, 0],
    tilt: [-Q, 0, 0.5],
    shapes: [
      { k: "ring", a: [0.13, 0.035], c: "#c98f3c", metal: 0.6 },
      { k: "box", a: [0.07, 0.42, 0.04], p: [0, -0.34, 0], c: "#b47b33", metal: 0.6 },
      { k: "box", a: [0.12, 0.05, 0.04], p: [0.08, -0.5, 0], c: "#b47b33", metal: 0.6 },
      { k: "box", a: [0.09, 0.05, 0.04], p: [0.07, -0.4, 0], c: "#b47b33", metal: 0.6 },
    ],
  },
  setir: {
    at: [0, 0.32, 0],
    tilt: [-0.45, 0.4, 0],
    shapes: [
      { k: "ring", a: [0.29, 0.04], c: "#25272c" },
      ...spokes(3, 0.28, "#b9bec6"),
      { k: "disc", a: [0.08, 0.08], r: [Q, 0, 0], c: "#d33b34" },
    ],
  },
  aki: {
    at: [0, 0.2, 0],
    tilt: [0, 0.5, 0],
    shapes: [
      { k: "box", a: [0.56, 0.36, 0.32], c: "#2c3138" },
      { k: "box", a: [0.58, 0.05, 0.34], p: [0, 0.19, 0], c: "#4a525c" },
      { k: "box", a: [0.36, 0.17, 0.33], p: [0, -0.02, 0], c: "#e8b93b" },
      { k: "disc", a: [0.045, 0.1], p: [-0.19, 0.25, 0], c: "#d33b34" },
      { k: "disc", a: [0.045, 0.1], p: [0.19, 0.25, 0], c: "#3f7fc4" },
    ],
  },
  emblem: {
    at: [0, 0.27, 0],
    tilt: [-0.35, 0.3, 0],
    shapes: [
      { k: "disc", a: [0.26, 0.05], r: [Q, 0, 0], c: "#1c1f2b" },
      { k: "ring", a: [0.25, 0.035], c: "#e2b24a", metal: 0.6 },
      { k: "disc", a: [0.15, 0.03], p: [0.05, 0.04, 0.03], r: [Q, 0, 0], c: "#f3d479", metal: 0.5 },
      { k: "disc", a: [0.14, 0.03], p: [0.09, 0.07, 0.045], r: [Q, 0, 0], c: "#1c1f2b" },
    ],
  },
  velg: {
    at: [0, 0.36, 0],
    tilt: [-0.3, 0.35, 0],
    shapes: [
      { k: "ring", a: [0.3, 0.07], c: "#d8dce2", metal: 0.6 },
      { k: "disc", a: [0.29, 0.05], p: [0, 0, -0.05], r: [Q, 0, 0], c: "#3a3e46" },
      ...spokes(5, 0.3, "#d8dce2"),
      { k: "disc", a: [0.07, 0.1], r: [Q, 0, 0], c: "#b48a3a", metal: 0.6 },
    ],
  },
  turbo: {
    at: [0, 0.29, 0],
    tilt: [0, 0.5, 0],
    shapes: [
      { k: "ring", a: [0.18, 0.1], c: "#b8bdc4", metal: 0.6 },
      { k: "disc", a: [0.12, 0.2], r: [Q, 0, 0], c: "#52575f", metal: 0.5 },
      { k: "tube", a: [0.09, 0.34], p: [0.27, 0.14, 0], c: "#b8bdc4", metal: 0.6 },
      { k: "ring", a: [0.14, 0.07], p: [0, 0, -0.22], c: "#8a5a3f", metal: 0.5 },
      { k: "disc", a: [0.1, 0.12], p: [0, 0, 0.12], r: [Q, 0, 0], c: "#2f4f86" },
    ],
  },
  knalpot: {
    at: [0, 0.16, 0],
    tilt: [0, 0.6, Q],
    shapes: [
      { k: "tube", a: [0.14, 0.66], c: "#aeb3bd", metal: 0.6 },
      { k: "tube", a: [0.055, 0.5], p: [0, -0.5, 0], c: "#8d7f78", metal: 0.6 },
      { k: "tube", a: [0.1, 0.2], p: [0, 0.4, 0], c: "#5e78c9", metal: 0.6 },
      { k: "tube", a: [0.075, 0.21], p: [0, 0.402, 0], c: "#1f2126" },
    ],
  },
};

function geometry({ k, a }: Shape): ReactNode {
  if (k === "box") return <boxGeometry args={[a[0]!, a[1]!, a[2]!]} />;
  if (k === "ring") return <torusGeometry args={[a[0]!, a[1]!, 8, 22]} />;
  return <cylinderGeometry args={[a[0]!, a[0]!, a[1]!, 18]} />;
}

export function PartModel({ id }: { id: BarnPartId }) {
  const { at, tilt, shapes } = MODELS[id];
  return (
    <group position={at} rotation={tilt}>
      {shapes.map((s, i) => (
        <mesh key={i} position={s.p ?? [0, 0, 0]} rotation={s.r ?? [0, 0, 0]}>
          {geometry(s)}
          <meshStandardMaterial color={s.c} metalness={s.metal ?? 0.1} roughness={0.42} />
        </mesh>
      ))}
    </group>
  );
}
