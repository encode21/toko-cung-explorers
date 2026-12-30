/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, type RootState } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { Group, Vector3, MathUtils, type Mesh, type MeshBasicMaterial, type Object3D } from "three";
import { DungeonOutfit } from "./DungeonOutfit";
import { Gunner } from "./Gunner";
import { useSceneryModel } from "../engine/model-memory";
import { guardianRig } from "./guardian-rig";
import { HIT_GLOW } from "./glare";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import {
  dungeonFacing,
  dungeonStride,
  dungeonStroke,
  fighterFlip,
  fighterStep,
  guardianScale,
  swordStep,
  turnHero,
} from "./dungeon-motion";
import { roleMotion, type RoleMotion } from "./role-motion";
import { BladeTrail } from "./BladeTrail";
import { gripBlade, gripPair } from "./two-hands";
import { avatarFromSeed } from "@/identity/avatar";
import { useProfile } from "@/identity/profile-store";
import { useNet } from "@/net/net-store";
import { riseTicks, swords } from "../../../relay/arena-world.mjs";
import { dungeonRole, impact, type Effect, type Fighter, type Mob } from "./store";
import { ElementalWeapons } from "./Weapons";
import { controls } from "./input";

const teamColors = ["#35caff", "#ff614e"];
/** A friend up close never covers the fight, and a foe far away stays readable. */
function Tag({ y, friend, children }: { y: number; friend?: boolean; children: ReactNode }) {
  const tag = useRef<Group>(null);
  useFrame(({ camera }) => {
    const g = tag.current!;
    const away = g.getWorldPosition(tagAt).distanceTo(camera.position);
    g.scale.setScalar(friend ? Math.min(1, away / 9) : Math.min(3, Math.max(0.6, away / 6)));
  });
  return (
    <Billboard ref={tag} position-y={y}>
      {children}
    </Billboard>
  );
}
const tagAt = new Vector3();
/** Only opponents have a health bar. */
function Mate({ p, color }: { p: Fighter; color: string }) {
  return (
    <Tag y={2} friend>
      <Text fontSize={0.21} color={color} outlineWidth={0.023} outlineColor="#261b31">
        {p.name}
      </Text>
    </Tag>
  );
}
function Health({
  p,
  y,
  color = teamColors[p.team]!,
}: {
  p: Mob | Fighter;
  y: number;
  color?: string;
}) {
  const w = Math.max(0, p.hp / p.max);
  return (
    <Tag y={y}>
      <Suspense fallback={null}>
        <Text fontSize={0.19} position-y={0.217} outlineWidth={0.023} outlineColor="#261b31">
          {"poise" in p && p.type < 5 ? "Tk. " + (p.type + 1) + " · " : ""}
          {p.name}
        </Text>
      </Suspense>
      <mesh>
        <planeGeometry args={[1.46, 0.135]} />
        <meshBasicMaterial color="#1c1833" />
      </mesh>
      <mesh position={[(w - 1) * 0.69, 0, 0.01]}>
        <planeGeometry args={[w * 1.38, 0.072]} />
        <meshBasicMaterial color={p.flash > 0 ? "white" : color} />
      </mesh>
      {"poise" in p && (
        <mesh position={[((p.down > 0 ? 1 : p.stagger / p.poise) - 1) * 0.69, -0.1, 0.01]}>
          <planeGeometry args={[(p.down > 0 ? 1 : p.stagger / p.poise) * 1.38, 0.045]} />
          <meshBasicMaterial color={p.down > 0 ? "#fff3b0" : "#ffb52e"} />
        </mesh>
      )}
    </Tag>
  );
}
function Shadow({ r, grounded = false }: { r: number; grounded?: boolean }) {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    const root = mesh.current?.parent;
    if (grounded && root) mesh.current!.position.y = (0.068 - root.position.y) / root.scale.y;
  });
  return (
    <mesh ref={mesh} position-y={0.068} rotation-x={-Math.PI / 2}>
      <circleGeometry args={[r, 18]} />
      <meshBasicMaterial transparent opacity={0.4} color="#180d23" depthWrite={false} />
    </mesh>
  );
}
// The relay sends 15 snapshots/s. Bridge at most one interval with measured velocity.
function useActor(p: Fighter | Mob, position?: Vector3, dungeon = false) {
  const group = useRef<Group>(null);
  const target = useMemo(() => new Vector3(), []);
  const frame = useRef({ sample: p, age: 0, first: true, facing: p.yaw });
  const turn = useRef({ yaw: 0, speed: 0 });
  const speed = useRef(0);
  const travel = useMemo(() => new Vector3(), []);
  function follow(_: RootState, dt: number) {
    const g = group.current!,
      state = frame.current;
    if (p !== state.sample) {
      state.sample = p;
      state.age = 0;
    }
    const x = g.position.x,
      z = g.position.z;
    if (position) g.position.copy(position);
    else {
      const t = Math.min(1 / 15, state.age);
      target.set(p.x + p.vx * t, p.y + ("vy" in p ? p.vy * t : 0), p.z + p.vz * t);
      state.age += dt;
      if (state.first || g.position.distanceTo(target) > 4) g.position.copy(target);
      else g.position.lerp(target, 1 - Math.exp(-26 * dt));
    }
    if (dungeon && "parry" in p)
      state.facing = dungeonFacing(state.facing, p, position ? controls : undefined);
    else state.facing = position ? controls.yaw : p.yaw;
    const yaw = Math.PI - state.facing;
    const delta = yaw - g.rotation.y;
    if (!state.first && dungeon && !p.swing && p.hp > 0) {
      turnHero(turn.current, yaw, dt);
      g.rotation.y = turn.current.yaw;
    } else {
      // Attacks still line up with the server's contact frame.
      if (state.first) g.rotation.y = yaw;
      else
        g.rotation.y +=
          Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * (position ? 32 : 21)));
      turn.current.yaw = g.rotation.y;
      turn.current.speed = 0;
    }
    speed.current = state.first
      ? 0
      : Math.min(11, Math.hypot(g.position.x - x, g.position.z - z) / Math.max(dt, 0.001));
    if (dungeon) {
      // Use the rendered displacement, including local prediction and sideways dodges.
      target.set(g.position.x - x, 0, g.position.z - z);
      if (state.first || target.lengthSq() > 16) travel.setScalar(0);
      else {
        target.setLength(speed.current).applyAxisAngle(g.up, -g.rotation.y);
        travel.lerp(target, 1 - Math.exp(-18 * dt));
      }
    }
    state.first = false;
  }
  // Dungeon order: local prediction (-1), travel, stance, avatar mixer and blade trail.
  useFrame(follow, dungeon ? -0.75 : 0);
  return { group, speed, travel, turn };
}

const FALLEN = 1.75;
/** Topple, settle, then fade only for actors that leave the field. */
function useFall(hp: number) {
  const s = useRef({ t: hp > 0 ? 0 : FALLEN, fresh: hp > 0 });
  const state = s.current;
  if (hp > 0) state.fresh = true;
  return {
    fresh: state.fresh,
    get elapsed() {
      return state.t;
    },
    step(dt: number) {
      const t = (state.t += dt);
      const k = Math.min(1, t / 0.46);
      // Land, rebound a little, settle.
      const tip =
        k * k + (t > 0.46 && t < 0.72 ? -0.06 * Math.sin(((t - 0.46) / 0.26) * Math.PI) : 0);
      return { t, tip, gone: MathUtils.smoothstep(t, 1.15, FALLEN - 0.05) * 0.98 };
    },
    rise() {
      const was = state.t > 0;
      state.t = 0;
      return was;
    },
  };
}
const shards = Array.from({ length: 16 }, (_, i) => {
  const a = i * 2.4,
    out = 1.1 + ((i * 7) % 5) * 0.42;
  return { x: Math.cos(a) * out, z: Math.sin(a) * out, y: 2.6 + ((i * 3) % 4) * 0.8 };
});
/** A burst at the hit, then motes that rise as the body breaks up. */
function Shards({ color, size = 1 }: { color: string; size?: number }) {
  const group = useRef<Group>(null);
  const age = useRef(0);
  useFrame((_, dt) => {
    const t = (age.current += dt);
    group.current!.children.forEach((o, i) => {
      const v = shards[i]!;
      const late = i % 2 ? t - 1.15 : t;
      o.visible = late > 0 && late < 0.75;
      if (!o.visible) return;
      if (i % 2) o.position.set(v.x * 0.32, 0.15 + late * v.y * 0.55, v.z * 0.32);
      else
        o.position.set(v.x * late * 2.1, 0.95 + v.y * late - 6.5 * late * late, v.z * late * 2.1);
      o.rotation.set(t * 7 + i, t * 5, 0);
      o.scale.setScalar(0.095 * (1 - late / 0.75));
    });
  });
  return (
    <group ref={group} scale={size}>
      {shards.map((_, i) => (
        <mesh key={i} visible={false}>
          <octahedronGeometry />
          <meshBasicMaterial color={i % 4 === 0 ? "#fff3cf" : color} />
        </mesh>
      ))}
    </group>
  );
}

export function Hero({
  p,
  splash,
  still,
  mine,
  mate,
  dungeon,
  gun,
  position,
  floor,
}: {
  p: Fighter;
  splash?: Effect | undefined;
  still: boolean;
  mine: boolean;
  /** On your side. */
  mate: boolean;
  dungeon: boolean;
  gun: boolean;
  /** Your own predicted position, when you see yourself. */
  position?: Vector3 | undefined;
  /** Ground height to land on when down. */
  floor: number;
}) {
  const self = !!position;
  const own = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar);
  const other = useNet((s) => s.roster.find((v) => v.id === p.connection)?.avatar);
  const avatar = useMemo(
    () => (mine ? own : other) ?? avatarFromSeed(p.id),
    [other, own, mine, p.id],
  );
  const { group, speed, travel, turn: pivotTurn } = useActor(p, position, dungeon);
  const stride = useRef<ReturnType<typeof dungeonStride> | null>(null);
  const frameTime = useRef(0);
  const motion = useRef<RoleMotion | undefined>(undefined);
  const dodge = useRef(0);
  const fall = useFall(p.hp);
  const blast = useRef({ id: -1, age: 0 });
  const role = dungeonRole(p.kit, dungeon);
  const dual = role === "Assassin";
  const weapon = useRef<Group>(null),
    offhand = useRef<Group>(null),
    spin = useRef<Group>(null),
    body = useRef<Group>(null);
  const hand = useMemo(() => new Vector3(), []);
  const arc = useRef<Mesh>(null),
    streak = useRef<MeshBasicMaterial>(null);
  const swing = useRef(0),
    lastPose = useRef(""),
    lastSwing = useRef(0),
    guard = useRef(0),
    raise = useRef(0);
  // Casters hold the staff up for as long as the spell lasts. A tanker stays behind the shield.
  const calls =
    dungeon &&
    (p.pose === "chant" ||
      (role === "Mage" && ["skill2", "skill3"].includes(p.pose)) ||
      (role === "Support" && ["skill1", "skill3"].includes(p.pose)));
  const braced = dungeon && role === "Tanker" && ["brace", "skill2", "skill3"].includes(p.pose);
  const level =
    dungeon && ((role === "Fighter" && p.pose !== "skill3") || (dual && p.pose === "skill1"));
  const overhead =
    p.pose === "cut3" ||
    p.pose === "skill3" ||
    p.pose.startsWith("heavy") ||
    (dungeon &&
      (["vault", "plunge", "launch"].includes(p.pose) ||
        (!level && ["skill1", "skill2"].includes(p.pose))));
  const mirror = p.pose === "cut2" || p.pose === "skycut" ? 1 : -1;
  const melee =
    !gun &&
    role !== "Mage" &&
    role !== "Support" &&
    (p.pose.startsWith("cut") || p.pose.startsWith("heavy"));
  const aerial =
    role === "Fighter" &&
    !still &&
    (p.pose === "launch" || p.pose === "skycut" || p.pose === "plunge");
  const footwork = (t: number) => {
    if (motion.current) return motion.current;
    if (t >= 1) return;
    if (melee) return swordStep(p.pose, t);
    return role === "Fighter" ? fighterStep(p.pose, t) : undefined;
  };
  const slashing =
    !gun &&
    p.swing > 0 &&
    !calls &&
    !braced &&
    !["vault", "rush", "plunge", "vanish"].includes(p.pose) &&
    (dungeon || (p.pose !== "skill2" && !(p.pose === "skill1" && p.kit === 4)));
  // Wind up, cut fast, then recover: 0 at rest, 1 at the end of the stroke.
  const stroke = () => {
    const t = swing.current > 0 ? 1 - swing.current / p.swingMax : 1;
    if (dungeon) return dungeonStroke(t);
    return {
      t,
      cut: MathUtils.smoothstep(t, 0.1, 0.42),
      rest: MathUtils.smoothstep(t, 0.6, 1),
      pitch: 0,
    };
  };
  function stance({ clock }: RootState, dt: number) {
    const g = body.current!;
    if (gun) {
      // Recoil is visual only. Keep the hitbox and prediction at the relay position.
      const kick = spin.current!;
      if (splash && !still) {
        const b = blast.current;
        b.age = b.id === splash.id ? Math.max(splash.age, b.age + dt) : splash.age;
        b.id = splash.id;
        const t = Math.min(1, b.age / 0.34);
        const power =
          (0.4 + Math.min(1, (splash.amount ?? 0) / 90) * 0.6) *
          Math.sin(Math.PI * Math.sqrt(t)) *
          (1 - t);
        const yaw = (splash.yaw ?? 0) - group.current!.rotation.y;
        const x = Math.sin(yaw) * power,
          z = Math.cos(yaw) * power;
        kick.position.set(x * 0.38, power * 0.22, z * 0.38);
        kick.rotation.set(z * 0.45, 0, -x * 0.45);
      } else if (blast.current.id !== -1) {
        blast.current.id = -1;
        kick.position.set(0, 0, 0);
        kick.rotation.set(0, 0, 0);
      }
    }
    if (!gun) {
      frameTime.current = dt;
      stride.current?.restore();
    }
    if (dungeon) {
      if (p.hp <= 0) {
        const { t, tip } = fall.step(dt);
        const lean = still ? 1 : tip;
        speed.current = swing.current = guard.current = raise.current = dodge.current = 0;
        spin.current!.rotation.set(0, 0, 0);
        spin.current!.position.set(0, 0, 0);
        g.rotation.set(-1.49 * lean, 0, 0.14 * lean);
        // Keep the full-size body on the relay's last position, even after spectating starts.
        group.current!.position.set(p.x, Math.max(floor, p.y - 11 * t * t) + 0.24 * lean, p.z);
        group.current!.rotation.y = Math.PI - p.yaw;
        return;
      }
      dodge.current = MathUtils.damp(dodge.current, Number(p.dash > 0), p.dash > 0 ? 29 : 14, dt);
    } else {
      const strafe = p.vx * Math.cos(p.yaw) + p.vz * Math.sin(p.yaw);
      g.rotation.z = MathUtils.damp(
        g.rotation.z,
        strafe * 0.014 + (gun ? p.lean * 0.38 : 0),
        18,
        dt,
      );
      g.rotation.x = MathUtils.damp(
        g.rotation.x,
        p.dash > 0 ? 0.36 : speed.current * 0.009,
        20,
        dt,
      );
      if (!gun) g.scale.y = MathUtils.damp(g.scale.y, p.dash > 0 ? 0.86 : 1, 26, dt);
    }
    const casting = p.swing > 0;
    guard.current = MathUtils.damp(guard.current, Number(p.parry > 0), 27, dt);
    raise.current = MathUtils.damp(raise.current, Number(p.charge > 0.15), 14, dt);
    g.visible = !(dungeon && p.hp > 0 && casting && p.pose === "vanish");
    if (!self || aerial || performance.now() > impact.until)
      swing.current = Math.max(0, swing.current - dt);
    if (dungeon) {
      // A repeated snapshot must not rewind the wrist or restart a finished cut.
      if (p.swing > lastSwing.current || p.pose !== lastPose.current || (p.dash > 0 && !p.swing))
        swing.current = p.swing;
      lastPose.current = p.pose;
      lastSwing.current = p.swing;
    }
    if (!dungeon && p.swing > swing.current + 0.07) swing.current = p.swing;
    if (!gun) {
      const { t, cut, rest, pitch } = stroke();
      motion.current =
        role && role !== "Fighter"
          ? roleMotion(
              role,
              casting ? p.pose : "",
              t,
              still ? 0 : clock.elapsedTime,
              travel.length() * 0.036 + dodge.current * 0.29,
              guard.current,
              raise.current,
              p.swingMax,
            )
          : undefined;
      const step = footwork(t);
      if (dungeon) {
        const turn =
          (step?.turn ??
            (overhead ? cut * 0.98 - 0.47 : mirror * (0.69 - cut * 1.59)) * (1 - rest)) +
          (motion.current ? 0 : -raise.current * rest * 0.5);
        const rotate = p.pose === "whirl" || (role === "Fighter" && p.pose === "skill2");
        // Rotate around the waist. The camera, shadow and hitbox stay on the relay trajectory.
        const flip = aerial ? fighterFlip(p.pose, t) : 0;
        const pivot = spin.current!;
        pivot.rotation.x = flip;
        pivot.rotation.y = rotate
          ? -2 * Math.PI * (dual ? t : MathUtils.smoothstep(t, 0, 0.94))
          : 0;
        pivot.position.set(0, 0.86 * (1 - Math.cos(flip)), -0.86 * Math.sin(flip));
        const lean = travel.z * (0.006 + dodge.current * 0.018) - p.flash * 1.35;
        const dive =
          aerial && p.pose === "plunge" ? 0.44 : aerial && p.pose === "launch" ? -0.22 : 0;
        g.rotation.x = MathUtils.damp(
          g.rotation.x,
          lean + dive + (step?.lean ?? pitch * (overhead ? 1 : 0.55)),
          24,
          dt,
        );
        // Lead a change of direction with the shoulders while the feet step through it.
        const lead = pivotTurn.current.speed * 0.021;
        g.rotation.y = MathUtils.damp(g.rotation.y, turn + lead + travel.x * 0.026, 30, dt);
        g.rotation.z = MathUtils.damp(
          g.rotation.z,
          -travel.x * (0.014 + dodge.current * 0.017) + (step?.roll ?? -turn * 0.14),
          22,
          dt,
        );
      } else {
        const twist = swing.current > 0 && !overhead ? (0.65 - cut * 1.5) * (1 - rest) : 0;
        const turn = (step?.turn ?? twist * mirror) + raise.current * 0.5;
        g.rotation.y = MathUtils.damp(g.rotation.y, turn, 30, dt);
        if (step && swing.current > 0) {
          g.rotation.x = MathUtils.damp(g.rotation.x, step.lean, 30, dt);
          g.rotation.z = MathUtils.damp(g.rotation.z, step.roll, 30, dt);
        } else if (swing.current > 0 && overhead) g.rotation.x += (cut * 0.34 - 0.12) * (1 - rest);
      }
    }
    if (p.hp <= 0) {
      const { t, tip, gone } = fall.step(dt);
      g.rotation.set(-1.5 * tip, 0, 0.12 * tip);
      g.scale.setScalar(1 - gone);
      const outer = group.current!;
      outer.position.y = Math.max(floor, p.y - 11 * t * t) + 0.17 * tip;
      outer.visible = t < FALLEN;
    } else {
      if (fall.rise()) g.scale.setScalar(1);
      group.current!.visible = true;
    }
    if (arc.current && streak.current) {
      const { t, cut } = stroke();
      arc.current.rotation.z = -0.85 + cut * 2.1 + (overhead ? 0.25 : 0);
      streak.current.opacity = Math.sin(Math.PI * Math.min(1, t / 0.7)) ** 2 * 0.8;
    }
  }
  useFrame(stance, gun ? 0 : -0.5);
  function pose(scene: Object3D) {
    const g = body.current,
      held = weapon.current;
    if (!g || !held) return;
    if (!gun) {
      const { t, cut, rest } = stroke();
      const active = swing.current > 0 ? 1 - rest : 0;
      if (dungeon || (melee && active > 0 && p.hp > 0)) {
        if (stride.current?.scene !== scene)
          stride.current = scene.getObjectByName("LeftLeg") ? dungeonStride(scene) : null;
        if (stride.current && p.hp <= 0) {
          stride.current.fall(still ? 1 : fall.elapsed);
          stride.current.wield(
            g,
            held,
            "fallen",
            1,
            false,
            0,
            0,
            0,
            still ? 1 : frameTime.current,
            offhand.current,
            dual,
          );
          return;
        }
        const step = footwork(t);
        const plant = active * (0.35 + cut * 0.65);
        const drop = dodge.current * 0.17 + guard.current * 0.06 + raise.current * 0.09;
        stride.current?.apply(
          g.quaternion,
          travel,
          drop + (step?.bend ?? plant * (overhead ? 0.14 : 0.085)),
          step?.plant ?? plant * mirror,
          MathUtils.smoothstep(group.current!.position.y, 0, 1.1),
          step,
          aerial ? Math.sin(spin.current!.rotation.x / 2) ** 2 : 0,
          pivotTurn.current.speed,
        );
        if (dungeon && stride.current) {
          stride.current.wield(
            g,
            held,
            p.pose,
            t,
            overhead,
            guard.current,
            raise.current,
            travel.length() * 0.036 + dodge.current * 0.29,
            frameTime.current,
            offhand.current,
            dual,
            role === "Fighter" || role === "Tanker",
            motion.current,
          );
          return;
        }
      }
      if (offhand.current) return gripPair(scene, g, held, offhand.current, dual);
      // Overhead blows fall from behind the head. The others sweep level, along the drawn arc.
      const lifted = dungeon && (p.pose === "vault" || p.pose === "plunge");
      const high = Math.max(raise.current, lifted ? 1 : overhead ? active : 0);
      const level = overhead ? 0 : active;
      const drop = lifted ? 0 : p.pose === "launch" ? 1 - cut : swing.current > 0 ? cut : 0;
      const side = mirror * (cut * 2.6 - 1.3);
      const carry = dungeon ? (travel.length() * 0.036 + dodge.current * 0.29) * (1 - level) : 0;
      const { lerp } = MathUtils;
      held.rotation.set(
        lerp(lerp(lerp(2.05, 1.45, level) + carry, -0.05 + drop * 1.85, high), 0.25, guard.current),
        0,
        lerp(lerp(lerp(0.88, side, level) + carry, 0, high), -1.2, guard.current),
      );
      hand.set(
        (lerp(-0.12, -Math.sin(side) * 0.17, level) - carry * 0.17) * (1 - high),
        lerp(lerp(-0.13, -0.04, level), 0.2 - drop * 0.34, high),
        lerp(0.3, 0.38, high),
      );
      gripBlade(scene, g, held, hand);
      return;
    }
  }
  const marker = gun ? "#f5e7c9" : teamColors[p.team]!;
  const aura = gun ? marker : swords[p.kit]!.color;
  const trail =
    p.hp > 0 &&
    (p.dash > 0 || (aerial && p.y > 0) || (slashing && (p.y > 0 || p.swing > p.swingMax * 0.43)));
  return (
    <group ref={group}>
      <Shadow r={0.55} grounded={dungeon} />
      <group ref={spin}>
        <group ref={body}>
          {gun ? (
            <Suspense fallback={null}>
              <Gunner
                player={p}
                avatar={avatar}
                speed={speed}
                kit={p.slot ? 4 : p.kit}
                outfit={p.outfit ?? 0}
              />
            </Suspense>
          ) : (
            <>
              <DungeonOutfit
                avatar={avatar}
                outfit={dungeon ? p.outfit : undefined}
                speed={speed}
                sportPose={pose}
              />
              <ElementalWeapons kit={p.kit} role={role} main={weapon} offhand={offhand} />
            </>
          )}
        </group>
      </group>
      {!dungeon && fall.fresh && p.hp <= 0 && <Shards color={marker} />}
      {!self &&
        p.hp > 0 &&
        (mate ? <Mate p={p} color={marker} /> : <Health p={p} y={2} color={marker} />)}
      {p.hp > 0 && (p.parry > 0 || p.shield > 0 || (!dungeon && !splash && p.flash > 0)) && (
        <mesh position-y={0.94}>
          <icosahedronGeometry args={[1.04, 1]} />
          <meshBasicMaterial
            wireframe
            color={p.flash > 0 ? (gun ? "white" : "#ff6856") : aura}
            transparent
            opacity={0.38}
          />
        </mesh>
      )}
      {!gun && p.hp > 0 && p.charge > 0.15 && (
        <mesh position-y={0.1} rotation-x={-Math.PI / 2}>
          <ringGeometry
            args={[0.62, p.charge >= 1.1 ? 0.92 : p.charge >= 0.45 ? 0.76 : 0.66, 32]}
          />
          <meshBasicMaterial
            color={p.charge >= 1.1 ? "#ffffff" : aura}
            transparent
            opacity={p.charge >= 0.45 ? 0.9 : 0.45}
          />
        </mesh>
      )}
      {dungeon && (
        <BladeTrail
          weapon={weapon}
          color={aura}
          active={trail && (!dual || mirror < 0)}
          dagger={dual}
        />
      )}
      {dual && (
        <BladeTrail
          weapon={offhand}
          color={aura}
          active={trail && (mirror > 0 || overhead || p.dash > 0)}
          dagger
        />
      )}
      {slashing && !dungeon && (
        <mesh
          ref={arc}
          rotation={overhead ? [0, Math.PI / 2, 0] : [Math.PI / 2, 0.22 * mirror, 0]}
          scale-x={overhead ? 1 : mirror}
          position={[0, 1.06, 0.24]}
        >
          <ringGeometry
            args={[p.pose === "cut" || p.pose === "cut2" ? 1.88 : 1.6, 2.12, 30, 1, 0.32, 1.96]}
          />
          <meshBasicMaterial
            toneMapped={false}
            ref={streak}
            color={aura}
            transparent
            depthWrite={false}
            side={2}
          />
        </mesh>
      )}
    </group>
  );
}
const models = [
  "genderuwo.glb?v=giants3",
  "buto-ijo.glb?v=wild4",
  "raksasa-kaldera.glb?v=crater5",
  "resi-embun.glb",
  "batara-gerhana.glb",
];
// The archer and the healer are genderuwo with their own gear, so the big model loads once.
const gear = ["gear-pemanah.glb", "gear-dukun.glb"];
function Gear({ body, file }: { body: Object3D; file: string }) {
  const { scene } = useSceneryModel("/assets/arena/" + file);
  useEffect(() => {
    const parts = scene.children.map((part) => part.clone());
    for (const part of parts) body.getObjectByName(part.name)?.add(part);
    return () => parts.forEach((part) => part.removeFromParent());
  }, [scene, body]);
  return null;
}
function GuardianModel({ p, scale, still }: { p: Mob; scale: number; still: boolean }) {
  const extra = gear[p.type - 5];
  const species = extra ? 0 : p.type;
  const { scene } = useSceneryModel("/assets/arena/" + models[species]);
  const rig = useMemo(() => guardianRig(scene, species, still), [scene, species, still]);
  useEffect(() => () => rig.dispose(), [rig]);
  // Ice holds the last pose.
  useFrame((_, dt) => {
    if (!(p.frozen > 0 && p.hp > 0))
      rig.pose(p, dt, scale, HIT_GLOW[still ? "LOW" : useRenderBudget.getState().tier]);
  });
  return (
    <>
      <primitive object={rig.model} />
      {extra && <Gear body={rig.model} file={extra} />}
    </>
  );
}
export function Guardian({ p, locked, still }: { p: Mob; locked: boolean; still: boolean }) {
  const { group: ref } = useActor(p);
  const fall = useFall(p.hp);
  const trunk = useRef<Group>(null);
  const scale = guardianScale(p);
  useFrame(({ camera }, dt) => {
    if (p.hp > 0) {
      if (fall.rise()) trunk.current!.scale.setScalar(1);
      ref.current!.visible =
        p.rise !== riseTicks(p.boss) &&
        camera.position.distanceToSquared(ref.current!.position) < 66 * 66;
      trunk.current!.rotation.x = still ? 0 : -Math.min(0.86, ref.current!.position.y * 0.42);
    }
    if (p.hp <= 0) {
      const { t } = fall.step(dt);
      ref.current!.position.y = Math.max(0, p.y - 11 * t * t);
      trunk.current!.scale.setScalar(1 - MathUtils.smoothstep(t, 0.12, 0.39));
      ref.current!.visible = t < 0.39;
    }
  });
  return (
    <>
      <group ref={ref} scale={scale}>
        <Shadow r={0.91} grounded />
        <group ref={trunk}>
          <Suspense
            fallback={
              p.rise ? null : (
                <mesh position-y={1.5}>
                  <icosahedronGeometry args={[1.1]} />
                  <meshStandardMaterial color="#8a5440" />
                </mesh>
              )
            }
          >
            <GuardianModel p={p} scale={scale} still={still} />
          </Suspense>
        </group>
        {!p.boss && !p.rise && p.hp > 0 && <Health p={p} y={3.48} />}
        {locked && !p.rise && p.hp > 0 && (
          <mesh rotation-x={-Math.PI / 2} position-y={0.105}>
            <ringGeometry args={[1.26, 1.35, 32]} />
            <meshBasicMaterial color="#53fbff" />
          </mesh>
        )}
      </group>
      {p.hp > 0 &&
        p.wind > 0 &&
        p.pose !== "mend" &&
        [p.aim, ...(p.marks ?? [])].map(({ x, z }, i) => (
          // White and magenta appear nowhere else on the lava floor.
          <group key={i} position={[x, 0.096, z]}>
            <mesh rotation-x={-Math.PI / 2}>
              <ringGeometry args={[p.area - 0.1, p.area, 36]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
            <mesh rotation-x={-Math.PI / 2}>
              <circleGeometry args={[p.area, 36]} />
              <meshBasicMaterial
                color="#ff1fa8"
                toneMapped={false}
                transparent
                opacity={0.61 - (p.wind / p.windMax) * 0.38}
              />
            </mesh>
          </group>
        ))}
    </>
  );
}
