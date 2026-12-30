/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  type Camera,
  Color,
  Group,
  MathUtils,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  Vector3,
} from "three";
import { knife, toss } from "../../../relay/arena-world.mjs";
import { useSceneryModel } from "../engine/model-memory";
import { fieldColors, useGear } from "./Gunner";
import { freeHand, handSwing, overhand, reloadPose } from "./gun-motion";
import type { ArenaModel } from "./use-arena-avatar";
import type { Fighter } from "./store";

export const useHands = () => useSceneryModel("/assets/arena/hands.glb?v=3").nodes;

const { smoothstep } = MathUtils;
const FORWARD = new Vector3(0, 0, -1);
const way = new Vector3(),
  goal = new Vector3(),
  swing = new Vector3();
/** Elbows stay with the body, below the view, so a sleeve never ends on screen. */
const elbows = { left: new Vector3(-0.34, -0.6, 0.1), right: new Vector3(0.36, -0.62, 0.12) };

/** The pieces of hands.glb in the colours of one outfit. */
function useKit(outfit = 0, avatarModel?: ArenaModel) {
  const nodes = useHands();
  const { nodes: gear } = useGear(outfit);
  const kit = useMemo(() => {
    const [cloth, trim, glove] =
      avatarModel === "aether" ? (["#352d2a", "#f3c769", "#422b20"] as const) : fieldColors(outfit);
    const paint: Record<string, string> = { Cloth: cloth, Trim: trim, Glove: glove };
    const mine = new Map<string, MeshStandardMaterial>();
    const get = (name: string) => {
      const piece = nodes[name]!.clone();
      piece.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const base = o.material as MeshStandardMaterial;
        const color = paint[base.name];
        if (!color) return;
        if (!mine.has(base.name)) {
          const own = base.clone();
          own.color = new Color(color);
          mine.set(base.name, own);
        }
        o.material = mine.get(base.name)!;
      });
      return piece;
    };
    const arm = () => {
      const sleeve = get("Forearm");
      // The badge keeps its own packed scale, so shrink a group around it.
      const cuff = new Group().add(gear["FieldCuff"]!.clone());
      cuff.scale.setScalar(0.64);
      cuff.position.z = 0.21;
      cuff.rotation.x = -Math.PI / 2;
      sleeve.add(cuff);
      return sleeve;
    };
    return { get, arm, mine };
  }, [nodes, gear, outfit, avatarModel]);
  useEffect(
    () => () => {
      for (const material of kit.mine.values()) material.dispose();
    },
    [kit],
  );
  return kit;
}
/** Lay a forearm between a wrist and the elbow that stays with the camera. */
function bend(arm: Object3D, wrist: Vector3, side: keyof typeof elbows, camera: Camera) {
  way.copy(elbows[side]).applyQuaternion(camera.quaternion).add(camera.position);
  arm.parent!.updateWorldMatrix(true, false);
  arm.parent!.worldToLocal(way);
  arm.position.copy(wrist);
  arm.quaternion.setFromUnitVectors(FORWARD, way.sub(wrist).negate().normalize());
}

/** Where the middle of each handguard is. */
const guard = [0.33, 0.27, 0.36, 0.36, 0];

export function FieldHands({
  player: p,
  avatarModel,
}: {
  player: Fighter;
  avatarModel?: ArenaModel;
}) {
  const kit = p.slot ? 4 : p.kit,
    pistol = kit === 4;
  const { get, arm } = useKit(p.outfit, avatarModel);
  const parts = useMemo(
    () => ({
      grip: get("RightGrip"),
      support: get("LeftSupport"),
      cup: get("LeftCup"),
      mag: get("LeftMag"),
      right: arm(),
      left: arm(),
    }),
    [get, arm],
  );
  const wrist = useMemo(() => new Vector3(), []);
  const nodes = useHands();
  useFrame(({ camera }, dt) => {
    const { grip, drop } = reloadPose(kit, p.reload);
    const hold = pistol ? parts.cup : parts.support;
    const busy = grip > 0.45;
    parts.support.visible = !pistol && !busy && !p.hook;
    parts.cup.visible = pistol && !busy && !p.hook;
    parts.mag.visible = busy && !p.hook;
    parts.left.visible = !p.hook;
    goal.copy(nodes[hold.name]!.position);
    goal.z -= guard[kit]!;
    // Round the outside of the gun on the way to the magazine.
    const out = Math.sin(Math.PI * grip);
    way.copy(nodes["LeftMag"]!.position);
    way.y += (pistol ? -0.17 : -0.125) - drop * 0.24;
    way.z += (pistol ? 0.04 : -0.13) + drop * 0.045;
    goal.lerp(way, grip);
    goal.x -= out * 0.05;
    goal.y -= out * 0.03;
    wrist.lerp(goal, wrist.lengthSq() ? 1 - Math.exp(-34 * dt) : 1);
    for (const hand of [parts.support, parts.cup, parts.mag]) hand.position.copy(wrist);
    bend(parts.left, wrist, "left", camera);
    bend(parts.right, parts.grip.position, "right", camera);
  });
  return (
    <>
      {Object.entries(parts).map(([name, part]) => (
        <primitive key={name} object={part} dispose={null} />
      ))}
    </>
  );
}

const below = new Vector3(0.24, -0.62, -0.36),
  guardAt = new Vector3(0.315, -0.198, -0.46),
  windAt = new Vector3(0.415, -0.055, -0.39),
  cutAt = new Vector3(-0.13, -0.155, -0.61);
/** The knife is ready in the right fist, and every trigger cuts across the view. */
export function KnifeHands({
  player: p,
  still,
  avatarModel,
}: {
  player: Fighter;
  still: boolean;
  avatarModel?: ArenaModel;
}) {
  const { get, arm } = useKit(p.outfit, avatarModel);
  const root = useRef<Group>(null),
    right = useRef<Group>(null),
    left = useRef<Group>(null);
  const parts = useMemo(
    () => ({
      fist: get("RightKnife"),
      blade: get("Knife"),
      sleeve: arm(),
      guard: get("LeftGuard"),
      other: arm(),
    }),
    [get, arm],
  );
  const clock = useRef({ up: 0, swing: 0, time: 0, left: 0 });
  useFrame(({ camera }, dt) => {
    const c = clock.current;
    c.time += dt;
    c.up = Math.min(1, c.up + dt / knife.draw);
    // Held attacks follow so closely that the rest between them may never arrive.
    if (p.throw > c.left) c.swing = 0;
    c.left = p.throw;
    c.swing = handSwing(c.swing, p.throw, dt);
    root.current!.position.copy(camera.position);
    root.current!.quaternion.copy(camera.quaternion);
    const s = c.swing / toss.swing,
      hit = 1 - toss.release / toss.swing;
    const wind = smoothstep(s, 0, hit * 0.5),
      cut = smoothstep(s, hit * 0.5, hit + 0.08),
      home = smoothstep(s, hit + 0.14, 1);
    swing.lerpVectors(below, guardAt, smoothstep(c.up, 0, 1));
    const stride = still ? 0 : Math.min(1, p.speed / 8) * Math.sin(c.time * 11);
    if (!still) swing.y += Math.sin(c.time * 2.1) * 0.004 + stride * 0.014;
    swing.lerp(windAt, wind).lerp(cutAt, cut).lerp(guardAt, home);
    const pull = wind * (1 - home);
    const sweep = cut * (1 - home);
    freeHand(
      right.current!,
      parts.fist,
      parts.sleeve,
      swing,
      goal.set(0.495 - 0.2 * sweep, -0.37 + 0.09 * pull, -0.12),
      0.79 - 0.32 * pull + 1.27 * sweep,
      -0.17 - 0.09 * sweep,
    );
    swing.set(
      -0.326 - pull * 0.065,
      -0.223 - (1 - c.up) * 0.34 - pull * 0.12 - stride * 0.013,
      -0.47 + pull * 0.08,
    );
    freeHand(
      left.current!,
      parts.guard,
      parts.other,
      swing,
      goal.set(-0.49, -0.37, -0.11),
      -0.18 - pull * 0.26,
      -0.19,
    );
  });
  return (
    <group ref={root}>
      <group ref={right}>
        {(["fist", "blade", "sleeve"] as const).map((k) => (
          <primitive key={parts[k].uuid} object={parts[k]} dispose={null} />
        ))}
      </group>
      <group ref={left}>
        <primitive object={parts.guard} dispose={null} />
        <primitive object={parts.other} dispose={null} />
      </group>
    </group>
  );
}

const rest = new Vector3(0.235, -0.19, -0.43);

/** The grenade comes up, the left hand pulls the ring, and the right arm throws it overhand. */
export function GrenadeHands({
  player: p,
  still,
  avatarModel,
}: {
  player: Fighter;
  still: boolean;
  avatarModel?: ArenaModel;
}) {
  const { get, arm } = useKit(p.outfit, avatarModel);
  const root = useRef<Group>(null),
    right = useRef<Group>(null),
    left = useRef<Group>(null);
  const parts = useMemo(
    () => ({
      closed: get("RightNade"),
      open: get("RightOpen"),
      shell: get(p.hold === 2 ? "Smoke" : "Frag"),
      pull: get("LeftMag"),
      ring: get("Ring"),
      sleeve: arm(),
      other: arm(),
    }),
    [get, arm, p.hold],
  );
  const clock = useRef({ draw: toss.draw, swing: 0, time: 0, wind: 0 });
  const wrist = useMemo(() => new Vector3(), []);
  useFrame(({ camera }, dt) => {
    const c = clock.current;
    c.time += dt;
    // Keep the pin pull and the arm swing on separate clocks.
    c.draw = Math.min(Math.max(0, c.draw - dt), p.draw + 0.12);
    c.swing = handSwing(c.swing, p.draw ? 0 : p.throw, dt);
    root.current!.position.copy(camera.position);
    root.current!.quaternion.copy(camera.quaternion);
    const t = 1 - c.draw / toss.draw;
    if (!p.throw) c.wind = MathUtils.damp(c.wind, p.charge / toss.full, 14, dt);
    const { wind, crest, reach, down, open } = overhand(
      c.swing / toss.swing,
      c.wind * smoothstep(t, 0.6, 1),
    );
    swing.lerpVectors(below, rest, smoothstep(t, 0, 0.5));
    if (!still) swing.y += Math.sin(c.time * 2.1) * 0.004;
    swing.x += 0.105 * wind - 0.14 * reach - 0.35 * down;
    swing.y += 0.21 * wind + 0.21 * crest + 0.32 * reach - 0.28 * down;
    swing.z += 0.11 * wind + 0.04 * crest - 0.15 * reach - 0.02 * down;
    freeHand(
      right.current!,
      parts.closed,
      parts.sleeve,
      swing,
      goal.set(
        0.43 + 0.085 * wind - 0.17 * reach - 0.26 * down,
        -0.36 + 0.17 * wind + 0.225 * reach - 0.22 * down,
        -0.095 - 0.06 * reach,
      ),
      0.14 - 0.39 * wind + 0.9 * reach + 1.27 * down,
      -0.08 + 0.23 * wind - 0.28 * reach,
    );
    parts.closed.visible = parts.shell.visible = !open;
    parts.open.visible = open;
    // The left hand meets the ring, then rips it out to the side.
    const meet = smoothstep(t, 0.15, 0.5),
      rip = smoothstep(t, 0.59, 0.83);
    const hand = right.current!;
    const puller = left.current!;
    puller.visible = t < 1 && !c.swing;
    puller.position
      .set(-0.3, -0.5, -0.4)
      .lerp(
        goal.set(hand.position.x - 0.035, hand.position.y + 0.075, hand.position.z + 0.01),
        meet,
      )
      .lerp(goal.set(-0.24, -0.16, -0.42), rip)
      .lerp(goal.set(-0.38, -0.51, -0.29), smoothstep(t, 0.78, 1));
    puller.quaternion.setFromUnitVectors(
      FORWARD,
      way.subVectors(puller.position, elbows.left).normalize(),
    );
    puller.rotateZ(-0.32);
    wrist.copy(parts.pull.position);
    bend(parts.other, wrist, "left", camera);
  });
  return (
    <group ref={root}>
      <group ref={right}>
        {(["closed", "open", "shell", "sleeve"] as const).map((k) => (
          <primitive key={k + parts[k].uuid} object={parts[k]} dispose={null} />
        ))}
      </group>
      <group ref={left}>
        {(["pull", "ring", "other"] as const).map((k) => (
          <primitive key={k + parts[k].uuid} object={parts[k]} dispose={null} />
        ))}
      </group>
    </group>
  );
}
