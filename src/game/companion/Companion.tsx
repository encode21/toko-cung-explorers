/** @jsxImportSource @/game/jsx */
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { useRapier } from "@react-three/rapier";
import { Vector3, type Camera, type Group, type Object3D } from "three";
import { ExplorerAvatar } from "@/game/avatar/ExplorerAvatar";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { useEasyJobs } from "@/game/easyjobs/store";
import { useFishing } from "@/game/fishing/state";
import { useMissions } from "@/game/missions/store";
import { mapDestination } from "@/game/navigation/map-destinations";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { createFollower, follow, type Follower } from "@/game/pets/model";
import { localOnFoot } from "@/game/pets/on-foot";
import { prologRoute } from "@/game/prolog/guidance";
import { beforePath } from "@/game/prolog/guest";
import { benniSpot, usePulang, v2 } from "@/game/prolog/pulang/steps";
import { useHome } from "@/game/home/store";
import { useProlog } from "@/game/prolog/store";
import { useTownEvents } from "@/game/town-events/store";
import { NpcLabel } from "@/game/world/NpcLabel";
import { useWorldMissions } from "@/game/world-missions/store";
import { COMPANION_LOOK } from "@/identity/characters";
import { useNpcConversation } from "@/hooks/use-npc-conversation";
import { useGameSettings } from "@/state/game-settings";
import { useGame } from "@/state/game-store";
import { gameUiBlocked } from "@/state/game-ui-store";
import { useHud } from "@/state/hud-store";
import {
  ARRIVED,
  COMPANION_NAME,
  HINT_SECONDS,
  askSpot,
  bubbleSpot,
  createWatch,
  watchPlayer,
} from "./model";
import { useNewcomer } from "./newcomer";
import "./companion.css";

type Goal = { key: string; at: readonly number[] | null; far: string; near: string };

function currentGoal(): Goal | null {
  const { waypoint } = useGame.getState();
  const prolog = useProlog.getState().data;
  const inProlog = !!prolog && !prolog.completedAt;
  const id = waypoint ?? (inProlog ? prologRoute() : null);
  const place = mapDestination(id);
  if (id && place)
    return {
      key: id,
      at: place.position,
      far: `Tujuan kita: ${place.label}. Ikuti panah, aku temani!`,
      near: "Sudah sampai! Ketuk tombol yang muncul.",
    };
  const say = (key: string, text: string) => ({ key, at: null, far: text, near: text });
  if (inProlog)
    return say(
      `prolog:${prolog.step}`,
      useHud.getState().prologOpen
        ? "Baca tugas di layar, lalu ketuk tombolnya ya."
        : "Bingung? Ketuk ikon Prolog untuk lihat tugas berikutnya.",
    );
  // A running job shows its own steps.
  if (
    useEasyJobs.getState().kuli ||
    useMissions.getState().session.active ||
    useTownEvents.getState().events.some((e) => e.status === "active")
  )
    return null;
  const main = useWorldMissions.getState().board?.journey?.main;
  if (!main) return null;
  return say(
    `journey:${main.label}`,
    main.kind === "claim"
      ? "Ada hadiah buat kamu! Ketuk kartu Tujuan untuk mengambilnya."
      : `Tujuan kita: ${main.label}. Ketuk kartu Tujuan, ya!`,
  );
}

const world = new Vector3();
function Friend() {
  const { world: physics, rapier } = useRapier();
  const root = useRef<Group>(null);
  const model = useRef<Group>(null);
  const player = useRef<Object3D | null>(null);
  const body = useRef<Follower | null>(null);
  const side = useRef(0);
  const ahead = useRef(0);
  const watch = useRef(createWatch());
  const sampled = useRef({ wait: 0, x: 0, z: 0, room: 0 });
  const speed = useRef(0);
  const animation = useRef<AvatarAnimation | undefined>(undefined);
  const bubble = useRef<HTMLButtonElement>(null);
  const talking = useNpcConversation();
  const [nudge, setNudge] = useState(false);
  const nudged = useRef(0);
  const [free, setFree] = useState(false);
  const [say, setSay] = useState<{ text: string; at: Goal["at"]; left: number } | null>(null);

  useFrame(({ scene, camera }, rawDelta) => {
    const g = root.current;
    if (!g) return;
    const delta = Math.min(rawDelta, 0.05);
    if (!player.current?.parent) player.current = scene.getObjectByName("Player") ?? null;
    const owner = player.current;
    const game = useGame.getState();
    const prolog = v2();
    // The homecoming is the player's alone: he introduces himself on the teras.
    const absent = !!prolog && (useHome.getState().inside || beforePath(prolog));
    g.visible =
      !!owner &&
      !absent &&
      !game.pendingTeleport &&
      !usePulang.getState().sleepMotion &&
      localOnFoot();
    if (!owner || !g.visible) {
      body.current = null;
      if (say) setSay(null);
      if (free) setFree(false);
      return;
    }
    owner.getWorldPosition(world);
    const feet: [number, number, number] = [world.x, world.y - 0.83, world.z];
    const yaw = owner.getObjectByName("CharacterVisual")?.parent?.rotation.y ?? game.playerYaw;
    const f = (body.current ??= createFollower(feet, yaw, 0, 1.4));
    const waiting = benniSpot();
    if (waiting) {
      // Restart the trail from here, so he walks over once the talk is done.
      Object.assign(f, createFollower(feet, yaw, 0, 1.4), { position: waiting });
      side.current = ahead.current = 0;
    } else follow(f, feet, yaw, delta, 1.4);

    // Walk beside the trail, not on it: straight behind, he would hide the player from the camera.
    const sin = Math.sin(f.yaw),
      cos = Math.cos(f.yaw);
    const s = sampled.current;
    s.wait -= delta;
    if (s.wait <= 0) {
      const hit = physics.castRay(
        new rapier.Ray(
          {
            x: f.position[0] + sin * ahead.current,
            y: f.position[1] + 0.9,
            z: f.position[2] + cos * ahead.current,
          },
          { x: cos, y: 0, z: -sin },
        ),
        1.25,
        true,
        rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS,
      );
      s.room = Math.max(0, (hit?.timeOfImpact ?? 1.25) - 0.35);
      const moving = Math.hypot(feet[0] - s.x, feet[2] - s.z) > 0.2;
      s.x = feet[0];
      s.z = feet[2];
      s.wait = 0.25;
      const busy =
        !!waiting ||
        talking ||
        gameUiBlocked() ||
        !!useHud.getState().sheet ||
        game.overlay !== "none" ||
        useFishing.getState().castStarted !== null;
      const goal = busy ? null : currentGoal();
      if (goal) {
        const distance = goal.at && Math.hypot(goal.at[0]! - feet[0], goal.at[2]! - feet[2]);
        const hint = watchPlayer(watch.current, goal.key, distance, moving, 0.25);
        if (hint) {
          setNudge(true);
          nudged.current = HINT_SECONDS;
        }
      } else watch.current.lost = Math.min(watch.current.lost, 0);
      if (busy && say) setSay(null);
      if (free === busy) setFree(!busy);
    }
    if (say && (say.left -= delta) <= 0) setSay(null);
    if (nudge && (nudged.current -= delta) <= 0) setNudge(false);

    side.current += waiting ? 0 : (s.room - side.current) * Math.min(1, delta * 5);
    // At rest he steps up level with the player, so both stay in view and his bubble is near the middle.
    ahead.current += waiting
      ? 0
      : ((f.speed < 0.2 ? 1.2 : 0) - ahead.current) * Math.min(1, delta * 3);
    const { x: fromX, z: fromZ } = g.position;
    g.position.set(
      f.position[0] + cos * side.current + sin * ahead.current,
      f.position[1],
      f.position[2] - sin * side.current + cos * ahead.current,
    );
    const step = Math.hypot(g.position.x - fromX, g.position.z - fromZ);
    // In a small room the camera can end up right behind him.
    if (model.current) model.current.visible = camera.position.distanceTo(g.position) > 2.6;
    speed.current = delta > 0 && step < 1 ? step / delta : 0;
    const still = f.speed < 0.2 && speed.current < 0.3;
    animation.current = waiting ? "Wave" : say && still ? "Talk" : undefined;
    // Standing still he looks at the player, and towards the goal while giving directions.
    const look = say?.at ?? feet;
    const face = still ? Math.atan2(look[0]! - g.position.x, look[2]! - g.position.z) : f.yaw;
    const turn = face - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 7);
  });

  const ask = () => {
    setNudge(false);
    const goal = currentGoal();
    const [x, , z] = useGame.getState().playerPos;
    const near = !!goal?.at && Math.hypot(goal.at[0]! - x, goal.at[2]! - z) < ARRIVED;
    setSay({
      text: goal?.[near ? "near" : "far"] ?? "Selesaikan dulu tugas yang aktif, ya!",
      at: goal?.at ?? null,
      left: HINT_SECONDS,
    });
  };

  /** DOM, not a 3D bubble: near a screen corner that would end up behind the HUD. */
  const placeBubble = (at: Object3D, camera: Camera, size: { width: number; height: number }) => {
    const px = (v: Vector3) => ((1 - v.y) / 2) * size.height;
    at.getWorldPosition(world);
    world.y -= 1;
    const chest = px(world.project(camera));
    at.getWorldPosition(world).project(camera);
    const x = ((world.x + 1) / 2) * size.width;
    if (!say) return askSpot(x, px(world), chest, size.width);
    const spot = bubbleSpot(x, px(world), chest, world.z > 1, size.width, size.height);
    if (bubble.current) {
      bubble.current.dataset["tail"] = spot.tail;
      bubble.current.style.setProperty("--lean", `${spot.lean}px`);
    }
    return [spot.x, spot.y];
  };

  return (
    <group ref={root} name="Companion" userData={{ ignoreCameraCollision: true, tapThrough: true }}>
      <group ref={model}>
        <OptionalAsset>
          <ExplorerAvatar avatar={COMPANION_LOOK} speed={speed} animation={animation} />
        </OptionalAsset>
        <NpcLabel text={COMPANION_NAME} />
      </group>
      {/* Layer 26: above the touch surface (25), under the joystick and menus. */}
      {free && (
        <Html position={[0, 1.95, 0]} calculatePosition={placeBubble} zIndexRange={[26, 26]}>
          <button
            type="button"
            className={say ? "companion-bubble" : "companion-ask"}
            data-hud-control
            data-nudge={nudge || undefined}
            aria-label={say ? undefined : `Tanya ${COMPANION_NAME}`}
            ref={bubble}
            onClick={(event) => {
              // Space is jump: do not leave the button focused.
              event.currentTarget.blur();
              if (say) setSay(null);
              else ask();
            }}
          >
            {say ? (
              <span role="status">
                <b>{COMPANION_NAME}</b>
                {say.text}
              </span>
            ) : (
              <span aria-hidden>?</span>
            )}
          </button>
        </Html>
      )}
    </group>
  );
}

/** Follows a newcomer on foot and speaks up when they stop heading for their goal. */
export function Companion() {
  const newcomer = useNewcomer();
  const shown = useGameSettings((s) => s.showQuest);
  return newcomer && shown ? <Friend /> : null;
}
