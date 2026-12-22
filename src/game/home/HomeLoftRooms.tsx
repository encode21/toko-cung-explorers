/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CanvasTexture } from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import { atRoomDoor } from "./design";
import { useHomeDesign } from "./design-store";
import type { RoomPalette } from "./HomeFloor";
import { WallBlock } from "./Wallpaper";
import { loftPlan } from "./loft-rooms";

const OAK = "#c49467";
const WALNUT = "#78553e";
const IVORY = "#f9f2e6";
const BRONZE = "#805c3f";

function roomParts(level: number, colors: RoomPalette, fitted: number[]) {
  const paint = colors.loft;
  const panels: { p: AssetPart["p"]; s: AssetPart["s"]; color: string }[] = [];
  function panel(p: AssetPart["p"], s: AssetPart["s"], color: string) {
    panels.push({ p, s, color });
  }
  const { height, rooms } = loftPlan(level);
  const parts: AssetPart[] = [];
  const lamps: { x: number; z: number; center: number; centerZ: number }[] = [];
  function add(
    p: AssetPart["p"],
    s: AssetPart["s"],
    color: string,
    finish: AssetPart["finish"] = "paint",
  ) {
    parts.push({ p, s, color, finish, shape: "box" });
  }

  for (const { walls, door, front } of rooms) {
    const [center, z, width, depth] = front;
    const { x, width: opening, height: top } = door;
    const inside = center < 0 ? colors.west : colors.east;
    function partition(cx: number, cy: number, cz: number, w: number, h: number, d: number) {
      // Each face has its own paint, with one solid thickness shared at the seam.
      if (cz === z) {
        panel([cx, cy, cz - d / 4], [w, h, d / 2], inside);
        panel([cx, cy, cz + d / 4], [w, h, d / 2], paint);
      } else {
        const dx = (Math.sign(center) * w) / 4;
        panel([cx + dx, cy, cz], [w / 2, h, d], inside);
        panel([cx - dx, cy, cz], [w / 2, h, d], paint);
      }
    }
    for (const [cx, cz, w, d] of walls) {
      // Stop the plaster and skirting inside the casing, away from its exposed faces.
      const inset = cz === z ? 0.06 : 0;
      const wallX = cx + (Math.sign(cx - x) * inset) / 2;
      const span = w - inset;
      partition(wallX, height / 2, cz, span, height, d);
      add([wallX, 0.07, cz], [span + 0.055, 0.09, d + 0.055], IVORY);
    }
    // A fitted door supplies its own jambs and header. Never layer them over the timber trim.
    if (!fitted.includes(x)) {
      for (const sign of [-1, 1]) {
        const jambX = x + sign * (opening / 2 + 0.06);
        add([jambX, top / 2, z], [0.12, top, depth + 0.11], WALNUT, "wood");
        add([jambX, top / 2, z], [0.08, top, depth + 0.135], OAK, "wood");
      }
      add([x, top + 0.07, z], [opening + 0.3, 0.14, depth + 0.11], WALNUT, "wood");
      add([x, top + 0.07, z], [opening + 0.24, 0.09, depth + 0.135], OAK, "wood");
    }
    const head = top + 0.05;
    partition(x, (head + height) / 2, z, opening + 0.12, height - head, depth);

    // A high vent over the lintel and matching cornices on both sides of the corner.
    add([x, top + 0.42, z], [opening + 0.16, 0.38, depth + 0.035], "#384e4b");
    for (const dy of [0.32, 0.42, 0.52]) {
      add([x, top + dy, z], [opening + 0.05, 0.046, depth + 0.08], OAK, "wood");
    }
    const [sx, sz, sw, sd] = walls[0]!;
    add([center, height - 0.16, z], [width + 0.07, 0.12, depth + 0.08], IVORY);
    add([sx, height - 0.16, sz], [sw + 0.08, 0.12, sd], IVORY);

    const lightX = x + Math.sign(x) * (opening / 2 + 0.54);
    const lightZ = z + depth / 2;
    add([lightX, 2.14, lightZ + 0.025], [0.21, 0.48, 0.06], BRONZE, "metal");
    lamps.push({ x: lightX, z: lightZ, center, centerZ: sz });
    for (const dy of [-0.19, 0.19]) {
      add([lightX, 2.14 + dy, lightZ + 0.11], [0.29, 0.04, 0.2], BRONZE, "metal");
    }
    parts.push({
      shape: "cylinder",
      p: [center, height - 0.045, sz],
      s: [0.94, 0.09, 0.94],
      color: WALNUT,
      finish: "wood",
    });
  }
  return { parts, lamps, panels };
}

// Share one soft patch of light across the walls without adding dynamic lights on mobile.
function lampGlow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "rgba(255,255,255,0.85)");
  glow.addColorStop(0.5, "rgba(255,255,255,0.32)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export function HomeLoftRooms({ level, colors }: { level: number; colors: RoomPalette }) {
  const { y, height, colliders, rooms } = loftPlan(level);
  const placements = useHomeDesign((s) => s.placements);
  const selected = useHomeDesign((s) => s.moving?.id);
  // Keep the same room reference during a drag until a door enters or leaves its frame.
  const preview = useHomeDesign((s) => s.moving && atRoomDoor(s.moving, level));
  const { parts, lamps, panels } = useMemo(() => {
    const fitted = rooms
      .filter(
        (room) =>
          room === preview ||
          placements.some((p) => p.id !== selected && atRoomDoor(p, level) === room),
      )
      .map((room) => room.door.x);
    return roomParts(level, colors, fitted);
  }, [level, colors, rooms, placements, selected, preview]);
  const glow = useMemo(lampGlow, []);
  useEffect(() => () => glow.dispose(), [glow]);
  return (
    <group name="HomeLoftRooms" position-y={y}>
      <StyledBatch items={parts} />
      {panels.map((panel, i) => (
        <WallBlock key={i} {...panel} />
      ))}
      {lamps.map(({ x, z, center, centerZ }) => (
        <group key={x}>
          <mesh position={[x, 2.14, z + 0.006]}>
            <planeGeometry args={[1.02, 1.92]} />
            <meshBasicMaterial
              color="#ffdb8e"
              map={glow}
              transparent
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[x, 2.14, z + 0.11]}>
            <boxGeometry args={[0.26, 0.35, 0.17]} />
            <meshBasicMaterial color="#fff3c6" toneMapped={false} />
          </mesh>
          <mesh position={[center, height - 0.11, centerZ]}>
            <cylinderGeometry args={[0.41, 0.41, 0.06, 24]} />
            <meshBasicMaterial color="#fff4da" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* Editing lowers the visible walls only. The avatar and orbit camera still meet solid walls. */}
      <RigidBody type="fixed" colliders={false}>
        {colliders.map((collider, i) => (
          <CuboidCollider key={i} {...collider} />
        ))}
      </RigidBody>
    </group>
  );
}
