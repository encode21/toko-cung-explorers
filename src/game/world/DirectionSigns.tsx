/** @jsxImportSource @/game/jsx */
import { MOBILE_TABLET } from "../engine/quality";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CulledOutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { fixture, registerFixtures, type Fixture } from "./roadside";
import {
  signLayout,
  type DirectionSign,
  type Ground,
  junctionTurns,
  type Panel,
  type Turn,
} from "./road-signs";

// Paint lettering and arrow together, so the arrow never depends on a font glyph.
function paintPanel(ctx: CanvasRenderingContext2D, { turn, lines, arrowLeft }: Panel) {
  const h = Math.max(256, lines.length * 95 + 66);
  ctx.scale(1, 256 / h);
  const green = ctx.createLinearGradient(0, 0, 0, h);
  green.addColorStop(0, "#00816a");
  green.addColorStop(1, "#005a49");
  ctx.fillStyle = green;
  ctx.fillRect(0, 0, 512, h);
  ctx.strokeStyle = "#f5fff9";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(12, 12, 488, h - 24, 12);
  ctx.stroke();

  const single = lines.length === 1;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  if (turn === "junction") {
    const row = (h - 24) / 3;
    ctx.font = "bold 80px Arial, sans-serif";
    junctionTurns.forEach((dir, i) => {
      const top = 12 + i * row;
      const left = dir === "left";
      if (i) ctx.fillRect(12, top - 2.5, 488, 5);
      ctx.textAlign = left ? "right" : "left";
      ctx.fillText(lines[i]!, left ? 474 : 38, top + row / 2 + 3, 352);
      paintArrow(ctx, left ? 72 : 440, top + row / 2, dir, 0.78);
    });
    return;
  }
  ctx.font = `bold ${single ? 92 : 86}px Arial, sans-serif`;
  ctx.textAlign = "left";
  // Rows below an arrow on the right can use the full board (e.g. Pos Jemplang).
  const widths = lines.map((line) => ctx.measureText(line).width);
  const column = single ? 316 : 324;
  const scale = Math.min(1, ...widths.map((w, i) => (i && !arrowLeft ? 444 : column) / w));
  const start = arrowLeft ? 512 - 34 - column : 34;
  ctx.save();
  ctx.translate(start + (single ? (column - widths[0]! * scale) / 2 : 0), single ? 131 : 82);
  ctx.scale(scale, 1);
  lines.forEach((line, i) => ctx.fillText(line, 0, i * 95));
  ctx.restore();

  paintArrow(ctx, arrowLeft ? 83 : 428, single ? 128 : 83, turn, single ? 1.04 : 1);
}

function paintArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  turn: Turn,
  scale: number,
) {
  ctx.save();
  ctx.translate(x, y);
  if (turn !== "straight") ctx.rotate(turn === "left" ? -Math.PI / 4 : Math.PI / 4);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.lineTo(49, 3);
  ctx.lineTo(18, 3);
  ctx.lineTo(18, 52);
  ctx.lineTo(-18, 52);
  ctx.lineTo(-18, 3);
  ctx.lineTo(-49, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

type Point = (u: number, h: number, depth?: number) => [number, number, number];

// Join short sections of round tube along a quarter circle, then hang the boards
// from the horizontal arm. The base follows the verge even on mountain roads.
function addArm(
  poles: OutdoorPart[],
  pos: Point,
  yaw: number,
  postX: number,
  foot: number,
  top: number,
  span: number,
) {
  const towardRoad = -Math.sign(postX);
  const radius = 0.54;
  let u = postX,
    h = foot;
  function tube(toX: number, toY: number) {
    const dx = toX - u,
      dy = toY - h;
    poles.push({
      p: pos(u + dx / 2, h + dy / 2),
      s: [0.21, Math.hypot(dx, dy) + 0.035, 0.21],
      ry: yaw,
      rz: -Math.atan2(dx, dy),
      color: "#acb9c2",
    });
    u = toX;
    h = toY;
  }
  tube(postX, top - radius);
  for (let i = 1; i <= 5; i++) {
    const angle = (i * Math.PI) / 10;
    tube(
      postX + towardRoad * radius * (1 - Math.cos(angle)),
      top - radius + radius * Math.sin(angle),
    );
  }
  tube(towardRoad * (span / 2 - 0.32), top);
  poles.push(
    { p: pos(postX, foot + 0.24), s: [0.43, 0.52, 0.43], color: "#48545e" },
    { p: pos(postX, foot + 0.51), s: [0.34, 0.1, 0.34], color: "#8797a0" },
  );
  for (let i = 0; i < 5; i++)
    poles.push({
      p: pos(postX, foot + 0.66 + i * 0.2),
      s: [0.25, 0.2, 0.25],
      color: i % 2 ? "#f6bf38" : "#2d3941",
    });
}

function buildSigns(sites: readonly DirectionSign[], ground?: Ground) {
  // Share repeat destinations and keep the atlas within 2048² on mobile.
  const tiles = new Map<string, { index: number; panel: Panel }>();
  const layouts = sites.map((site) => {
    const layout = signLayout(site, ground);
    const panels = layout.panels.map((panel) => {
      const key = JSON.stringify(panel);
      if (!tiles.has(key)) tiles.set(key, { index: tiles.size, panel });
      return tiles.get(key)!.index;
    });
    return { ...layout, yaw: site.yaw, postX: site.postX, panels };
  });
  const canvas = document.createElement("canvas");
  const cols = Math.ceil(Math.sqrt(tiles.size / 2));
  const rows = Math.ceil(tiles.size / cols);
  const tileHeight = Math.min(256, Math.floor(2048 / rows), Math.floor(1024 / cols));
  const tileWidth = tileHeight * 2;
  canvas.width = cols * tileWidth;
  canvas.height = rows * tileHeight;
  const ctx = canvas.getContext("2d")!;
  for (const { index, panel } of tiles.values()) {
    ctx.save();
    ctx.translate((index % cols) * tileWidth, Math.floor(index / cols) * tileHeight);
    ctx.scale(tileWidth / 512, tileHeight / 256);
    paintPanel(ctx, panel);
    ctx.restore();
  }
  const frames: OutdoorPart[] = [],
    poles: OutdoorPart[] = [];
  const panels: THREE.PlaneGeometry[] = [];
  const posts: Fixture[] = [];

  for (const layout of layouts) {
    const { yaw, postX, width, height, y, top, offset, pos } = layout;
    if (postX !== null) {
      const [px, , pz] = pos(postX, 0);
      const foot = ground?.(px, pz) ?? 0;
      posts.push({ ...fixture("lamp", px, foot, pz, 0.16), rooted: true });
      addArm(poles, pos, yaw, postX, foot, top, width + 2 * offset);
    }
    if (offset)
      poles.push({ p: pos(0, y, 0.13), s: [0.21, height + 0.12, 0.21], color: "#c0ccd2" });
    for (const sign of [-1, 1]) {
      const h = y + sign * height * 0.31;
      frames.push({
        p: pos(0, h, 0.13),
        s: [width * 0.8 + 2 * offset, 0.095, 0.11],
        color: "#89989f",
        ry: yaw,
      });
      if (offset) poles.push({ p: pos(0, h, 0.13), s: [0.26, 0.12, 0.26], color: "#677682" });
    }
    layout.panels.forEach((index, i) => {
      const center = i === 0 ? -offset : offset;
      if (postX !== null) {
        for (const side of [-1, 1])
          frames.push({
            p: pos(center + side * width * 0.32, (top + y) / 2, 0.065),
            s: [0.09, top - y, 0.15],
            ry: yaw,
            color: "#46555f",
          });
      }
      const col = index % cols,
        row = Math.floor(index / cols);
      frames.push({
        p: pos(center, y, 0.24),
        s: [width + 0.055, height + 0.055, 0.13],
        color: "#b8c5ca",
        ry: yaw,
      });
      const face = new THREE.PlaneGeometry(width, height);
      const uv = face.getAttribute("uv");
      // Inset the UVs to keep neighbouring panels out of the mipmapped border.
      for (let k = 0; k < uv.count; k++) {
        uv.setXY(
          k,
          (col * 512 + 3 + uv.getX(k) * 506) / (cols * 512),
          1 - (row * 256 + 3 + (1 - uv.getY(k)) * 250) / (rows * 256),
        );
      }
      face.rotateY(yaw).translate(...pos(center, y, 0.31));
      panels.push(face);
    });
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { frames, poles, posts, map, geometry: mergeGeometries(panels)! };
}

// One atlas and three draws per cluster, including the hardware and solid backs.
export function DirectionSigns({
  sites,
  ground,
  solid = false,
}: {
  sites: readonly DirectionSign[];
  ground?: Ground;
  /** Posts stop vehicles and walkers. */
  solid?: boolean;
}) {
  const signs = useMemo(() => buildSigns(sites, ground), [sites, ground]);
  useEffect(() => (solid ? registerFixtures(signs.posts) : undefined), [solid, signs]);
  useEffect(
    () => () => {
      signs.map.dispose();
      signs.geometry.dispose();
    },
    [signs],
  );
  return (
    <group name="Rambu petunjuk jalan">
      <CulledOutdoorBatch items={signs.poles} shape="round" shadows={false} />
      <CulledOutdoorBatch
        items={signs.frames}
        shape={MOBILE_TABLET ? "box" : "bevel"}
        shadows={false}
      />
      <mesh geometry={signs.geometry}>
        <meshBasicMaterial map={signs.map} toneMapped={false} />
      </mesh>
    </group>
  );
}
