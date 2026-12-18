/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { HomeRoom } from "./model";

function drawWood(ctx: CanvasRenderingContext2D, walnut: boolean) {
  const { width, height } = ctx.canvas;
  const plankWidth = width / 20;
  const plankLength = height / 5;
  const colors = walnut
    ? ["#9a6448", "#89523d", "#915e43", "#ac7356", "#965b46"]
    : ["#c9a57f", "#d8b58f", "#d0ae85", "#ddbd97", "#d4b48d"];
  ctx.fillStyle = walnut ? "#5a3b30" : "#b39876";
  ctx.fillRect(0, 0, width, height);
  for (let column = 0; column < 20; column++) {
    const x = column * plankWidth;
    for (let row = -1; row < 5; row++) {
      const y = row * plankLength + (column % 3) * (plankLength / 3);
      ctx.fillStyle = colors[(column * 11 + (row + 1) * 7) % colors.length]!;
      ctx.fillRect(x + 1.5, y + 1.5, plankWidth - 2, plankLength - 2);
      ctx.fillStyle = "#fff4d81e";
      ctx.fillRect(x + 3, y + 4, 1.5, plankLength - 9);
      ctx.fillStyle = "#58371922";
      ctx.fillRect(x + 8, y + ((column * 47) % 72), 1, 32 + ((column * 13) % 40));
    }
  }
}

function drawTiles(ctx: CanvasRenderingContext2D, chess: boolean) {
  const tile = ctx.canvas.width / 10;
  ctx.fillStyle = chess ? "#d2c8b9" : "#c7c0b5";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      const x = col * tile,
        y = row * tile;
      ctx.fillStyle = chess
        ? (col + row) % 2
          ? "#353c42"
          : "#f6eeda"
        : (col + row * 2) % 3
          ? "#efece4"
          : "#f4f2eb";
      ctx.fillRect(x + 1, y + 1, tile - 1.8, tile - 1.8);
      if (chess) continue;
      // Broken, angled veins across each stone tile.
      const offset = 0.16 + Math.sin(row * 2 + col * 7) * 0.13;
      for (const width of [5, 1]) {
        ctx.strokeStyle = width === 5 ? "#a0938022" : "#998e7c47";
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i < 31; i++) {
          const t = i / 30;
          const vein =
            offset + t * 0.64 + Math.sin(t * 9 + row) * 0.04 + Math.cos(i * 3 + col) * 0.018;
          ctx.lineTo(x + t * tile, y + vein * tile);
        }
        ctx.stroke();
      }
    }
  }
}

/** Shared 8 m swatch. Plank width and tile size stay constant across house levels. */
export function HomeFloor({ room, flooring }: { room: HomeRoom; flooring: string }) {
  const tiled = flooring === "chess" || flooring === "porcelain";
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext("2d")!;
    if (tiled) drawTiles(ctx, flooring === "chess");
    else drawWood(ctx, flooring === "walnut");
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    result.anisotropy = 4;
    return result;
  }, [tiled, flooring]);
  useEffect(() => () => texture.dispose(), [texture]);
  const { w, d, loft } = room;
  function surface(y: number, depth: number) {
    const u = w / 8,
      v = depth / 8;
    return (
      <mesh position={[0, y, (depth - d) / 2]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[w, depth]}>
          <float32BufferAttribute attach="attributes-uv" args={[[0, v, u, v, 0, 0, u, 0], 2]} />
        </planeGeometry>
        <meshStandardMaterial map={texture} roughness={tiled ? 0.46 : 0.91} />
      </mesh>
    );
  }
  return (
    <>
      {surface(0, d)}
      {loft && surface(loft.y, d / 2 + loft.frontZ)}
    </>
  );
}
