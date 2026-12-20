/** @jsxImportSource @/game/jsx */
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import {
  QuadraticBezierCurve3,
  TubeGeometry,
  Quaternion,
  Vector3,
  type Group,
  type Mesh,
  type Object3D,
  type Sprite,
} from "three";
import { useProfile } from "@/identity/profile-store";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { DEFAULT_AVATAR } from "@/identity/avatar";
import { playHoofSfx } from "../audio/sfx";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { Model } from "../world/Model";
import { PLAYER_VISUAL_DROP } from "../world/street-props";
import { LodAvatar } from "../npc/LodAvatar";
import { advanceHorseRide, attachRideScene, horseRide } from "./horse";
import { elevation } from "./model";
import { puff } from "./puff";
import { dustStrength } from "./sand-material";
import { useBromoTrip } from "./trip";
import { HORSE_URL, SADDLE, sitOnHorse } from "./saddle";

const PUFFS = 8;
/** Side, hip position, how far along its step: near hind, near fore, off hind, off fore. */
const legs = [
  [1, -0.55, 0],
  [1, 0.42, 0.25],
  [-1, -0.55, 0.5],
  [-1, 0.42, 0.75],
] as const;
const STRIDE = 1.35;
/** Slack lead, measured from the bridle so the other end follows the guide on slopes. */
const hand = new Vector3(0.52, -0.93, 0.5);
/** Where the rope is tied on the bridle. */
const BRIDLE = new Vector3(0.05, 1.67, 1.4);
const rope = new TubeGeometry(
  new QuadraticBezierCurve3(new Vector3(), new Vector3(0.25, -0.85, 0.25), hand),
  10,
  0.012,
  5,
);

/** Rest-pose frame of a bone, with the swing axis expressed in its parent's frame. */
type Joint = { bone: Object3D; rest: Quaternion; axis: Vector3 };
const SWING = new Vector3(-1, 0, 0);
const UP = new Vector3(0, 1, 0);
/** Fore legs: shoulder, knee, hoof. Hind legs: thigh, stifle, hock, hoof. */
const limbs = [
  ["Thigh", "Calf", "HorseLink", "Foot"],
  ["UpperArm", "Forearm", "Hand"],
] as const;
const side = (name: string, s: number) => `Bip001_${s > 0 ? "L" : "R"}_${name}_`;
const q = new Quaternion();
const pose = (j: Joint, angle: number) =>
  j.bone.quaternion.setFromAxisAngle(j.axis, angle).multiply(j.rest);

/** A saddled pony. It walks by itself whenever the group around it moves. */
export function Horse({ children }: { children?: ReactNode }) {
  const root = useRef<Group>(null);
  const seat = useRef<Group>(null);
  const step = useRef({ at: new Vector3(), phase: 0, speed: 0 });
  const rig = useRef<{ legs: Joint[][]; neck: Joint[]; tail: Joint } | null>(null);
  const here = useMemo(() => new Vector3(), []);
  useFrame(({ camera, clock }, delta) => {
    const g = root.current;
    if (!g?.parent || delta <= 0) return;
    if (!rig.current && g.getObjectByName("Bip001_Head_08")) {
      g.updateWorldMatrix(true, true);
      const world = g.getWorldQuaternion(new Quaternion());
      const joint = (name: string, swing: Vector3): Joint => {
        // The export numbers every bone, so match on the prefix.
        let bone!: Object3D;
        g.traverse((o) => void (o.name.startsWith(name) && (bone ??= o)));
        const axis = swing.clone().applyQuaternion(world);
        axis.applyQuaternion(bone.parent!.getWorldQuaternion(q).invert());
        return { bone, rest: bone.quaternion.clone(), axis };
      };
      rig.current = {
        legs: legs.map(([s, z]) => limbs[z > 0 ? 1 : 0].map((n) => joint(side(n, s), SWING))),
        neck: ["Bip001_Neck_", "Bip001_Neck1_"].map((n) => joint(n, SWING)),
        tail: joint("Tail_Bone001_", UP),
      };
    }
    const r = rig.current;
    const s = step.current;
    g.parent.getWorldPosition(here);
    if (!children && r) {
      // Resting horses keep their feet planted, with occasional independent
      // nods and tail swings. No gait or audio processing at the hitching posts.
      const idle = clock.elapsedTime + here.x + here.z;
      pose(r.neck[0]!, 0.03 * Math.sin(idle));
      pose(r.tail, 0.15 * Math.sin(1.7 * idle));
      return;
    }
    const moved = Math.hypot(here.x - s.at.x, here.z - s.at.z);
    s.at.copy(here);
    if (moved < 1) {
      const before = s.phase;
      s.phase += moved / STRIDE;
      // A hoof lands each time its own step starts over.
      for (const [, z, offset] of legs)
        if (Math.floor(s.phase + offset) > Math.floor(before + offset))
          playHoofSfx(1 / (1 + (here.distanceTo(camera.position) / 8) ** 2), z > 0);
      s.speed += (Math.min(1, moved / delta) - s.speed) * (1 - Math.exp(-6 * delta));
    }
    const turn = s.phase * Math.PI * 2;
    g.position.y = s.speed * (0.025 * Math.sin(turn * 2) - 0.03);
    g.rotation.x = s.speed * 0.018 * Math.sin(turn * 2 + 1);
    // The hips follow the saddle through every stride. Counter the grade
    // around this contact point so the rider stays balanced in both directions.
    if (seat.current) seat.current.rotation.x = -0.75 * (g.parent.rotation.x + g.rotation.x);
    if (!r) return;
    legs.forEach(([, , offset], i) => {
      const p = (s.phase + offset) % 1;
      // The hoof stays down for the first 62% of the step, then swings forward bent.
      const air = Math.max(0, (p - 0.62) / 0.38);
      const reach = air ? -Math.cos(Math.PI * air) : 1 - (2 * p) / 0.62;
      const bend = Math.sin(Math.PI * air);
      const [top, mid, low, hoof] = r.legs[i]!;
      pose(top!, s.speed * (0.4 * reach + 0.25 * bend));
      pose(mid!, -s.speed * 0.95 * bend);
      if (hoof) {
        pose(low!, s.speed * 0.5 * bend);
        pose(hoof, -s.speed * 0.3 * bend);
      } else pose(low!, -s.speed * 0.3 * bend);
    });
    pose(r.neck[0]!, s.speed * 0.06 * Math.sin(turn * 2));
    pose(r.neck[1]!, s.speed * 0.04 * Math.sin(turn * 2 + 1));
    pose(r.tail, 0.25 * Math.sin(turn + 2) * (0.3 + s.speed));
  });
  return (
    <group ref={root}>
      {/* Nose to +z, saddle bone over the origin, hooves on y = 0. */}
      <Model
        url={HORSE_URL}
        scale={0.4}
        rotationY={-Math.PI / 2}
        position={[0, 0.004, -0.024]}
        groundAlign={false}
      />
      {children && (
        <group ref={seat} position-y={SADDLE}>
          {children}
        </group>
      )}
    </group>
  );
}

function Rider() {
  const profile = useProfile((s) => s.profile);
  const draft = useProfile((s) => s.appearanceDraft);
  return (
    <BaseAvatarV2
      playerAvatar
      avatar={draft ?? profile?.avatar ?? DEFAULT_AVATAR}
      character={profile?.equippedCharacter}
      animation="RideBike"
      sportPose={sitOnHorse}
    />
  );
}

/** The paid ride between Parkir Kawah and the crater stairs. */
export function HorseRide() {
  useEffect(attachRideScene, []);
  return useBromoTrip((s) => s.horse) ? (
    <Suspense fallback={null}>
      <Film />
    </Suspense>
  ) : null;
}

function Film() {
  const camera = useThree((s) => s.camera);
  const pony = useRef<Group>(null);
  const guide = useRef<Group>(null);
  const lead = useRef<Mesh>(null);
  const feet = useMemo(() => new Vector3(), []);
  const dust = useRef<Group>(null);
  const pace = useRef(1.7);
  const told = useRef(0);
  useLayoutEffect(() => {
    const zoom = camera.zoom;
    camera.zoom = zoom * 1.2;
    camera.updateProjectionMatrix();
    useGameUi.setState((s) => ({ panels: s.panels + 1 }));
    return () => {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      useGameUi.setState((s) => ({ panels: Math.max(0, s.panels - 1) }));
    };
  }, [camera]);
  useFrame((_, delta) => {
    const game = useGame.getState();
    const step = advanceHorseRide(delta, !!game.pendingTeleport);
    if (!step) return;
    const { x, y, z, yaw, pitch } = horseRide.pony;
    const root = pony.current!;
    root.position.set(x, y, z);
    root.rotation.set(-pitch, yaw, 0, "YXZ");
    // The guide stands upright on the path, which can steepen between pony and guide.
    const walker = guide.current!;
    walker.rotation.x = pitch;
    walker.position.set(0.75, 0, 1.9);
    walker.getWorldPosition(feet);
    const lift = elevation(feet.x, feet.z) + 0.1 - feet.y;
    walker.translateY(lift);
    const grip = 0.74 + lift;
    lead.current!.scale.set(
      1,
      (grip * Math.cos(pitch) - BRIDLE.y) / hand.y,
      1 + (grip * Math.sin(pitch)) / hand.z,
    );
    camera.position.set(...horseRide.eye);
    camera.lookAt(...horseRide.look);
    pace.current = step.pace;
    const dry = dustStrength();
    dust.current!.children.forEach((child, i) => {
      const age = (horseRide.t * 0.8 + i / PUFFS) % 1;
      child.position.set(
        0.25 * Math.sin(i * 4),
        0.1 + age * 0.45,
        (i % 2 ? 0.4 : -0.6) - age * 1.8,
      );
      child.scale.setScalar(0.25 + age * 0.9);
      (child as Sprite).material.opacity = dry * 0.22 * Math.min(1, pace.current) * (1 - age);
    });
    told.current += delta;
    if (told.current > 0.12 || step.sync) {
      told.current = 0;
      // The hidden Player body and live packets stay at standing height.
      // Saddle lift belongs only to the mounted visuals, including remote ones.
      game.setPlayerPos([x, y + PLAYER_VISUAL_DROP, z], false, yaw);
    }
  }, -1);
  return (
    <group ref={pony}>
      <Horse>
        <Rider />
      </Horse>
      {/* The handler leads on foot, rope in hand. */}
      <mesh ref={lead} geometry={rope} position={BRIDLE}>
        <meshStandardMaterial color="#d9c9a3" />
      </mesh>
      <group ref={guide}>
        <LodAvatar lodId="bromo-penuntun" avatarId="npc-mang-udin" speed={pace} />
      </group>
      <group ref={dust}>
        {Array.from({ length: PUFFS }, (_, i) => (
          <sprite key={i}>
            <spriteMaterial map={puff} transparent depthWrite={false} color="#a3978a" />
          </sprite>
        ))}
      </group>
    </group>
  );
}
