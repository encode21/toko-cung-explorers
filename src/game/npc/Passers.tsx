/** @jsxImportSource @/game/jsx */
import { mobilityNow } from "@/game/mobility/store";
import { PersonCollider } from "@/game/physics/PersonCollider";
import { useNpcImpact } from "@/game/traffic/useNpcImpact";
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { NPC_AVATARS } from "@/identity/characters";
import { useRenderBudget, selectBudgetLow } from "@/game/engine/AdaptiveQuality";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { CrowdAvatar } from "./CrowdAvatar";
import { LodAvatar } from "@/game/npc/LodAvatar";
import { turnToward } from "@/game/npc/behavior";
import { residentPose, type GangResident } from "@/game/gang/ambient";
import { useSceneTime } from "../time/scene-time";
import { streetActivity, type Routine } from "./street-activity";
import { useGame } from "@/state/game-store";

/** A pedestrian walking back and forth between two points (scene-local x, z). Scenery only: no trades. */
export type Passer = {
  id: string;
  avatar: string;
  from: [number, number];
  to: [number, number];
  speed: number;
  offset: number;
  street?: boolean;
  pause?: number;
  yaw?: number;
  routine?: Routine;
};

function asResident(p: Passer): GangResident {
  return { ...p, scale: 1, pause: p.pause ?? 1.5, yaw: p.yaw ?? 0, activity: "Idle", walk: "Walk" };
}

function Walker({ passer, scenery }: { passer: Passer; scenery?: boolean }) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const { knocked } = useNpcImpact(passer.id, root, body, !!passer.street);
  const r = useRef(asResident(passer)).current;
  const animation = useRef<AvatarAnimation | undefined>("Walk");
  const speed = useRef(r.speed);
  const extraStride = useRef(0);
  const stop = useRef({ lap: -1, left: 0 });
  useFrame(({ clock }, dt) => {
    if (!root.current) return;
    if (knocked) {
      animation.current = "Idle";
      speed.current = 0;
      return;
    }
    const time = passer.street ? mobilityNow() / 1000 : clock.elapsedTime;
    const p = residentPose(r, time + extraStride.current);
    let action = passer.routine
      ? streetActivity(
          passer.routine,
          p.reverse,
          p.stoppedFor,
          useSceneTime.getState().minutes,
          p.lap,
        )
      : p.moving
        ? "Walk"
        : "Idle";
    // Advance the same route clock so a change of pace never moves the start point.
    if (action === "Run") extraStride.current += dt * 0.8;
    let yaw = !p.moving && passer.routine ? r.yaw : p.yaw;
    // Pause on the clear strip of pavement, alternating the leg and window each lap.
    if (scenery && (passer.routine === "shop" || passer.routine === "commute")) {
      const browsing = passer.routine === "shop";
      const pause = stop.current;
      const leg = p.lap + Math.floor(passer.offset);
      const remaining = -p.stoppedFor;
      const target = 2.4 + (leg % 3) * 1.45;
      if (
        p.reverse === (leg % 2 === 1) &&
        pause.lap !== p.lap &&
        remaining <= target &&
        remaining > target - dt
      ) {
        pause.lap = p.lap;
        pause.left = browsing ? 2.8 : 2.2;
      }
      if (pause.left > 0) {
        extraStride.current -= dt;
        pause.left -= dt;
        yaw = browsing ? r.yaw : p.yaw + 0.5;
        action = browsing && leg % 3 !== 0 ? "Idle" : "UsePhone";
      }
    }
    if (action === "Wave") {
      const [x, , z] = useGame.getState().playerPos;
      const dx = x - p.x,
        dz = z - p.z;
      if (dx * dx + dz * dz < 5 ** 2) yaw = Math.atan2(dx, dz);
      else action = "Idle";
    }
    root.current.position.set(p.x, passer.street ? 0.1 : 0, p.z);
    root.current.rotation.y = turnToward(root.current.rotation.y, yaw, dt);
    speed.current = p.moving && stop.current.left <= 0 ? r.speed * (action === "Run" ? 1.8 : 1) : 0;
    animation.current = action;
  });
  const look = NPC_AVATARS[passer.avatar];
  if (!look) return null;
  return (
    <>
      <group ref={root} name={`Passer:${passer.id}`} position={[passer.from[0], 0, passer.from[1]]}>
        <group ref={body}>
          {scenery ? (
            <OptionalAsset>
              <CrowdAvatar ambient avatarId={passer.avatar} animation={animation} speed={speed} />
            </OptionalAsset>
          ) : (
            <LodAvatar
              lodId={`passer:${passer.id}`}
              avatarId={passer.avatar}
              animation={animation}
              speed={speed}
            />
          )}
        </group>
      </group>
      {passer.street && <PersonCollider target={root} npcId={passer.id} disabled={knocked} />}
    </>
  );
}

/**
 * Pedestrians that pass by without buying anything. `origin` is the world position of the scene-local frame,
 * used only to render them while the player is within `distance`. Low render budget shows half of them.
 */
export function Passers({
  passers,
  origin = [0, 0, 0],
  distance = 45,
}: {
  passers: Passer[];
  origin?: [number, number, number];
  distance?: number;
}) {
  const low = useRenderBudget(selectBudgetLow);
  const [near, setNear] = useState(false);
  const wait = useRef(1);
  useFrame((_, dt) => {
    wait.current += dt;
    if (wait.current < 0.5) return;
    wait.current = 0;
    const [px, , pz] = useGame.getState().playerPos;
    const close = passers.some(
      (p) =>
        Math.hypot(
          px - origin[0] - (p.from[0] + p.to[0]) / 2,
          pz - origin[2] - (p.from[1] + p.to[1]) / 2,
        ) < distance,
    );
    if (close !== near) setNear(close);
  });
  if (!near) return null;
  return (
    <>
      {(low ? passers.filter((_, i) => i % 2 === 0) : passers).map((p) => (
        <Walker key={p.id} passer={p} />
      ))}
    </>
  );
}

const posts: Passer[] = [
  [-149, -665],
  [-408, -42],
  [96, -176],
].map(([x, z], i) => ({
  id: "police-" + i,
  avatar: "npc-polisi",
  from: [x!, z!],
  to: [x!, z!],
  speed: 0,
  offset: 0,
  street: true,
  yaw: i === 0 ? -2.1 : 1.6,
}));

/** Keep the police collidable. Scenery stays off the road and uses only the crowd mesh. */
export function StreetPolice() {
  return <NearbyPassers routes={posts} />;
}

export function NearbyPassers({
  routes,
  scenery = false,
}: {
  routes: Passer[];
  scenery?: boolean;
}) {
  const low = useRenderBudget(selectBudgetLow);
  const [near, setNear] = useState<Passer[]>([]);
  const checkAt = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < checkAt.current) return;
    checkAt.current = clock.elapsedTime + 0.4;
    const [x, , z] = useGame.getState().playerPos;
    const range = scenery ? (low || !useRenderBudget.getState().sharp ? 39 : 55) : 78;
    const distanceSquared = (p: Passer) => {
      const dx = x - (p.from[0] + p.to[0]) / 2;
      const dz = z - (p.from[1] + p.to[1]) / 2;
      return dx * dx + dz * dz;
    };
    const next = routes.filter((p) => distanceSquared(p) < range * range);
    const limit = low ? 1 : 3;
    if (scenery && next.length > limit) {
      // Favour an actor already in view so small movements don't swap the cast.
      const score = (p: Passer) => distanceSquared(p) * (near.includes(p) ? 0.65 : 1);
      next.sort((a, b) => score(a) - score(b));
      next.length = limit;
    }
    if (near.length !== next.length || next.some((p, i) => p !== near[i])) setNear(next);
  });
  return near.map((p) => <Walker key={p.id} passer={p} scenery={scenery} />);
}
