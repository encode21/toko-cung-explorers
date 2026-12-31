/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Billboard, Text } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  type Camera,
  Group,
  Mesh,
  Quaternion,
  PerspectiveCamera,
  Vector3,
} from "three";
import {
  beginMove,
  eyeHeight,
  fields,
  ground,
  leanOf,
  loud,
  motion,
  rayMap,
  riseTicks,
  swords,
  usable,
  wallNear,
  weapons,
} from "../../../relay/arena-world.mjs";
import { impact, useArena, observer, type Effect, type Fighter, type Match } from "./store";
import { controls, gunView, movement } from "./input";
import { Battleground } from "./Battleground";
import { Field } from "./Field";
import { Guardian, Hero } from "./Actors";
import { Gun, useGunModel, useHands } from "./Weapons";
import {
  gunPoses,
  newTrigger,
  pullTrigger,
  punch,
  reloadPose,
  slotOf,
  spring,
  swapTrigger,
} from "./gun-motion";
import { createPrediction } from "./prediction";
import { ArenaLineup } from "./ArenaLineup";
import { useArenaModel } from "./use-arena-avatar";
import { useGear } from "./Gunner";
import { FieldHands, GrenadeHands, KnifeHands } from "./Hands";
import { useSceneryModel } from "../engine/model-memory";
import { modelOf } from "./surface";
import { sound, warmBlade } from "./sounds";
import { DungeonEffects } from "./DungeonEffects";
import { Shots, type Eject } from "./Shots";
import { Bomb, BombCase, Grenade, Zone } from "./Objectives";
import { Smoke } from "./Smoke";
import { useReplay, type Clip } from "./replay";

function EffectView({
  e,
  m,
  id,
  eyes,
  replay,
}: {
  e: Effect;
  m: Match;
  id: string;
  /** Whose view the camera follows. */
  eyes: string | undefined;
  replay: boolean;
}) {
  const camera = useThree((s) => s.camera);
  const p = m.players.find((p) => p.id === e.actor);
  const kit = p?.slot ? 4 : (p?.kit ?? 0);
  const own = e.actor === id;
  const dungeon = m.mode === "hunt";
  const placed = ["boom", "blast", "smoke"].includes(e.kind);
  // Your own shot already sounded on the trigger. The relay only confirms the hit.
  const heard =
    own && e.kind === "hit"
      ? e.head
        ? "head"
        : "mark"
      : e.kind === "stab"
        ? own
          ? "mark"
          : ""
        : // Shots.tsx knows what the blade scraped over.
          e.kind === "scratch" || (own && e.kind === "shot")
          ? ""
          : e.kind;
  useEffect(() => {
    const sampled =
      dungeon &&
      (e.kind.startsWith("skill") ||
        [
          "bolt",
          "heal",
          "damage",
          "wound",
          "block",
          "deflect",
          "blend",
          "vault",
          "rush",
          "chant",
          "brace",
          "vanish",
          "rift",
          "whirl",
          "launch",
          "skycut",
          "plunge",
          "shot",
          "revive",
        ].includes(e.kind) ||
        !p);
    if (e.blade) {
      sound(e.big ? "steelBig" : "steel", kit, own, offsetFrom(camera, e));
    } else if (
      !sampled &&
      heard &&
      !(heard === "damage" && m.gun) &&
      !(replay && heard === "out")
    ) {
      const at = placed || p ? offsetFrom(camera, placed ? e : p!) : undefined;
      // Everyone hears what happens to a zone or the bomb.
      sound(heard, kit, own || ["taken", "planted", "defused"].includes(heard), at);
    }
    if (heard !== "damage" || !own || m.gun) return;
    impact.until = performance.now() + (e.big ? 95 : 45);
    impact.power = e.big ? 0.034 : 0.013;
    // One effect sounds once, where its actor stood when it arrived.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.id]);
  const opacity = 1 - e.age / 0.35;
  const healing = e.kind === "heal";
  const wounded = e.kind === "wound";
  if (e.kind === "damage" || healing || wounded) {
    if (e.actor !== id || (dungeon && wounded && p && p.hp <= 0)) return null;
    return (
      <Suspense fallback={null}>
        <Billboard
          position={[e.x + (wounded ? -0.64 : 0), e.y + (wounded ? 0.68 : 0) + e.age * 2.8, e.z]}
        >
          <Text
            renderOrder={dungeon ? 5 : 0}
            material-depthTest={!dungeon}
            fontSize={wounded ? 0.29 : e.big ? 0.5 : 0.33}
            color={wounded ? "#ff6856" : healing ? "#57ffac" : e.big ? "#ff9d3c" : "#ffdf6e"}
            outlineWidth={0.025}
            outlineColor="#44241f"
            fillOpacity={Math.min(1, opacity * 2)}
          >
            {healing ? "+" + e.amount : wounded ? "-" + e.amount : e.amount}
          </Text>
        </Billboard>
      </Suspense>
    );
  }
  if (dungeon || e.ends || placed || ["throw", "pin", "stab", "scratch"].includes(e.kind))
    return null;
  if (["hook", "bolt"].includes(e.kind) && p) {
    // Seen from behind the gun, begin past the muzzle.
    const view = m.gun && e.actor === eyes;
    const side = view && !(own && controls.aim) ? 0.24 : 0;
    const point = new Vector3(e.x, e.y, e.z),
      from = new Vector3(
        p.x + Math.cos(p.yaw) * side,
        p.y + (m.gun ? eyeHeight(p) - 0.26 : 1.16),
        p.z + Math.sin(p.yaw) * side,
      );
    // Begin at the muzzle, clear of the camera.
    if (view) from.addScaledVector(point.clone().sub(from).normalize(), side ? 2.4 : 3);
    const dir = point.clone().sub(from);
    return (
      <mesh
        position={point.lerp(from, 0.5)}
        quaternion={new Quaternion().setFromUnitVectors(
          new Vector3(0, 1, 0),
          dir.clone().normalize(),
        )}
      >
        <cylinderGeometry args={[0.012, e.kind === "bolt" ? 0.106 : 0.024, dir.length(), 5]} />
        <meshBasicMaterial
          transparent
          opacity={opacity}
          color={e.kind === "hook" ? "#6ffaff" : "#ffe697"}
        />
      </mesh>
    );
  }
  if (["reload", "wind"].includes(e.kind) || /^(cut|heavy)/.test(e.kind)) return null;
  const r = 0.5 + e.age * 7;
  return (
    <mesh position={[e.x, e.y + 0.13, e.z]} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[r * 0.8, r, 28]} />
      <meshBasicMaterial
        color={p ? swords[p.kit]!.color : "#ff8616"}
        transparent
        opacity={opacity}
      />
    </mesh>
  );
}
const ear = new Vector3();
function offsetFrom(camera: Camera, p: { x: number; y: number; z: number }) {
  const distance = ear.set(p.x, p.y + 1, p.z).distanceTo(camera.position);
  return { distance, pan: ear.applyMatrix4(camera.matrixWorldInverse).x / Math.max(1, distance) };
}
const up = new Vector3(0, 1, 0);
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// The line stays up for the whole pull. Your own runs from the raised left arm.
function Grapple({ p, own }: { p: Fighter; own: boolean }) {
  const line = useRef<Mesh>(null),
    arm = useRef<Group>(null);
  const v = useMemo(() => ({ from: new Vector3(), dir: new Vector3() }), []);
  useFrame(({ camera }) => {
    if (!p.hook || !line.current) return;
    if (own)
      v.from.set(-0.32, -0.25, -0.66).applyQuaternion(camera.quaternion).add(camera.position);
    else v.from.set(p.x, p.y + 1.2, p.z);
    v.dir.set(p.hook.x, p.hook.y, p.hook.z).sub(v.from);
    const length = v.dir.length();
    v.dir.normalize();
    line.current.position.copy(v.from).addScaledVector(v.dir, length / 2);
    line.current.quaternion.setFromUnitVectors(up, v.dir);
    line.current.scale.y = length;
    if (arm.current) {
      arm.current.position.copy(v.from);
      arm.current.quaternion.copy(line.current.quaternion);
    }
  });
  return (
    <>
      <mesh ref={line} frustumCulled={false}>
        <cylinderGeometry args={[0.011, 0.011, 1, 5]} />
        <meshBasicMaterial color="#26323b" />
      </mesh>
      {own && (
        <group ref={arm}>
          <mesh position-y={-0.2}>
            <capsuleGeometry args={[0.047, 0.3, 5, 12]} />
            <meshStandardMaterial color="#454d40" />
          </mesh>
          <mesh>
            <capsuleGeometry args={[0.05, 0.05, 6, 10]} />
            <meshStandardMaterial color="#242830" />
          </mesh>
        </group>
      )}
    </>
  );
}
/** `view` follows that player's eyes instead: a replay, or your own fall. */
function Battle({ m, id, view }: { m: Match; id: string; view?: string | undefined }) {
  const watch = useArena((s) => s.watch),
    locked = useArena((s) => s.locked);
  const p = view ? m.players.find((v) => v.id === view) : observer(m, id, watch);
  const self = !view && p?.id === id;
  const viewedModel = useArenaModel(p?.id === id, p?.connection);
  const replay = !!view && view !== id;
  const mine = m.players.find((v) => v.id === id);
  const health = useRef(100);
  useEffect(() => {
    if (!mine) return;
    if (m.gun && !replay && mine.hp < health.current) sound("hurt", 0, true);
    health.current = mine.hp;
  }, [mine, m.gun, replay]);
  const position = useMemo(() => new Vector3(), []);
  const offset = useMemo(() => new Vector3(), []);
  const hand = useRef<Group>(null);
  const predicted = useRef<Fighter | null>(null);
  const prediction = useMemo(createPrediction, []);
  /** What is left of the last correction. It fades instead of jumping. */
  const error = useMemo(() => new Vector3(), []);
  const trigger = useRef(newTrigger());
  const cameraMotion = useRef({
    eye: 1.42,
    reach: 0,
    shoulder: 0,
    focusYaw: 0,
    boss: 0,
    close: 0,
    collapse: 0,
    aim: 0,
    bob: 0,
    roll: 0,
    y: 0,
    stair: 0,
    dip: { x: 0, v: 0 },
    fall: 0,
    kick: 0,
    recoil: { x: 0, v: 0 },
    lift: 0,
    rush: 0,
    step: 0,
    punch: 0,
    climb: 0,
    flash: 0,
    sprint: 0,
    reload: 0,
    away: 0,
    switchAt: 0,
    yaw: 0,
    pitch: 0,
    swayX: { x: 0, v: 0 },
    swayY: { x: 0, v: 0 },
  });
  const eyes = useRef({ id: "", yaw: 0, pitch: 0 });
  const muzzle = useRef<Group>(null);
  const eject = useRef<Eject | null>(null);
  const still = useMemo(calm, []);
  const age = useRef(0);
  useEffect(() => () => useArena.setState({ scope: -1 }), []);
  const strides = useRef(new Map<string, { x: number; z: number; far: number }>());
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (!m.gun || view) return;
    for (const v of m.players) {
      const last = strides.current.get(v.id);
      const moved = last ? Math.hypot(v.x - last.x, v.z - last.z) : 0;
      let far = v.hp > 0 && moved < 3 && loud(v) ? (last?.far ?? 0) + moved : 0;
      if (far > 2.6) {
        far = 0;
        const ear = offsetFrom(camera, v);
        if (ear.distance < 26) sound("step", 0, v.id === p?.id, ear);
      }
      strides.current.set(v.id, { x: v.x, z: v.z, far });
    }
    // Once per snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m]);
  const foes =
    self && p && p.hp > 0 && !m.gun && locked
      ? (m.mode === "hunt" ? m.bots : m.players).filter(
          (t) =>
            t.team >= 0 &&
            t.team !== p.team &&
            t.hp > 0 &&
            !("rise" in t && t.rise === riseTicks(t.boss)) &&
            !("waiting" in t && (t.waiting || t.offline)),
        )
      : [];
  const dist = (a: { x: number; z: number }) => Math.hypot(a.x - p!.x, a.z - p!.z);
  const [focus, setFocus] = useState("");
  // When the locked one falls, move on to the nearest.
  const target = foes.find((v) => v.id === focus) ?? foes.sort((a, b) => dist(a) - dist(b))[0];
  const targetId = target?.id ?? "";
  useEffect(() => {
    setFocus(targetId);
    controls.target = targetId;
    controls.swap = 0;
    if (!m.gun && locked && !targetId) useArena.setState({ locked: false });
  }, [targetId, locked, m.gun]);
  const initial = useRef("");
  const key = [m.id, m.game, m.round, p?.id].join("/");

  useLayoutEffect(() => {
    if (!p || p.waiting || p.team < 0) return;
    offset.set(p.x, p.y, p.z);
    if (initial.current !== key) {
      initial.current = key;
      cameraMotion.current.reach = 0;
      cameraMotion.current.collapse = 0;
      trigger.current = newTrigger(p.fired);
      prediction.clear();
      error.setScalar(0);
      position.copy(offset);
    } else if (m.gun && self && !m.pause && p.hp > 0 && predicted.current) {
      const body = { ...p };
      prediction.replay(body, m.map, movement.sent.get(p.ack));
      const { x, y, z } = predicted.current;
      error.x += x - body.x;
      error.y += y - body.y;
      error.z += z - body.z;
      if (error.length() > 4.5) error.setScalar(0);
      age.current = 0;
      predicted.current = body;
      return;
    } else if (
      self &&
      !m.pause &&
      p.hp > 0 &&
      movement.seq > p.ack &&
      movement.until > performance.now()
    ) {
      // Ignore pre-dash packets only until the relay consumes this input.
      return;
    } else if (position.distanceTo(offset) > 4.5) position.copy(offset);
    if (m.gun) {
      prediction.clear();
      error.setScalar(0);
    }
    age.current = 0;
    predicted.current = { ...p };
  }, [p, offset, position, key, self, m.pause, m.gun, m.map, prediction, error]);
  useFrame(({ camera }, dt) => {
    if (!p || p.team < 0 || p.waiting) return;
    const sim = predicted.current;
    if (self && target && controls.swap) {
      // Step to the next foe on that side, wrapping around.
      const turn = (v: { x: number; z: number }) => {
        const a = Math.atan2(v.x - p.x, p.z - v.z) - Math.atan2(target.x - p.x, p.z - target.z);
        return (((a * controls.swap) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      };
      const next = foes.filter((v) => v !== target).sort((a, b) => turn(a) - turn(b))[0];
      if (next) setFocus(next.id);
      controls.swap = 0;
    }
    if (self && target) {
      // Look down over the sword at the hands, then follow the head as it rises.
      const buried =
        !still && "rise" in target ? Math.min(1, (2 * target.rise) / riseTicks(target.boss)) : 0;
      controls.pitch += (-0.12 - 0.24 * buried - controls.pitch) * (1 - Math.exp(-dt * 9));
      const yaw = Math.atan2(target.x - position.x, position.z - target.z);
      controls.yaw +=
        Math.atan2(Math.sin(yaw - controls.yaw), Math.cos(yaw - controls.yaw)) *
        (1 - Math.exp(-dt * 17));
    }
    if (!self) {
      // Other eyes arrive 15 times a second, so ease between them.
      const ease = eyes.current.id === p.id ? 1 - Math.exp(-dt * 20) : 1;
      const turn = Math.atan2(
        Math.sin(p.yaw - eyes.current.yaw),
        Math.cos(p.yaw - eyes.current.yaw),
      );
      eyes.current.yaw += turn * ease;
      eyes.current.pitch += (p.pitch - eyes.current.pitch) * ease;
      eyes.current.id = p.id;
    }
    const yaw = self ? controls.yaw : eyes.current.yaw,
      pitch = self ? controls.pitch : m.gun ? eyes.current.pitch : -0.155;
    // Planting and defusing hold you still, on the relay too.
    const busy = self && controls.use && !!usable(m, sim ?? p);
    if (
      sim &&
      self &&
      p.hp > 0 &&
      !m.pause &&
      m.phase === "play" &&
      m.intro <= 0 &&
      m.breakTime <= 0 &&
      age.current < 0.22 &&
      dt > 0
    ) {
      age.current += dt;
      sim.yaw = yaw;
      if (m.gun) {
        const { x, z, run, jump, aim, crouch, lean } = controls;
        const drive = busy
          ? { x: 0, z: 0, run: false, jump: false, aim: false, crouch: false, lean: 0, press: {} }
          : { x, z, run, jump, aim, crouch, lean, press: movement.press };
        prediction.advance(
          sim,
          { ...drive, yaw, at: performance.now(), dt: Math.min(dt, 0.05), seq: movement.seq },
          m.map,
        );
      } else {
        if (movement.seq > p.ack && movement.until > performance.now())
          beginMove(sim, controls, busy ? {} : movement.press, m.map, false);
        motion(sim, busy ? { x: 0, z: 0 } : controls, m.map, false, Math.min(dt, 0.05));
      }
    }
    const tapped = movement.press["fire"];
    const { one, two, swap: other } = movement.press;
    const loading = movement.press["reload"];
    const arming = movement.press["nade"] || movement.press["smoke"] || movement.press["knife"];
    movement.press = {};
    const body = sim ?? p;
    const rig = cameraMotion.current;
    const blend = 1 - Math.exp(-dt * 17);
    offset.set(body.x, body.y, body.z);
    if (m.gun && self && p.hp > 0)
      position.copy(offset).add(error.multiplyScalar(Math.exp(-dt * 12)));
    else position.lerp(offset, 1 - Math.exp(-dt * 36));
    const cam = camera as PerspectiveCamera;
    const kit = p.slot ? 4 : p.kit;
    if (m.gun) {
      // Show the shot on the trigger. The relay still decides ammo, hits and damage.
      const now = performance.now();
      const ready =
        self &&
        p.hp > 0 &&
        p.reload <= 0 &&
        !p.hold &&
        !busy &&
        !m.pause &&
        m.intro <= 0 &&
        m.breakTime <= 0;
      // With a grenade or knife in hand this only puts it away.
      if ((one || two || other) && !p.hold) {
        const slot = slotOf(trigger.current, now, p.slot);
        if (other || slot !== (one ? 0 : 1)) {
          rig.switchAt = now + 200;
          swapTrigger(trigger.current, now, p.slot);
        }
      }
      // Give the relay time to answer a reload before showing another shot.
      if (p.hold || arming || (loading && p.ammo[p.slot]! < weapons[kit]!.ammo))
        trigger.current.next = now + 250;
      if (p.hp <= 0) {
        trigger.current = newTrigger();
        rig.flash = rig.climb = rig.lift = 0;
        rig.recoil = { x: 0, v: 0 };
      }
      const pulled = ready && (controls.fire || !!tapped);
      const shot = p.hp > 0 && pullTrigger(trigger.current, now, p, pulled);
      if (shot) {
        punch(rig.recoil, [0.034, 0.024, 0.09, 0.11, 0.045][kit]!, 30);
        rig.flash = 0.05;
        muzzle.current?.rotation.set(0, 0, Math.random() * Math.PI);
        muzzle.current?.scale.setScalar((kit === 1 || kit === 4 ? 0.75 : 1) + Math.random() * 0.35);
        if (kit !== 3 || self) eject.current?.(camera);
        if (self) {
          const lift = weapons[kit]!.kick * (controls.aim ? 0.7 : 1);
          rig.lift += lift;
          controls.yaw += (Math.random() - 0.5) * lift;
        }
        if (self || replay) sound("shot", kit, true);
      }
      spring(rig.recoil, 0, 30, 1, dt);
      rig.flash -= dt;
      const rise = rig.lift * (1 - Math.exp(-dt * 45));
      rig.lift -= rise;
      rig.climb += rise;
      if (self) controls.pitch = Math.min(1.42, controls.pitch + rise);
      // Let go of the trigger and most of the climb settles back.
      if (self && now > trigger.current.next + 60) {
        const back = rig.climb * (1 - Math.exp(-dt * 9));
        rig.climb -= back;
        controls.pitch -= back * 0.7;
      }
      if (muzzle.current) muzzle.current.visible = rig.flash > 0;
    }
    const recoil = m.gun ? rig.recoil.x : 0;
    // The rifle and the sniper look through glass, the others over their sights.
    const scoped = m.gun && p.hp > 0 && !!hand.current && rig.aim > 0.6 && (kit === 0 || kit === 3);
    cam.position.copy(position);
    const down = m.gun && p.hp <= 0;
    // Down: the view drops to the floor and rolls onto its side.
    const floor = down ? 0.32 + Math.max(-9, ground(p, m.map) - p.y) : eyeHeight(body);
    rig.eye += (floor - rig.eye) * (down ? 1 - Math.exp(-dt * 7) : 1);
    cam.position.y += m.gun ? rig.eye : 1.35;
    let roll = 0;
    if (m.gun) {
      if (!still && body.vy === 0 && rig.fall < -7)
        punch(rig.dip, Math.min(0.24, -rig.fall * 0.012), 13);
      rig.fall = body.vy;
      spring(rig.dip, 0, 13, 0.8, dt);
      cam.position.y -= rig.dip.x;
      // A stair lifts the body at once. The view follows it smoothly.
      const rise = body.y - rig.y;
      rig.y = body.y;
      if (self && !body.vy && Math.abs(rise) < 0.45)
        rig.stair = Math.max(-0.8, Math.min(0.8, rig.stair - rise));
      rig.stair *= Math.exp(-dt * 13);
      cam.position.y += rig.stair;
      const out = down ? 0 : leanOf(body, m.map);
      cam.position.x += Math.cos(yaw) * out;
      cam.position.z += Math.sin(yaw) * out;
      if (!still) {
        // Lean into sideways speed and the grapple, and away from a wall.
        const cs = Math.cos(yaw),
          sn = Math.sin(yaw);
        roll = -(body.vx * cs + body.vz * sn) * 0.0065;
        const wall = body.vy !== 0 && wallNear(body, m.map);
        if (wall) roll -= (wall.x * cs + wall.z * sn) * 0.14;
        if (body.slide > 0) roll += 0.045;
        roll = down ? 0.62 : Math.max(-0.19, Math.min(0.19, roll)) - body.lean * 0.12;
      }
      rig.roll += (roll - rig.roll) * (1 - Math.exp(-dt * 9));
    }
    cam.rotation.set(pitch + recoil * 0.4, -yaw, rig.roll, "YXZ");
    const quake = () => {
      rig.kick = Math.max(rig.kick, impact.power);
      impact.power = 0;
      rig.kick *= Math.exp(-dt * (m.gun ? 6 : 12));
      const shake = performance.now() * 0.075;
      cam.rotation.x += Math.sin(shake) * rig.kick;
      cam.rotation.z += Math.cos(shake * 1.3) * rig.kick * 0.7;
    };
    // A blast nearby rattles the view and the gun with it.
    if (m.gun && self && !still) quake();
    if (!m.gun) {
      const hunt = m.mode === "hunt";
      const orbit = !rig.reach || still ? 1 : 1 - Math.exp(-dt * (hunt && !target ? 14 : 21));
      rig.yaw += Math.atan2(Math.sin(yaw - rig.yaw), Math.cos(yaw - rig.yaw)) * orbit;
      rig.pitch += (pitch - rig.pitch) * orbit;
      cam.rotation.set(rig.pitch, -rig.yaw, 0, "YXZ");
      const dir = offset;
      const boss = m.bots.find((b) => b.boss && (b.hp > 0 || m.phase === "done"));
      if (hunt) {
        const ease = rig.reach ? 1 - Math.exp(-dt * 7) : 1;
        const close = boss ? Math.max(0, 1 - Math.hypot(p.x - boss.x, p.z - boss.z) / 10) : 0;
        rig.boss += (Number(!!boss) - rig.boss) * ease;
        rig.close += (close - rig.close) * ease;
        rig.collapse += (Number(p.hp <= 0) - rig.collapse) * (still ? 1 : 1 - Math.exp(-dt * 5));
        // Follow the apex more gently than the fighter. Keep the landing spot in view.
        cam.position.y += 0.01 + 0.88 * rig.boss + rig.close * 0.54 - position.y * 0.44;
        cam.rotation.x -= 0.045 + 0.095 * rig.boss - rig.close * 0.2;
        // Reframe the ground as the fighter falls, even when the boss was overhead.
        if (p.hp <= 0) {
          const fall = rig.collapse;
          cam.position.x -= Math.sin(p.yaw) * 0.8 * fall;
          cam.position.z += Math.cos(p.yaw) * 0.8 * fall;
          cam.position.y += (0.32 - cam.position.y) * fall;
          cam.rotation.x += (-0.78 - cam.rotation.x) * fall;
          // Look toward the attacker so its back cannot hide the landing.
          const attacker = m.bots.find((b) => b.id === p.killer);
          const facing = attacker ? Math.atan2(p.x - attacker.x, p.z - attacker.z) : -p.yaw;
          const angle = facing + 0.5 - cam.rotation.y;
          cam.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * fall;
        }
      } else cam.position.y -= 0.15;
      const follow = hunt ? 3.55 + 1.03 * rig.boss + rig.close * 1.56 + position.y * 0.68 : 3.32;
      const side = offset.set(Math.cos(rig.yaw), 0, Math.sin(rig.yaw));
      // Frame the hero on the left, easing back for bosses and away from narrow walls.
      const shoulder = hunt ? (target ? 1.38 : 1.04 + 0.2 * rig.boss) : target ? 0.62 : 1.21;
      rig.shoulder += (shoulder * (1 - rig.collapse) - rig.shoulder) * blend;
      rig.shoulder = Math.min(rig.shoulder, Math.max(0, rayMap(m.map, cam.position, side) - 0.2));
      cam.position.addScaledVector(side, rig.shoulder);
      cam.getWorldDirection(dir).negate();
      // Ease back in after a dodge. Only an obstruction should shorten the boom instantly.
      const clearance = Math.max(0.1, rayMap(m.map, cam.position, dir) - 0.28);
      const reach = Math.min(follow + (body.dash > 0 ? 0.55 : 0), clearance);
      if (!rig.reach) rig.reach = reach;
      const followRate = hunt && reach < rig.reach ? 1 - Math.exp(-dt * 9) : blend;
      rig.reach = Math.min(hunt ? clearance : reach, rig.reach + (reach - rig.reach) * followRate);
      cam.position.addScaledVector(dir, rig.reach);
      if (hunt) {
        const focusYaw = target ? Math.atan2(rig.shoulder, rig.reach + dist(target)) : 0;
        rig.focusYaw += (focusYaw - rig.focusYaw) * blend;
        cam.rotation.y += rig.focusYaw;
      }
      const lift = Math.max(0, 1 - rig.reach / 3);
      cam.position.y += lift * 3.25;
      cam.rotation.x -= lift * 1.12;
      if (self && !still) {
        rig.punch = Math.max(rig.punch * Math.exp(-dt * 7), impact.zoom);
        impact.zoom = 0;
        quake();
      }
    } else if (hand.current) {
      const aiming =
        (self ? controls.aim : p.ads) &&
        p.reload <= 0 &&
        !p.hold &&
        performance.now() >= rig.switchAt;
      rig.aim += (Number(aiming) - rig.aim) * blend;
      if (self) gunView.zoom = rig.aim * (kit === 3 ? 1.25 : 1);
      const reload = reloadPose(kit, p.reload);
      rig.reload += (reload.raise - rig.reload) * blend;
      const sprint =
        !still && !aiming && p.reload <= 0 && !body.slide && !(self && controls.fire) && !p.swing;
      rig.sprint +=
        ((sprint ? Math.min(1, Math.max(0, (body.speed - 6.2) / 2)) : 0) - rig.sprint) * blend;
      const swap = Math.max(0, (rig.switchAt - performance.now()) / 200);
      const holster = Math.sin(Math.PI * swap);
      const hip = 1 - rig.aim;
      const turn = Math.atan2(Math.sin(yaw - rig.yaw), Math.cos(yaw - rig.yaw));
      const trail = (v: number) => Math.max(-0.05, Math.min(0.05, v * 0.55));
      // The gun trails the turn, then swings a little past before it rests.
      spring(rig.swayX, trail(turn), 19, still ? 1 : 0.6, dt);
      spring(rig.swayY, trail(pitch - rig.pitch), 19, still ? 1 : 0.6, dt);
      rig.yaw = yaw;
      rig.pitch = pitch;
      rig.away += (Number(p.hold > 0) - rig.away) * (1 - Math.exp(-dt * 13));
      hand.current.visible = !scoped && rig.away < 0.93;
      // Steps only sway the gun on the ground.
      const walking = body.vy === 0 && !body.slide ? Math.min(1, body.speed / 6) : 0;
      rig.step += (walking - rig.step) * (1 - Math.exp(-dt * 11));
      if (walking) rig.bob += Math.min(10, body.speed) * dt * 1.8;
      const bob = still ? 0 : Math.sin(rig.bob) * rig.step * 0.016 * hip;
      const pose = gunPoses[kit]!;
      hand.current.position
        .copy(cam.position)
        .add(
          offset
            .set(
              hip * (pose.x - rig.swayX.x) - rig.reload * 0.101 - rig.sprint * 0.055 + bob * 0.45,
              -0.187 * rig.aim +
                hip * (pose.y - rig.swayY.x - rig.dip.x * 0.4 - Math.max(-0.05, body.vy * 0.004)) +
                bob -
                rig.sprint * 0.067 +
                rig.reload * 0.075 -
                holster * 0.36 -
                rig.away * 0.5,
              pose.z * hip - 0.535 * rig.aim + recoil * 1.3 - rig.reload * 0.062,
            )
            .applyQuaternion(cam.quaternion),
        );
      hand.current.quaternion.copy(cam.quaternion);
      hand.current.rotateY(hip * pose.yaw + rig.sprint * 0.31 + rig.reload * 0.32);
      hand.current.rotateX(
        hip * pose.pitch +
          recoil * 0.8 -
          rig.sprint * 0.25 +
          rig.reload * 0.25 -
          holster * 0.35 -
          rig.away * 0.7,
      );
      hand.current.rotateZ(
        hip * (pose.roll + rig.roll * 0.8) - rig.reload * 0.72 + rig.sprint * 0.18,
      );
    }
    if (useArena.getState().scope !== (scoped ? kit : -1))
      useArena.setState({ scope: scoped ? kit : -1 });
    const rush = Math.min(m.gun && !still ? 13 : 4, Math.max(0, body.speed - 7) * 0.65);
    rig.rush += (rush - rig.rush) * (1 - Math.exp(-dt * 8));
    const fov = m.gun
      ? (76 + rig.rush) * (1 - rig.aim) + [40, 53, 58, 24, 53][kit]! * rig.aim
      : (m.mode === "hunt" ? 58 : 51) + rush * 0.6 - 15 * rig.punch;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * (m.gun ? 1 : 1 - Math.exp(-dt * 14));
      cam.updateProjectionMatrix();
    }
  }, -1);
  return (
    <>
      {m.players
        .filter((v) => v.team >= 0 && !v.waiting && (!m.gun || v.id !== p?.id))
        .map((v) => (
          <Hero
            key={v.id}
            p={v}
            mine={v.id === id}
            mate={v.team === m.players.find((a) => a.id === id)?.team}
            dungeon={m.mode === "hunt"}
            position={v.id === id && self ? position : undefined}
            gun={m.gun}
            splash={
              m.gun ? m.effects.find((e) => e.kind === "splash" && e.actor === v.id) : undefined
            }
            still={still}
            floor={v.hp > 0 ? 0 : ground(v, m.map)}
          />
        ))}
      {m.gun && p && p.team >= 0 && p.hp > 0 && (
        <group ref={hand}>
          <Gun kit={p.slot ? 4 : p.kit} player={p} />
          <Suspense fallback={null}>
            <FieldHands avatarModel={viewedModel} player={p} />
          </Suspense>
          <group
            ref={muzzle}
            visible={false}
            position={[0, 0.07, -[0.66, 0.47, 0.77, 0.9, 0.29][p.slot ? 4 : p.kit]!]}
          >
            {(
              [
                [0.05, 0.05, 0.2, "#fff6d8"],
                [0.17, 0.035, 0.07, "#ffb63c"],
                [0.035, 0.17, 0.07, "#ffb63c"],
              ] as const
            ).map(([x, y, z, color], i) => (
              <mesh key={i} scale={[x, y, z]} position-z={-z * 0.7}>
                <octahedronGeometry />
                <meshBasicMaterial
                  color={color}
                  blending={AdditiveBlending}
                  transparent
                  depthWrite={false}
                />
              </mesh>
            ))}
          </group>
        </group>
      )}
      {m.gun && p && p.team >= 0 && p.hp > 0 && p.hold > 0 && (
        <Suspense fallback={null}>
          {p.hold === 3 ? (
            <KnifeHands avatarModel={viewedModel} player={p} still={still} />
          ) : (
            <GrenadeHands avatarModel={viewedModel} key={p.hold} player={p} still={still} />
          )}
        </Suspense>
      )}
      {m.gun &&
        m.players
          .filter((v) => v.hook && v.hp > 0 && v.team >= 0)
          .map((v) => <Grapple key={v.id} p={v} own={v.id === p?.id} />)}
      {m.bots.map((b) => (
        <Guardian key={b.id} p={b} locked={b.id === target?.id} still={still} />
      ))}
      {m.points.map((z) => (
        <Zone key={z.id} z={z} />
      ))}
      {m.nades.map((n) => (
        <Suspense key={n.id} fallback={null}>
          <Grenade n={n} />
        </Suspense>
      ))}
      {m.smokes?.map((c) => (
        <Smoke key={c.id} c={c} />
      ))}
      {m.bomb && <Bomb bomb={m.bomb} />}
      {m.pack && !m.pack.by && <BombCase at={m.pack} />}
      {m.mode === "hunt" ? (
        <DungeonEffects key={m.id + "/" + m.game} m={m} id={id} still={still} />
      ) : (
        m.zones.map((z, i) => (
          <mesh key={i} position={[z.x, 0.13, z.z]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[1.5, 16]} />
            <meshBasicMaterial color={swords[0]!.color} transparent opacity={z.ttl * 0.41} />
          </mesh>
        ))
      )}
      {m.gun && <Shots m={m} eyes={p?.id} self={self} eject={eject} />}
      {m.effects.map(
        (e) =>
          e.kind !== "splash" && (
            <EffectView key={e.id} e={e} m={m} id={view ?? id} replay={replay} eyes={p?.id} />
          ),
      )}
    </>
  );
}
/** Says when everything seen in the first seconds has loaded and been drawn a few times. */
function Ready({ m, id }: { m: Match; id: string }) {
  const p = m.players.find((v) => v.id === id);
  useSceneryModel(modelOf(m.field ?? "", m.size));
  useGunModel(p?.kit ?? 0);
  useGunModel(4);
  useHands();
  useGear(p?.outfit ?? 0);
  const frames = useRef(0);
  const key = m.id + "/" + m.game;
  useFrame(() => {
    if (++frames.current === 4) useArena.setState({ ready: key });
  });
  useEffect(() => () => useArena.setState({ ready: "" }), []);
  return null;
}
/** Plays the recorded seconds through the opponent's eyes, slowing for the last shot. */
function Playback({ clip, id, end }: { clip: Clip; id: string; end: () => void }) {
  const [index, setIndex] = useState(0);
  const time = useRef(clip.frames[0]?.at ?? 0);
  useFrame((_, dt) => {
    const left = clip.died - time.current;
    time.current += Math.min(dt, 0.1) * 1000 * (left < 350 ? 0.45 : 1);
    const next = Math.max(0, clip.frames.filter((f) => f.at <= time.current).length - 1);
    if (next !== index) setIndex(next);
    if (time.current > (clip.frames.at(-1)?.at ?? 0)) end();
  });
  const frame = clip.frames[index];
  return frame ? <Battle m={frame.room} id={id} view={clip.killer} /> : null;
}
export default function ArenaScene({ gun, id }: { gun: boolean; id: string }) {
  useEffect(() => {
    if (!gun) void warmBlade().catch(() => undefined);
  }, [gun]);
  const room = useArena((s) => s.data?.room);
  const finale = useArena((s) => s.finale);
  const m = room && (room.phase === "play" || finale) ? room : null;
  const lineup = !m && (room?.phase !== "done" || room.mode === "hunt" || !!room.podium?.length);
  const { clip, fallen, end } = useReplay(m, id);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useLayoutEffect(() => {
    const { fov, near, far } = camera;
    camera.near = 0.035;
    camera.far = 150;
    camera.updateProjectionMatrix();
    return () => {
      camera.fov = fov;
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    };
  }, [camera]);
  useFrame(({ clock }) => {
    if (m) return;
    const a = Math.sin(clock.elapsedTime * 0.095) * 0.37 + 0.32;
    const r = gun ? 17 : 10;
    const lobbyFov = lineup ? 32 : 51;
    if (camera.fov !== lobbyFov) {
      camera.fov = lobbyFov;
      camera.updateProjectionMatrix();
    }
    if (lineup) {
      camera.position.set(0, 0.34, 4);
      camera.rotation.set(0, 0, 0);
      return;
    }
    camera.position.set(Math.sin(a) * r, gun ? 11 : 3.2, Math.cos(a) * r);
    camera.lookAt(0, 1.2, -4);
  });
  if (lineup)
    return (
      <>
        <ArenaLineup id={id} gun={gun} still={calm()} />
        {/* Ready before the round starts, but not on the GPU yet. */}
        {gun && room && (
          <Suspense fallback={null}>
            <Field
              id={room.field ?? ""}
              size={room.players.filter((p) => p.team === 0).length}
              visible={false}
            />
          </Suspense>
        )}
      </>
    );
  return (
    <>
      <Battleground
        gun={gun}
        size={m?.size ?? 2}
        field={m?.field ?? ""}
        stage={Math.min(m?.stage ?? 0, 3)}
        dungeon={m?.mode === "hunt"}
      />
      {m?.gun && (
        <Suspense fallback={null}>
          <Ready key={m.id + "/" + m.game} m={m} id={id} />
        </Suspense>
      )}
      {m &&
        (clip ? (
          <Playback key="replay" clip={clip} id={id} end={end} />
        ) : (
          <Battle
            key="live"
            m={m}
            id={id}
            view={fallen && (m.mode === "elimination" || m.mode === "bomb") ? id : undefined}
          />
        ))}
    </>
  );
}
