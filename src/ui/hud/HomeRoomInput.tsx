import { useLayoutEffect, useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  LocateFixed,
  Move,
  RotateCcw,
  RotateCw,
  Trash2,
} from "lucide-react";
import { useGame } from "@/state/game-store";
import { joystickStrength } from "@/game/player/touch-drive";
import { analogRunning } from "@/game/player/analog-run";
import { useControls } from "@/game/player/control-state";
import { homeRoom } from "@/game/home/model";
import { floorArea, homeItem, type Placement } from "@/game/home/design";
import { editView, focusItem, focusRoom, orbit, useEditView, zoomTo } from "@/game/home/edit-view";
import {
  movePiece,
  nudgePiece,
  positionPiece,
  selectPlacement,
  storePiece,
  useHomeDesign,
  focusFinishRoom,
} from "@/game/home/design-store";
import { GameIconButton } from "@/ui/game-ui/GamePanel";

type Point = { x: number; y: number };
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

function resetCamera() {
  const s = useHomeDesign.getState();
  if (s.moving) focusItem(s.moving);
  else if (s.panel && (s.floor === 1 || s.finishRoom === "main")) focusFinishRoom();
  else focusRoom(s.level, s.floor, useGame.getState().playerPos);
}

function Handles({ item }: { item: Placement }) {
  const frame = useEditView();
  const { level, floor, placements } = useHomeDesign();
  const view = editView(level, floor, frame);
  const [x, y] = view.center(item);
  const model = homeItem(item.itemId);
  // Keep the rotation controls clear of the fish in the long glass pane.
  const vertical = model?.aquarium
    ? clamp(frame.height * 0.26, 48, Math.min(210, frame.height / 2 - 78))
    : item.pending
      ? clamp(frame.height * 0.18, 52, 128)
      : clamp(frame.height * 0.119, 44, 85);
  const horizontal = Math.min(
    model?.aquarium ? frame.width * 0.36 : vertical * 1.35,
    Math.max(48, frame.width / 2 - 76),
  );
  const canStore = !model?.builtin && placements.some((p) => p.id === item.id);
  const closeToEdge =
    x < frame.left || x > frame.left + frame.width || y < frame.top || y > frame.top + frame.height;
  // Leave the whole new wall tappable. The side camera button still finds the piece.
  if (closeToEdge && item.wall) return null;
  if (closeToEdge)
    return (
      <button type="button" onClick={resetCamera} className="house-find">
        <LocateFixed size={17} /> Lihat barang
      </button>
    );
  return (
    <div
      className="house-handles"
      style={{
        left: clamp(x - frame.left, horizontal + 76, frame.width - horizontal - 76),
        top: clamp(y - frame.top, vertical + 77, frame.height - vertical - 78),
      }}
    >
      {canStore && (
        <GameIconButton
          label={item.pending ? "Hapus dari keranjang" : "Simpan ke inventori"}
          className="house-pack"
          style={{ top: -vertical }}
          onClick={storePiece}
        >
          {item.pending ? <Trash2 /> : <Archive />}
        </GameIconButton>
      )}
      {item.wall ? (
        <>
          <GameIconButton
            label="Turunkan"
            style={{ left: -horizontal }}
            onClick={() => nudgePiece(0, 0.1)}
          >
            <ArrowDown />
          </GameIconButton>
          <GameIconButton
            label="Naikkan"
            style={{ left: horizontal }}
            onClick={() => nudgePiece(0, -0.1)}
          >
            <ArrowUp />
          </GameIconButton>
        </>
      ) : (
        <>
          <GameIconButton
            label="Putar kiri"
            style={{ left: -horizontal }}
            onClick={() => movePiece(item.x, item.z, 1)}
          >
            <RotateCcw />
          </GameIconButton>
          <GameIconButton
            label="Putar kanan"
            style={{ left: horizontal }}
            onClick={() => movePiece(item.x, item.z, -1)}
          >
            <RotateCw />
          </GameIconButton>
        </>
      )}
      <GameIconButton
        label="Geser barang"
        data-move-handle
        style={{ top: vertical }}
        onClick={(e) => {
          if (e.detail === 0) resetCamera();
        }}
      >
        <Move />
      </GameIconButton>
    </div>
  );
}

type Gesture = { start: Point; prev: Point; offset: Point | null; moved: boolean };
function pinch(points: Map<number, Point>) {
  const [a, b] = Array.from(points.values());
  return Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y));
}

export function RoomInput() {
  const surface = useRef<HTMLDivElement>(null);
  const points = useRef(new Map<number, Point>());
  const drag = useRef<Gesture | null>(null);
  const { level, floor, moving, panel, busy, ready, conflict, error } = useHomeDesign();

  useLayoutEffect(() => {
    const el = surface.current!;
    const root = el.closest(".house-workspace")!;
    const sync = () => {
      const { left, top, width, height } = el.getBoundingClientRect();
      if (width && height)
        useEditView.setState({
          left,
          top,
          width,
          height,
          canvasWidth: root.getBoundingClientRect().width,
        });
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    observer.observe(root);
    return () => observer.disconnect();
  }, [panel]);
  useLayoutEffect(resetCamera, [floor, level]);
  const selection = useHomeDesign((s) => s.shopSelection);
  const canEdit = panel !== "inventory";
  // Opening/closing the catalogue and picking a placed piece must preserve the view.
  // A new catalogue preview is framed once, never during a drag.
  const previewId = panel === "inventory" ? moving?.itemId : selection ? moving?.id : undefined;
  useLayoutEffect(() => {
    const piece = useHomeDesign.getState().moving;
    if (previewId && piece) focusItem(piece);
  }, [previewId]);

  function down(e: PointerEvent<HTMLDivElement>) {
    if (!canEdit || busy || !ready || conflict || error || (e.button !== 0 && e.button !== 2))
      return;
    const button = (e.target as Element).closest("button");
    if (button && !button.hasAttribute("data-move-handle")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = { x: e.clientX, y: e.clientY };
    const touches = points.current;
    touches.set(e.pointerId, start);
    if (touches.size > 1) {
      drag.current = null;
      return;
    }
    const s = useHomeDesign.getState();
    const view = editView(s.level, s.floor);
    const hit = button
      ? s.moving
      : e.button === 0
        ? view.hit(start.x, start.y, s.moving ? [s.moving] : s.placements)
        : null;
    let offset = null;
    if (hit) {
      if (!s.moving) selectPlacement(hit, s.panel === "shop" ? "shop" : null);
      const [x, y] = hit.wall ? view.center(hit) : view.point(hit.x, hit.z, hit.height);
      offset = { x: x - start.x, y: y - start.y };
    }
    drag.current = { start, prev: start, moved: e.button === 2, offset };
  }
  function dropAt(x: number, y: number) {
    const s = useHomeDesign.getState();
    positionPiece(
      editView(level, floor).surface(x, y, s.moving?.tableId ? s.placements : undefined),
    );
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const touches = points.current;
    if (!touches.has(e.pointerId)) return;
    const point = { x: e.clientX, y: e.clientY };
    if (touches.size >= 2) {
      const old = pinch(touches);
      touches.set(e.pointerId, point);
      zoomTo((useEditView.getState().zoom * pinch(touches)) / old);
      return;
    }
    touches.set(e.pointerId, point);
    const g = drag.current;
    if (!g) return;
    if (!g.moved && Math.hypot(point.x - g.start.x, point.y - g.start.y) < 4) return;
    g.moved = true;
    if (g.offset) dropAt(point.x + g.offset.x, point.y + g.offset.y);
    else orbit(point.x - g.prev.x, point.y - g.prev.y);
    g.prev = point;
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (!points.current.delete(e.pointerId)) return;
    const g = drag.current;
    drag.current = null;
    if (e.type === "pointerup" && g && !g.offset && !g.moved && useHomeDesign.getState().moving)
      dropAt(e.clientX, e.clientY);
  }
  return (
    <div
      className="house-surface"
      data-home-stage
      ref={surface}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      onWheel={(e) => {
        if (canEdit) zoomTo(useEditView.getState().zoom * Math.exp(-e.deltaY * 0.0015));
      }}
    >
      {canEdit && moving && !busy && <Handles item={moving} />}
    </div>
  );
}

const rest = { x: 0, y: 0 };
export function RoomJoystick() {
  const [stick, setStick] = useState(rest);
  const input = useRef(rest);
  const keyboard = useRef(new Set<string>());
  const { level, floor, moving } = useHomeDesign();
  const upstairs = useGame(
    (s) => !!homeRoom(level).loft && s.playerPos[1] >= homeRoom(level).loft!.y,
  );
  const walk = !moving && Number(upstairs) === floor;
  useEffect(() => {
    const clear = () => {
      keyboard.current.clear();
      input.current = rest;
      setStick(rest);
      useEditView.setState({ walkX: 0, walkZ: 0, walkRun: false });
    };
    const key = (e: KeyboardEvent) => {
      if (e.type === "keyup") keyboard.current.delete(e.code);
      else if (!document.querySelector(".game-modal")) keyboard.current.add(e.code);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", clear);
    return () => {
      clear();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", clear);
    };
  }, []);
  useEffect(() => {
    let last = performance.now(),
      frame = 0;
    const area = floorArea(level, floor);
    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const keys = keyboard.current;
      const dx = input.current.x + Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
      const dz = input.current.y + Number(keys.has("KeyS")) - Number(keys.has("KeyW"));
      const v = useEditView.getState();
      const length = Math.hypot(dx, dz);
      if (length > 0.08 && !document.querySelector(".game-modal")) {
        const x = (dx * Math.cos(v.yaw) + dz * Math.sin(v.yaw)) / length;
        const z = (dz * Math.cos(v.yaw) - dx * Math.sin(v.yaw)) / length;
        if (walk) {
          const keyboardMove =
            keys.has("KeyW") || keys.has("KeyA") || keys.has("KeyS") || keys.has("KeyD");
          const strength = keyboardMove ? 1 : joystickStrength(Math.min(1, length));
          const walkRun =
            keys.has("ShiftLeft") ||
            keys.has("ShiftRight") ||
            analogRunning(Math.hypot(input.current.x, input.current.y), v.walkRun);
          const walkX = x * strength,
            walkZ = z * strength;
          if (v.walkX !== walkX || v.walkZ !== walkZ || v.walkRun !== walkRun)
            useEditView.setState({ walkX, walkZ, walkRun });
        } else
          useEditView.setState({
            x: clamp(v.x + x * dt * 5, -area.w / 2, area.w / 2),
            z: clamp(v.z + z * dt * 5, area.back, area.front),
            walkX: 0,
            walkZ: 0,
            walkRun: false,
          });
      } else if (v.walkX || v.walkZ) useEditView.setState({ walkX: 0, walkZ: 0, walkRun: false });
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [level, floor, walk]);
  function steer(e: PointerEvent<HTMLButtonElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    const len = Math.max(Math.hypot(dx, dy), r.width * 0.34);
    input.current = { x: dx / len, y: dy / len };
    setStick(input.current);
  }
  return (
    <>
      <button
        className="house-stick"
        aria-label={walk ? "Gerakkan karakter" : "Geser kamera"}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          steer(e);
        }}
        onPointerMove={steer}
        onLostPointerCapture={() => {
          input.current = rest;
          setStick(rest);
        }}
      >
        <span style={{ transform: "translate(" + stick.x * 84 + "%, " + stick.y * 84 + "%)" }} />
      </button>
      {walk && (
        <button
          className="house-jump"
          aria-label="Lompat"
          onClick={() => useControls.getState().queueJump()}
        >
          <ArrowUp strokeWidth={4} />
        </button>
      )}
    </>
  );
}
