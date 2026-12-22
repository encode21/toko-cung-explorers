/** @jsxImportSource @/game/jsx */
import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierCollider } from "@react-three/rapier";
import * as THREE from "three";
import { useGameUi } from "@/state/game-ui-store";
import { useTouchControls } from "@/hooks/use-touch";
import { useGame } from "@/state/game-store";
import { useProlog } from "@/game/prolog/store";
import {
  canLeaveHome,
  ENTRY_RING_RADIUS,
  HOME_ORIGIN,
  homeRoom,
  HOME_SPOTS,
  nearHomeSpot,
  type HomeRoom,
} from "./model";
import { leaveHome, useHome } from "./store";
import { EntryRing } from "./EntryRing";
import { startHomeExitWalk, cancelHomeExitWalk } from "./exit-walk";
import { Wallpaper, WallBlock } from "./Wallpaper";
import { HomeBox } from "./HomeFurniture";
import { HomeMountainYard } from "./HomeMountainYard";
import { useHomeDesign } from "./design-store";
import { homeItem } from "./design";
import { floorPatches, finishOf, type RoomId } from "./finishes";
import { HomeFloor, type RoomPalette } from "./HomeFloor";
import { HomeMezzanine } from "./HomeMezzanine";
import { HomeLoftRooms } from "./HomeLoftRooms";
import { HomePlacements } from "./HomePlacements";

const [doorX] = HOME_SPOTS.door;
const [windowX] = HOME_SPOTS.window;
const DOOR_W = 1.3;
const DOOR_H = 2.7;
const WALL_DEPTH = 0.3;
const BASEBOARD_Y = 0.07;
const WINDOW_W = 3.5;
const WINDOW_H = 2.2;
const WINDOW_Y = 2.55;
const PLASTER = "#f3e8d6";
const FRAME = "#2e454f";
const BASEBOARD = "#f9f2e6";
const LEFT_JAMB = doorX - DOOR_W / 2;
const RIGHT_JAMB = doorX + DOOR_W / 2;
type Vec3 = [number, number, number];

function wallFootprints({ w, d, h }: HomeRoom): { p: Vec3; s: Vec3 }[] {
  const backZ = -d / 2,
    frontZ = d / 2,
    leftX = -w / 2,
    rightX = w / 2;
  return [
    { p: [0, 0, backZ - WALL_DEPTH / 2], s: [w + WALL_DEPTH * 2, h, WALL_DEPTH] },
    { p: [leftX - WALL_DEPTH / 2, 0, 0], s: [WALL_DEPTH, h, d] },
    { p: [rightX + WALL_DEPTH / 2, 0, 0], s: [WALL_DEPTH, h, d] },
    {
      p: [(leftX + LEFT_JAMB) / 2, 0, frontZ + WALL_DEPTH / 2],
      s: [LEFT_JAMB - leftX, h, WALL_DEPTH],
    },
    {
      p: [(rightX + RIGHT_JAMB) / 2, 0, frontZ + WALL_DEPTH / 2],
      s: [rightX - RIGHT_JAMB, h, WALL_DEPTH],
    },
  ];
}

function Block({
  p,
  s,
  color,
  castShadow = false,
}: {
  p: Vec3;
  s: Vec3;
  color: string;
  castShadow?: boolean;
}) {
  return (
    <mesh position={p} castShadow={castShadow} receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  );
}

function HomeExitDoor({ room, editing }: { room: HomeRoom; editing: boolean }) {
  const frontZ = room.d / 2;
  const touch = useTouchControls();
  const hinge = useRef<THREE.Group>(null);
  const backdrop = useRef<THREE.Mesh>(null);
  const barrier = useRef<RapierCollider>(null);
  const open = useRef(false);
  const width = DOOR_W - 0.09;
  const height = DOOR_H - 0.08;
  const depth = 0.095;
  const doorZ = frontZ + WALL_DEPTH - 0.065;

  useFrame((_, delta) => {
    const { playerPos, pendingTeleport } = useGame.getState();
    const { inside, leaving } = useHome.getState();
    const localX = playerPos[0] - HOME_ORIGIN[0] - doorX;
    const localZ = playerPos[2] - HOME_ORIGIN[2];
    // Keep a short buffer on the threshold so the panel cannot close on a crossing player.
    const crossing =
      Math.abs(localX) < DOOR_W / 2 && localZ >= frontZ - 0.25 && localZ < frontZ + 0.9;
    const exitAllowed = canLeaveHome(useProlog.getState().data);
    const shouldOpen =
      exitAllowed &&
      !editing &&
      inside &&
      !pendingTeleport &&
      (leaving ||
        useGameUi.getState().homeWalk ||
        (touch && (crossing || nearHomeSpot(playerPos, room.door, open.current ? 2.02 : 1.8))));
    open.current = shouldOpen;
    if (barrier.current?.isEnabled() === shouldOpen) barrier.current.setEnabled(!shouldOpen);
    if (hinge.current) {
      hinge.current.rotation.y = THREE.MathUtils.damp(
        hinge.current.rotation.y,
        shouldOpen ? -Math.PI * 0.58 : 0,
        15,
        delta,
      );
      if (backdrop.current) backdrop.current.visible = Math.abs(hinge.current.rotation.y) > 0.04;
    }
    if (shouldOpen && !leaving && crossing && localZ > frontZ + 0.35) {
      cancelHomeExitWalk();
      void leaveHome();
    }
  });

  return (
    <group name="HomeExitDoor">
      <mesh
        ref={backdrop}
        name="HomeExitWhiteBackdrop"
        visible={false}
        position={[doorX, DOOR_H / 2, frontZ + WALL_DEPTH + 0.015]}
        rotation-y={Math.PI}
      >
        <planeGeometry args={[DOOR_W + 0.24, DOOR_H + 0.14]} />
        <meshBasicMaterial color="#ffffff" fog={false} toneMapped={false} />
      </mesh>
      <group ref={hinge} position={[doorX - width / 2, 0, doorZ]} name="HomeExitDoorHinge">
        <Block p={[width / 2, height / 2 + 0.03, 0]} s={[width, height, depth]} color="#805446" />
        {[0.29, 0.71].flatMap((column) =>
          [
            { y: 1.825, h: 1.285 },
            { y: 0.573, h: 0.8 },
          ].map(({ y, h: panelHeight }) => (
            <group
              key={`${column}-${y}`}
              position={[width * column, y, 0]}
              name="HomeExitInsetPanel"
            >
              <Block p={[0, 0, -0.05]} s={[0.423, panelHeight, 0.028]} color="#623d32" />
              <Block p={[0, 0, -0.067]} s={[0.366, panelHeight - 0.057, 0.019]} color="#986751" />
              <Block p={[0, 0, -0.077]} s={[0.327, panelHeight - 0.095, 0.016]} color="#794d40" />
            </group>
          )),
        )}
        {[-1, 1].map((face) => (
          <group key={face} position={[width - 0.1, 1.078, face * 0.07]}>
            <mesh rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.053, 0.053, 0.037, 12]} />
              <meshStandardMaterial color="#d9a456" metalness={0.35} roughness={0.48} />
            </mesh>
            <Block p={[-0.072, 0, face * 0.037]} s={[0.16, 0.04, 0.044]} color="#eac079" />
          </group>
        ))}
      </group>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          ref={barrier}
          args={[width / 2, height / 2, depth / 2]}
          position={[doorX, height / 2 + 0.03, doorZ]}
        />
      </RigidBody>
    </group>
  );
}

function SolidWall({
  length,
  h,
  color,
  offset,
}: {
  offset: number;
  length: number;
  h: number;
  color: string;
}) {
  return (
    <>
      <WallBlock
        offset={offset}
        p={[0, h / 2, -WALL_DEPTH / 2]}
        s={[length, h, WALL_DEPTH]}
        color={color}
      />
      <Block p={[0, BASEBOARD_Y, 0.025]} s={[length, 0.08, 0.06]} color={BASEBOARD} />
      <Block p={[0, h - 0.16, 0.028]} s={[length, 0.12, 0.07]} color={BASEBOARD} />
    </>
  );
}

function SideWall({
  room,
  side,
  color,
  colors,
  edge,
}: {
  edge: number;
  room: HomeRoom;
  side: "west" | "east";
  color: string;
  colors: RoomPalette;
}) {
  const { d, h, loft } = room;
  const sign = side === "west" ? -1 : 1;
  const border = loft?.frontZ ?? -d / 2;
  const bottom = loft?.y ?? h;
  const end = edge;
  function section(start: number, stop: number, low: number, top: number, paint: string) {
    if (stop <= start || top <= low) return null;
    return (
      <WallBlock
        p={[(sign * (start + stop)) / 2, (low + top) / 2, -WALL_DEPTH / 2]}
        s={[stop - start, top - low, WALL_DEPTH]}
        color={paint}
      />
    );
  }
  return (
    <>
      {section(-d / 2, d / 2, 0, bottom, color)}
      {section(-d / 2, end, bottom, h, colors[side])}
      {section(end, border, bottom, h, colors.loft)}
      {section(border, d / 2, bottom, h, color)}
      <Block p={[0, BASEBOARD_Y, 0.025]} s={[d, 0.08, 0.06]} color={BASEBOARD} />
      <Block p={[0, h - 0.16, 0.028]} s={[d, 0.12, 0.07]} color={BASEBOARD} />
    </>
  );
}

function WallPrint({
  position,
  color,
  scale = 1,
}: {
  position: Vec3;
  color: string;
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <Block p={[0, 0, 0]} s={[0.84, 1.09, 0.085]} color="#9b7659" />
      <Block p={[0, 0, 0.045]} s={[0.75, 1, 0.02]} color="#fff4df" />
      <Block p={[0, 0, 0.059]} s={[0.59, 0.81, 0.014]} color={color} />
      <mesh position={[0.095, 0.15, 0.073]}>
        <circleGeometry args={[0.139, 20]} />
        <meshStandardMaterial color="#f4ce85" />
      </mesh>
      <Block p={[0, -0.193, 0.074]} s={[0.59, 0.42, 0.017]} color="#335e63" />
      <Block p={[0, -0.115, 0.088]} s={[0.49, 0.026, 0.012]} color="#e4c49a" />
      <Block p={[0, -0.227, 0.088]} s={[0.33, 0.026, 0.012]} color="#94bcac" />
      <Block p={[0, -0.339, 0.088]} s={[0.21, 0.026, 0.012]} color="#e4c49a" />
    </group>
  );
}

function Panorama({ open }: { open: boolean }) {
  return (
    <group position={[windowX, WINDOW_Y, 0]} name="HomePanorama">
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            p={[(side * WINDOW_W) / 2, 0, -0.06]}
            s={[0.12, WINDOW_H + 0.12, 0.38]}
            color={FRAME}
          />
          <Block p={[0, (side * WINDOW_H) / 2, -0.06]} s={[WINDOW_W, 0.12, 0.38]} color={FRAME} />
          <group
            position={[side * (WINDOW_W / 2 - 0.055), 0, -0.23]}
            rotation-y={open ? -side * 0.82 : 0}
          >
            <group position={[-side * (WINDOW_W / 4 - 0.02), 0, 0]}>
              <mesh>
                <planeGeometry args={[WINDOW_W / 2 - 0.14, WINDOW_H - 0.16]} />
                <meshBasicMaterial
                  color="#a7d9e6"
                  transparent
                  opacity={0.11}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <Block
                p={[-side * (WINDOW_W / 4 - 0.09), 0, 0]}
                s={[0.065, WINDOW_H - 0.1, 0.06]}
                color={FRAME}
              />
              <Block p={[0, 0.04, 0]} s={[WINDOW_W / 2 - 0.12, 0.045, 0.055]} color={FRAME} />
              {[-1, 1].map((rail) => (
                <Block
                  key={rail}
                  p={[0, rail * (WINDOW_H / 2 - 0.07), 0]}
                  s={[WINDOW_W / 2 - 0.12, 0.065, 0.07]}
                  color={FRAME}
                />
              ))}
            </group>
          </group>
        </group>
      ))}
      <Block
        p={[0, -WINDOW_H / 2 - 0.07, 0.035]}
        s={[WINDOW_W + 0.3, 0.13, 0.53]}
        color="#d5af83"
      />
      <Block p={[0, WINDOW_H / 2 + 0.23, 0.05]} s={[WINDOW_W + 0.28, 0.13, 0.18]} color="#e3d0b4" />
    </group>
  );
}

function BackWall({
  w,
  h,
  color,
  windowOpen,
  wings = [],
}: {
  wings?: { x: number; w: number; color: string }[];
  w: number;
  h: number;
  color: string;
  windowOpen: boolean;
}) {
  const west = wings.find((r) => r.x < 0),
    east = wings.find((r) => r.x > 0);
  const windowLeft = windowX - WINDOW_W / 2;
  const windowRight = windowX + WINDOW_W / 2;
  const left = west ? west.x + west.w / 2 : -w / 2 - WALL_DEPTH;
  const right = east ? east.x - east.w / 2 : w / 2 + WALL_DEPTH;
  const sill = WINDOW_Y - WINDOW_H / 2;
  const head = WINDOW_Y + WINDOW_H / 2;
  return (
    <>
      {wings.map((r) => (
        <WallBlock
          key={r.x}
          p={[r.x + (Math.sign(r.x) * WALL_DEPTH) / 2, h / 2, -WALL_DEPTH / 2]}
          s={[r.w + WALL_DEPTH, h, WALL_DEPTH]}
          color={r.color}
        />
      ))}
      <WallBlock
        p={[(left + windowLeft) / 2, h / 2, -WALL_DEPTH / 2]}
        s={[windowLeft - left, h, WALL_DEPTH]}
        color={color}
      />
      <WallBlock
        p={[(right + windowRight) / 2, h / 2, -WALL_DEPTH / 2]}
        s={[right - windowRight, h, WALL_DEPTH]}
        color={color}
      />
      <WallBlock
        p={[windowX, sill / 2, -WALL_DEPTH / 2]}
        s={[WINDOW_W, sill, WALL_DEPTH]}
        color={color}
      />
      <WallBlock
        p={[windowX, (h + head) / 2, -WALL_DEPTH / 2]}
        s={[WINDOW_W, h - head, WALL_DEPTH]}
        color={color}
      />
      <Block p={[0, BASEBOARD_Y, 0.025]} s={[w, 0.08, 0.06]} color={BASEBOARD} />
      <Block p={[0, h - 0.16, 0.028]} s={[w, 0.12, 0.07]} color={BASEBOARD} />
      <Panorama open={windowOpen} />
      <group position={[0.2, 0, 0.04]}>
        <Block p={[0, h / 2, 0]} s={[3, h, 0.08]} color="#56766f" />
        {Array.from({ length: 13 }, (_, index) => (
          <Block
            key={index}
            p={[(index - 6) * 0.215, h / 2, 0.06]}
            s={[0.11, h - 0.4, 0.055]}
            color={index % 3 === 0 ? "#bc9672" : "#cda985"}
          />
        ))}
      </group>
    </>
  );
}

function FrontWall({ room: { w, d, h }, color }: { room: HomeRoom; color: string }) {
  const leftX = -w / 2,
    rightX = w / 2,
    frontZ = d / 2;
  return (
    <group position={[0, 0, frontZ]} rotation-y={Math.PI}>
      <group position={[-(leftX + LEFT_JAMB) / 2, 0, 0]}>
        <SolidWall
          offset={-(leftX + LEFT_JAMB) / 2}
          h={h}
          color={color}
          length={LEFT_JAMB - leftX}
        />
      </group>
      <group position={[-(rightX + RIGHT_JAMB) / 2, 0, 0]}>
        <SolidWall
          offset={-(rightX + RIGHT_JAMB) / 2}
          h={h}
          color={color}
          length={rightX - RIGHT_JAMB}
        />
      </group>
      <group position={[-doorX, 0, 0]}>
        <WallBlock
          offset={-doorX}
          p={[0, (h + DOOR_H) / 2, -WALL_DEPTH / 2]}
          s={[DOOR_W, h - DOOR_H, WALL_DEPTH]}
          color={color}
        />
        <Block p={[0, DOOR_H, 0.015]} s={[DOOR_W + 0.22, 0.14, 0.33]} color={BASEBOARD} />
        {[-1, 1].map((side) => (
          <Block
            key={side}
            p={[side * (DOOR_W / 2 + 0.055), DOOR_H / 2, 0.015]}
            s={[0.11, DOOR_H, 0.33]}
            color={BASEBOARD}
          />
        ))}
      </group>
    </group>
  );
}

function Ceiling({ w, d, h }: HomeRoom) {
  return (
    <group name="HomeCeiling" position={[0, h, 0]}>
      <Block p={[0, 0.13, 0]} s={[w + WALL_DEPTH * 2, 0.26, d + WALL_DEPTH * 2]} color="#f4ecdc" />
      <Block p={[0, 0.29, 0]} s={[w + 0.84, 0.12, d + 0.84]} color="#6d7b79" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block p={[side * (w / 2 - 0.14), -0.055, 0]} s={[0.28, 0.13, d]} color="#fff3df" />
          <Block
            p={[0, -0.055, side * (d / 2 - 0.14)]}
            s={[w - 0.56, 0.13, 0.28]}
            color="#fff3df"
          />
          <mesh position={[side * 2.5, -0.018, -0.35]} rotation-x={Math.PI / 2}>
            <planeGeometry args={[0.13, 4.8]} />
            <meshBasicMaterial color="#fff0ce" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FloorTrim({ w, d }: HomeRoom) {
  const frontZ = d / 2;
  return (
    <>
      <Block p={[0, -0.2, 0]} s={[w + 0.65, 0.32, d + 0.65]} color="#a38264" />
      <Block p={[doorX, -0.07, frontZ + 0.74]} s={[2.3, 0.13, 1.8]} color="#af8970" />
      <Block p={[doorX, 0.014, frontZ - 0.73]} s={[1.46, 0.028, 0.55]} color="#52716f" />
    </>
  );
}

export function HomeScene() {
  const level = useHomeDesign((s) => s.level);
  const room = homeRoom(level);
  const editing = useHomeDesign((s) => s.editing);
  const wall = useHomeDesign((s) => s.wall);
  const floorId = useHomeDesign((s) => s.flooring);
  const roomFinishes = useHomeDesign((s) => s.roomFinishes);
  const active = useHomeDesign((s) => s.finishRoom);
  const previewWall = useHomeDesign((s) => s.previewWall);
  const previewFloor = useHomeDesign((s) => s.previewFloor);
  const { colors, flooring } = useMemo(() => {
    const base = { wall, flooring: floorId, roomFinishes: roomFinishes ?? {} };
    function value(id: RoomId) {
      const finish = finishOf(base, id);
      return {
        wall: (active === id && previewWall) || finish.wall,
        flooring: (active === id && previewFloor) || finish.flooring,
      };
    }
    function color(id: RoomId) {
      const item = homeItem(value(id).wall);
      return item?.wallPattern ? item.id : (item?.color ?? PLASTER);
    }
    return {
      colors: {
        main: color("main"),
        loft: color("loft"),
        west: color("west"),
        east: color("east"),
      },
      flooring: {
        main: value("main").flooring,
        loft: value("loft").flooring,
        west: value("west").flooring,
        east: value("east").flooring,
      },
    };
  }, [wall, floorId, roomFinishes, active, previewFloor, previewWall]);
  const paint = colors.main === PLASTER ? undefined : colors.main;
  const { w, d, h, loft } = room;
  const leftX = -w / 2,
    rightX = w / 2,
    frontZ = d / 2,
    backZ = -d / 2;
  const wings = floorPatches(level)
    .filter((p) => p.room === "east" || p.room === "west")
    .map((p) => ({ ...p, color: colors[p.room] }));
  const edge = (id: RoomId) => {
    const r = wings.find((r) => r.room === id);
    return r ? r.z + r.d / 2 : -d / 2;
  };
  const windowOpen = useHome((s) => s.windowOpen);
  const exitAllowed = useProlog((s) => canLeaveHome(s.data));
  return (
    <Wallpaper colors={colors}>
      {exitAllowed && !editing && (
        <EntryRing
          key={d}
          position={[HOME_ORIGIN[0] + doorX, 0, HOME_ORIGIN[2] + room.door[1]]}
          rearmRadius={ENTRY_RING_RADIUS}
          label="Keluar rumah"
          onEnter={startHomeExitWalk}
        />
      )}
      <group position={HOME_ORIGIN} name="HomeScene">
        <HomeMountainYard room={room} />
        <HomeExitDoor key={d} room={room} editing={editing} />
        <FloorTrim {...room} />
        <HomeFloor level={level} flooring={flooring} />
        {loft && <HomeMezzanine key={`loft-${w}`} w={w} d={d} loft={loft} />}
        {loft && <HomeLoftRooms key={level} level={level} colors={colors} />}
        <Ceiling {...room} />
        <group name="HomeWall-back" position={[0, 0, backZ]}>
          <BackWall w={w} h={loft?.y ?? h} color={paint ?? PLASTER} windowOpen={windowOpen} />
          {loft && (
            <group position={[0, loft.y, 0]}>
              <BackWall w={w} h={h - loft.y} color={colors.loft} wings={wings} windowOpen={false} />
            </group>
          )}
        </group>
        <group name="HomeWall-left">
          <group position={[leftX, 0, 0]} rotation-y={Math.PI / 2}>
            <SideWall
              room={room}
              side="west"
              colors={colors}
              edge={edge("west")}
              color={paint ?? "#f0e1cd"}
            />
            <group>
              <WallPrint position={[-1.08, 2.45, 0.025]} color="#9ab2a5" />
              <WallPrint position={[-0.08, 2.38, 0.025]} color="#d79e83" scale={0.77} />
              <WallPrint position={[2.6, 2.34, 0.025]} color="#82a7b7" scale={0.75} />
            </group>
          </group>
        </group>
        <group name="HomeWall-right">
          <group position={[rightX, 0, 0]} rotation-y={-Math.PI / 2}>
            <SideWall
              room={room}
              side="east"
              colors={colors}
              edge={edge("east")}
              color={paint ?? "#e3e8da"}
            />
          </group>
        </group>
        <group name="HomeWall-front">
          <FrontWall room={room} color={paint ?? PLASTER} />
        </group>
        <HomeBox />
        <HomePlacements />
        <RigidBody key={w} type="fixed" colliders={false}>
          <CuboidCollider args={[w / 2, 0.05, d / 2]} position={[0, -0.05, 0]} />
          <CuboidCollider args={[2, 0.05, 1.5]} position={[doorX, -0.05, frontZ + 1]} />
          <CuboidCollider args={[w / 2, 0.05, d / 2]} position={[0, h + 0.05, 0]} />
          <CuboidCollider
            args={[DOOR_W / 2, (h - DOOR_H) / 2, WALL_DEPTH / 2]}
            position={[doorX, (h + DOOR_H) / 2, frontZ + WALL_DEPTH / 2]}
          />
          {wallFootprints(room).map(({ p, s }, index) => (
            <CuboidCollider
              key={index}
              args={[s[0] / 2, s[1] / 2, s[2] / 2]}
              position={[p[0], h / 2, p[2]]}
            />
          ))}
          <CuboidCollider
            args={[0.445, 0.275, 0.41]}
            position={[HOME_SPOTS.box[0], 0.275, HOME_SPOTS.box[1]]}
          />
        </RigidBody>
        <hemisphereLight color="#fff1d6" groundColor="#aa8b81" intensity={0.7} />
        <pointLight
          position={[0, (loft?.y ?? h) - 0.42, 0]}
          intensity={(20 * w) / 12}
          distance={w}
          color="#ffe7c6"
        />
        {loft && (
          <pointLight
            position={[1, h - 0.5, -d / 4]}
            intensity={36}
            distance={14}
            color="#ffe7c6"
          />
        )}
        <pointLight
          position={[windowX, 2.85, backZ + 1.2]}
          intensity={windowOpen ? 22 : 9}
          distance={11}
          color="#e1f6ff"
        />
      </group>
    </Wallpaper>
  );
}
