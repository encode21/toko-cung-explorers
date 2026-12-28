/** @jsxImportSource @/game/jsx */
import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { Group, Vector3, MathUtils, type Mesh, type MeshBasicMaterial, type Object3D } from "three";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { readParachuteGrip } from "../avatar/hand-grip";
import { useSceneryModel } from "../engine/model-memory";
import { gripBlade } from "./two-hands";
import { avatarFromSeed } from "@/identity/avatar";
import { useProfile } from "@/identity/profile-store";
import { useNet } from "@/net/net-store";
import { swords } from "../../../relay/arena-world.mjs";
import { impact, type Fighter, type Mob } from "./store";
import { Gun, Sword } from "./Weapons";
import { controls } from "./input";

const teamColors = ["#35caff", "#ff614e"];
function Health({ p, y }: { p: Mob | Fighter; y: number }) {
  const w = Math.max(0, p.hp / p.max);
  return (
    <Billboard position-y={y}>
      <Text fontSize={0.19} position-y={0.217} outlineWidth={0.023} outlineColor="#261b31">
        {p.name}
      </Text>
      <mesh>
        <planeGeometry args={[1.46, 0.135]} />
        <meshBasicMaterial color="#1c1833" />
      </mesh>
      <mesh position={[(w - 1) * 0.69, 0, 0.01]}>
        <planeGeometry args={[w * 1.38, 0.072]} />
        <meshBasicMaterial color={p.flash > 0 ? "white" : teamColors[p.team]!} />
      </mesh>
      {"poise" in p && (
        <mesh position={[((p.down > 0 ? 1 : p.stagger / p.poise) - 1) * 0.69, -0.1, 0.01]}>
          <planeGeometry args={[(p.down > 0 ? 1 : p.stagger / p.poise) * 1.38, 0.045]} />
          <meshBasicMaterial color={p.down > 0 ? "#fff3b0" : "#ffb52e"} />
        </mesh>
      )}
    </Billboard>
  );
}
function Shadow({ r }: { r: number }) {
  return (
    <mesh position-y={0.068} rotation-x={-Math.PI / 2}>
      <circleGeometry args={[r, 18]} />
      <meshBasicMaterial transparent opacity={0.4} color="#180d23" depthWrite={false} />
    </mesh>
  );
}
// The relay sends 15 snapshots/s. Bridge at most one interval with measured velocity.
function useActor(p: Fighter | Mob, position?: Vector3) {
  const group = useRef<Group>(null);
  const target = useMemo(() => new Vector3(), []);
  const frame = useRef({ sample: p, age: 0, first: true });
  const speed = useRef(0);
  useFrame((_, dt) => {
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
    const yaw = Math.PI - (position ? controls.yaw : p.yaw);
    const delta = yaw - g.rotation.y;
    if (state.first) g.rotation.y = yaw;
    else
      g.rotation.y +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * (position ? 32 : 21)));
    speed.current = state.first
      ? 0
      : Math.min(11, Math.hypot(g.position.x - x, g.position.z - z) / Math.max(dt, 0.001));
    state.first = false;
  });
  return { group, speed };
}

const FALLEN = 1.75;
/** Topple in half a second, lie still, then break up. Someone already down on arrival stays hidden. */
function useFall(hp: number) {
  const s = useRef({ t: hp > 0 ? 0 : FALLEN, fresh: hp > 0 });
  const state = s.current;
  if (hp > 0) state.fresh = true;
  return {
    fresh: state.fresh,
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
  mine,
  gun,
  position,
  floor,
}: {
  p: Fighter;
  mine: boolean;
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
  const { group, speed } = useActor(p, position);
  const fall = useFall(p.hp);
  const weapon = useRef<Group>(null),
    body = useRef<Group>(null);
  const hand = useMemo(() => new Vector3(), []);
  const arc = useRef<Mesh>(null),
    streak = useRef<MeshBasicMaterial>(null);
  const swing = useRef(0),
    guard = useRef(0),
    raise = useRef(0);
  const overhead = p.pose === "cut3" || p.pose.startsWith("heavy");
  const mirror = p.pose === "cut2" ? -1 : 1;
  // Wind up, cut fast, then recover: 0 at rest, 1 at the end of the stroke.
  const stroke = () => {
    const t = swing.current > 0 ? 1 - swing.current / p.swingMax : 1;
    return { t, cut: MathUtils.smoothstep(t, 0.1, 0.42), rest: MathUtils.smoothstep(t, 0.6, 1) };
  };
  useFrame((_, dt) => {
    const g = body.current!;
    const strafe = p.vx * Math.cos(p.yaw) + p.vz * Math.sin(p.yaw);
    g.rotation.z = MathUtils.damp(g.rotation.z, strafe * 0.014, 18, dt);
    g.rotation.x = MathUtils.damp(g.rotation.x, p.dash > 0 ? 0.36 : speed.current * 0.009, 20, dt);
    g.scale.y = MathUtils.damp(g.scale.y, p.slide > 0 ? 0.62 : p.dash > 0 ? 0.86 : 1, 26, dt);
    guard.current = MathUtils.damp(guard.current, Number(p.parry > 0), 27, dt);
    raise.current = MathUtils.damp(raise.current, Number(p.charge > 0.15), 14, dt);
    if (!self || performance.now() > impact.until) swing.current = Math.max(0, swing.current - dt);
    if (!gun) {
      const { cut, rest } = stroke();
      const twist = swing.current > 0 && !overhead ? (0.65 - cut * 1.5) * (1 - rest) : 0;
      g.rotation.y = MathUtils.damp(g.rotation.y, twist * mirror - raise.current * 0.5, 30, dt);
      if (swing.current > 0 && overhead) g.rotation.x += (cut * 0.34 - 0.12) * (1 - rest);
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
    if (p.swing > swing.current + 0.07) swing.current = p.swing;
    if (arc.current && streak.current) {
      const { t, cut } = stroke();
      arc.current.rotation.z = -0.85 + cut * 2.1 + (overhead ? 0.25 : 0);
      streak.current.opacity = Math.sin(Math.PI * Math.min(1, t / 0.7)) ** 2 * 0.8;
    }
  });
  function pose(scene: Object3D) {
    const g = body.current,
      held = weapon.current;
    if (!g || !held) return;
    if (!gun) {
      // Overhead blows fall from behind the head. The others sweep level, along the drawn arc.
      const { cut, rest } = stroke();
      const active = swing.current > 0 ? 1 - rest : 0;
      const high = Math.max(raise.current, overhead ? active : 0);
      const level = overhead ? 0 : active;
      const drop = swing.current > 0 ? cut : 0;
      const side = mirror * (cut * 2.6 - 1.3);
      const { lerp } = MathUtils;
      held.rotation.set(
        lerp(lerp(lerp(0.85, 1.45, level), -0.05 + drop * 1.85, high), 0.25, guard.current),
        0,
        lerp(lerp(lerp(-0.5, side, level), 0, high), 1.2, guard.current),
      );
      hand.set(
        lerp(0.04, -Math.sin(side) * 0.17, level) * (1 - high),
        lerp(lerp(-0.13, -0.04, level), 0.2 - drop * 0.34, high),
        lerp(0.3, 0.38, high),
      );
      gripBlade(scene, g, held, hand);
      return;
    }
    const right = scene.getObjectByName("RightArm");
    const sign = right ? 1 : -1;
    (right ?? scene.getObjectByName("RightUpperArm"))?.rotation.set(-1.16, 0, sign * 0.19);
    (scene.getObjectByName("RightElbow") ?? scene.getObjectByName("RightLowerArm"))?.rotation.set(
      -0.35,
      0,
      0,
    );
    (scene.getObjectByName("LeftArm") ?? scene.getObjectByName("LeftUpperArm"))?.rotation.set(
      -1.34,
      0,
      -sign * 0.34,
    );
    if (readParachuteGrip(scene, "Right", g, hand)) held.position.copy(hand);
    held.rotation.set(p.pitch, Math.PI, 0);
  }
  const aura = swords[p.kit]!.color;
  return (
    <group ref={group}>
      <Shadow r={0.55} />
      <group ref={body}>
        <BaseAvatarV2 playerAvatar avatar={avatar} speed={speed} sportPose={pose} />
        <group ref={weapon}>{gun ? <Gun kit={p.slot ? 4 : p.kit} /> : <Sword kit={p.kit} />}</group>
      </group>
      {fall.fresh && p.hp <= 0 && <Shards color={teamColors[p.team]!} />}
      {!self && p.hp > 0 && <Health p={p} y={2} />}
      {p.hp > 0 && (p.parry > 0 || p.shield > 0 || p.flash > 0) && (
        <mesh position-y={0.94}>
          <icosahedronGeometry args={[1.04, 1]} />
          <meshBasicMaterial
            wireframe
            color={p.flash > 0 ? "#ff6856" : aura}
            transparent
            opacity={0.38}
          />
        </mesh>
      )}
      {!gun && p.charge > 0.15 && (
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
      {!gun &&
        p.swing > 0 &&
        (!p.pose.startsWith("skill") || (p.pose === "skill1" && p.kit !== 4)) && (
          <mesh
            ref={arc}
            rotation={overhead ? [0, Math.PI / 2, 0] : [Math.PI / 2, 0.22 * mirror, 0]}
            scale-x={overhead ? 1 : mirror}
            position={[0, 1.06, 0.24]}
          >
            <ringGeometry
              args={[p.pose === "cut" || p.pose === "cut2" ? 1.88 : 1.6, 2.12, 30, 1, 0.32, 1.96]}
            />
            <meshBasicMaterial ref={streak} color={aura} transparent depthWrite={false} side={2} />
          </mesh>
        )}
    </group>
  );
}
const models = ["genderuwo", "buto-ijo", "raksasa-kaldera"];
function GuardianModel({ p }: { p: Mob }) {
  const { scene } = useSceneryModel("/assets/arena/" + models[p.type] + ".glb");
  const model = useMemo(() => scene.clone(), [scene]);
  const joints = useMemo(
    () => ({
      mask: model.getObjectByName("Mask")!,
      torso: model.getObjectByName("Torso")!,
      limbs: ["L", "R"].map((side) => ({
        leg: model.getObjectByName("Leg" + side)!,
        arm: model.getObjectByName("Arm" + side)!,
      })),
    }),
    [model],
  );
  const gait = useRef({ phase: 0, pace: 0 });
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime,
      step = gait.current;
    step.pace = MathUtils.damp(step.pace, Math.min(1, p.speed / 4), 15, dt);
    step.phase += step.pace * dt * (p.boss ? 7 : 10);
    const wind = p.wind > 0 ? 1 - p.wind / p.windMax : 0;
    const down = p.down > 0;
    // The sweep coils against the turn, then whips through a full circle.
    model.rotation.y =
      p.pose !== "spin"
        ? 0
        : p.wind > 0
          ? -0.7 * wind
          : p.swing > 0
            ? (1 - p.swing / 0.42) * 6.28
            : 0;
    const stride = Math.sin(step.phase) * step.pace;
    const bounce = (1 - Math.cos(step.phase * 2)) * 0.043 * step.pace;
    model.position.y = MathUtils.damp(model.position.y, down ? -0.62 : bounce, down ? 9 : 24, dt);
    model.rotation.z = MathUtils.damp(model.rotation.z, p.flash > 0 ? 0.1 : stride * 0.045, 21, dt);
    model.rotation.x = MathUtils.damp(
      model.rotation.x,
      down ? 0.62 : p.wind > 0 ? -0.26 * wind : p.swing * 0.95 + step.pace * 0.09,
      22,
      dt,
    );
    for (let i = 0; i < 2; i++) {
      const { leg, arm } = joints.limbs[i]!;
      const walk = stride * (i ? 0.52 : -0.52);
      leg.rotation.x = walk;
      const idle = -walk - 0.15 + 0.08 * Math.sin(t * 2);
      const raise = p.pose === "throw" && !i ? 0.75 : 2.44;
      const stroke = down
        ? 0.5
        : p.wind > 0
          ? -raise * Math.min(1, 0.12 + wind * 1.65)
          : idle - p.swing * 1.2;
      arm.rotation.x = MathUtils.damp(arm.rotation.x, stroke, p.swing > 0 ? 32 : 16, dt);
    }
    joints.mask.rotation.x = MathUtils.damp(
      joints.mask.rotation.x,
      Math.sin(3 * t) * 0.05 + (p.flash > 0 ? -0.29 : wind * 0.12),
      20,
      dt,
    );
    joints.torso.scale.y = 1 + Math.sin(3 * t) * 0.023;
  });
  return <primitive object={model} />;
}
export function Guardian({ p, locked }: { p: Mob; locked: boolean }) {
  const { group: ref } = useActor(p);
  const fall = useFall(p.hp);
  const trunk = useRef<Group>(null);
  const scale = p.boss ? (p.type === 2 ? 1.58 : 1.29) : 0.86;
  const stone = useRef<Mesh>(null);
  const flight = useRef(0);
  useFrame((_, dt) => {
    if (p.hp <= 0) {
      const { t, tip, gone } = fall.step(dt);
      trunk.current!.rotation.x = -1.42 * tip;
      trunk.current!.scale.setScalar(1 - gone);
      ref.current!.visible = t < FALLEN;
    }
    if (!stone.current) {
      flight.current = 0;
      return;
    }
    const t = (flight.current = Math.max(p.wind / p.windMax, flight.current - dt / p.windMax));
    stone.current.position.set(
      (p.x - p.aim.x) * t,
      t * 2 + Math.sin(t * Math.PI) * 3.6,
      (p.z - p.aim.z) * t,
    );
    stone.current.rotation.x = t * 7;
  });
  return (
    <>
      <group ref={ref} scale={scale}>
        <Shadow r={0.91} />
        {fall.fresh && p.hp <= 0 && <Shards color="#ff8a2b" size={2.1} />}
        <group ref={trunk}>
          <Suspense
            fallback={
              <mesh position-y={1.5}>
                <icosahedronGeometry args={[1.1]} />
                <meshStandardMaterial color="#8a5440" />
              </mesh>
            }
          >
            <GuardianModel p={p} />
          </Suspense>
        </group>
        {!p.boss && p.hp > 0 && <Health p={p} y={3.48} />}
        {p.hp > 0 &&
          [-1, 1].map((s) => (
            <mesh
              key={s}
              position={[s * 0.24, 2.412, 0.953]}
              rotation-z={s * 0.23}
              scale={[0.104, 0.04, 0.039]}
            >
              <octahedronGeometry />
              <meshBasicMaterial
                color={p.wind > 0 ? "#fffbd3" : p.type === 1 ? "#ffcf22" : "#ff3a0a"}
              />
            </mesh>
          ))}
        {locked && p.hp > 0 && (
          <mesh rotation-x={-Math.PI / 2} position-y={0.105}>
            <ringGeometry args={[1.26, 1.35, 32]} />
            <meshBasicMaterial color="#53fbff" />
          </mesh>
        )}
      </group>
      {p.hp > 0 && p.wind > 0 && (
        <group position={[p.aim.x, 0.096, p.aim.z]}>
          <mesh rotation-x={-Math.PI / 2}>
            <ringGeometry args={[p.area - 0.1, p.area, 36]} />
            <meshBasicMaterial color="#ff3722" />
          </mesh>
          <mesh rotation-x={-Math.PI / 2}>
            <circleGeometry args={[p.area, 36]} />
            <meshBasicMaterial
              color="#ff3d00"
              transparent
              opacity={0.61 - (p.wind / p.windMax) * 0.38}
            />
          </mesh>
          {p.pose === "throw" && (
            <mesh ref={stone}>
              <dodecahedronGeometry args={[0.53]} />
              <meshStandardMaterial color="#624354" emissive="#bd461c" flatShading />
            </mesh>
          )}
        </group>
      )}
    </>
  );
}
