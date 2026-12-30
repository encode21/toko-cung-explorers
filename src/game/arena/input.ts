import { clamp } from "../../../relay/arena-world.mjs";
import { useGameSettings } from "@/state/game-settings";
import { aimFriction } from "./aim-assist";
import { latest, useArena, type Command, type Match } from "./store";

const empty = () => ({
  x: 0,
  z: 0,
  run: false,
  jump: false,
  fire: false,
  aim: false,
  use: false,
  crouch: false,
  /** -1 peeks left, 1 peeks right. */
  lean: 0,
  press: {} as Record<string, boolean>,
});
/** `target` is the locked foe. `swap` asks for the next one to that side. */
export const controls = { yaw: 0, pitch: 0, target: "", swap: 0, ...empty() };
// Kept local. The relay only needs the button state, not the zoom animation.
export const gunView = { zoom: 0 };
let me = "";
export function touchLook(x: number, y: number, gun: boolean) {
  const room = useArena.getState().data?.room;
  const ease = 1.65 * (gun && room ? aimFriction(room, me, controls.yaw, controls.pitch) : 1);
  look(x * ease, y * ease, gun);
}
let flush: (() => void) | undefined;
export const movement = {
  press: {} as Record<string, boolean>,
  seq: -1,
  until: 0,
  /** When each recent packet left, by its number. */
  sent: new Map<number, number>(),
};
export function resetInput() {
  gunView.zoom = 0;
  movement.press = {};
  movement.until = 0;
  Object.assign(controls, empty());
}
export function look(x: number, y: number, gun: boolean) {
  const { cameraSensitivity, aimSensitivity } = useGameSettings.getState();
  const zoom = gun ? gunView.zoom : 0;
  const scale =
    (0.0038 - 0.0022 * zoom) * cameraSensitivity * (1 + (aimSensitivity - 1) * Math.min(1, zoom));
  controls.yaw += x * scale;
  controls.pitch = clamp(controls.pitch - y * scale, gun ? -1.42 : -0.78, gun ? 1.42 : 0.3);
}
export const sprinting = () => controls.run && !!(controls.x || controls.z);
export function action(key: string, down: boolean) {
  if (key === "slide") {
    // One key: slide out of a sprint, otherwise crouch.
    controls.crouch = down;
    if (!sprinting()) return;
  }
  if (key === "leanLeft" || key === "leanRight") {
    const side = key === "leanLeft" ? -1 : 1;
    if (down) controls.lean = side;
    else if (controls.lean === side) controls.lean = 0;
    return;
  }
  if (key === "jump" && down) controls.crouch = false;
  if (key === "lock" && down) {
    useArena.setState((s) => ({ locked: !s.locked }));
    return;
  }
  if (key === "next") {
    if (!down) return;
    if (useArena.getState().locked) controls.swap = 1;
    else useArena.setState({ locked: true });
    return;
  }
  // Keep a release distinct from blur, pointer lock loss and missing packets.
  if (key === "fire" && !down && controls.fire && useArena.getState().data?.room?.gun) {
    controls.fire = false;
    controls.press["lob"] = true;
    flush?.();
    return;
  }
  if (key === "jump" || key === "fire" || key === "run" || key === "aim" || key === "use")
    controls[key] = down;
  if (down) {
    controls.press[key] = true;
    if (["fire", "swap", "one", "two", "knife", "reload", "nade", "smoke"].includes(key))
      movement.press[key] = true;
    if (key === "dash" || key === "slide" || key === "jump") {
      movement.press[key] = true;
      movement.seq = seq + 1;
      movement.until = performance.now() + 160;
    }
    flush?.();
  }
}
const typing = (e: Event) => e.target instanceof HTMLInputElement;
let seq = 0;
export function bindCombat(
  m: Pick<Match, "id" | "round" | "game" | "gun"> & { air?: boolean | undefined },
  id: string,
  send: Command,
) {
  me = id;
  // The HUD can start sending input before the WebGL scene finishes loading.
  const player = useArena.getState().data?.room?.players.find((p) => p.id === id);
  if (player) {
    controls.yaw = player.yaw;
    controls.pitch = m.gun ? player.pitch : -0.155;
  }
  const held = new Set<string>();
  const binds: Record<string, string> = m.gun
    ? {
        Space: "jump",
        ShiftLeft: "run",
        ControlLeft: "slide",
        // Windows closes the tab on Ctrl+W, so this one stays as well.
        KeyC: "slide",
        KeyQ: m.air ? "dash" : "leanLeft",
        KeyE: m.air ? "hook" : "leanRight",
        KeyV: "dash",
        KeyR: "reload",
        Digit1: "one",
        Digit2: "two",
        Digit3: "knife",
        Digit4: "nade",
        Digit5: "smoke",
        KeyX: "use",
      }
    : {
        Space: "dash",
        KeyQ: "one",
        KeyE: "two",
        KeyX: "ultimate",
        KeyF: "lock",
        Tab: "next",
        ShiftLeft: "run",
        KeyR: "parry",
      };
  const key = (e: KeyboardEvent) => {
    if (typing(e) || e.metaKey || e.altKey || (e.ctrlKey && !m.gun)) return;
    const down = e.type === "keydown";
    if (e.code === "Escape" && down && !e.repeat) {
      useArena.setState({ menu: true });
      return;
    }
    if (!binds[e.code] && !["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) return;
    // Crouching holds Ctrl, so keep the browser from saving or bookmarking the page.
    e.preventDefault();
    if (e.repeat) return;
    if (down) held.add(e.code);
    else held.delete(e.code);
    controls.x = +held.has("KeyD") - +held.has("KeyA");
    controls.z = +held.has("KeyW") - +held.has("KeyS");
    const k = binds[e.code];
    if (k) action(k, down);
  };
  const mouse = (e: MouseEvent) => {
    if (m.gun && document.pointerLockElement) look(e.movementX, e.movementY, m.gun);
  };
  const up = (e: MouseEvent) => action(e.button === 2 ? (m.gun ? "aim" : "parry") : "fire", false);
  const release = () => {
    resetInput();
    held.clear();
    if (!m.gun) {
      useArena.setState({ locked: false });
      if (document.pointerLockElement) document.exitPointerLock?.();
    }
  };
  // Nothing stays held while the player types in the chat.
  const write = (e: Event) => {
    if (typing(e)) release();
  };
  const unlock = () => {
    if (document.pointerLockElement) return;
    if (m.gun) {
      // A tablet toolbar also takes the mouse. Play on, the next click catches it again.
      controls.fire = controls.aim = false;
      useArena.setState({ loose: true });
    } else if (useArena.getState().locked) useArena.setState({ menu: true, locked: false });
  };
  document.addEventListener("pointerlockchange", unlock);
  let last = -Infinity;
  flush = () => {
    const now = performance.now();
    if (now - last < 25) return;
    last = now;
    // Others are drawn up to two steps past the snapshot, and ease a little behind that.
    const view = latest.tick + Math.min(2, (now - latest.at) * 0.03) - 1.15;
    send("input", { room: m.id, round: m.round, game: m.game, seq: ++seq, view, ...controls });
    movement.sent.set(seq, now);
    movement.sent.delete(seq - 60);
    controls.press = {};
  };
  const timer = window.setInterval(flush, 50);
  window.addEventListener("mousemove", mouse);
  window.addEventListener("mouseup", up);
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  // The one shortcut a page cannot stop: at least ask before Ctrl+W closes the match.
  const leaving = (e: BeforeUnloadEvent) => {
    if (m.gun && held.has("ControlLeft")) e.preventDefault();
  };
  window.addEventListener("beforeunload", leaving);
  window.addEventListener("blur", release);
  window.addEventListener("focusin", write);
  return () => {
    clearInterval(timer);
    flush = undefined;
    release();
    window.removeEventListener("mousemove", mouse);
    window.removeEventListener("mouseup", up);
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("keyup", key, true);
    window.removeEventListener("beforeunload", leaving);
    window.removeEventListener("blur", release);
    window.removeEventListener("focusin", write);
    document.removeEventListener("pointerlockchange", unlock);
    if (m.gun && document.pointerLockElement) document.exitPointerLock();
  };
}
