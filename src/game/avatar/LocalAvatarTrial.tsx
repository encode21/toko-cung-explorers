/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { LocalAvatar } from "@/state/local-avatar";
import type { AvatarV2Props } from "./BaseAvatarV2";
import { clubNow, danceFor } from "../club/store";
import { onLounger } from "../seribu/sunbeds";
import { createDrinkCup, updateDrinkCup } from "./drink-cup";
import { isFlightAnimation } from "./flight-clips";
import { avatarGroundOffset } from "./grounding";
import { createActionBlend } from "./action-blend";
import { createTurnLean } from "./turn-lean";
import { isHandFreeJump, isJumpAnimation, jumpBlendSeconds } from "./jump-clips";
import { mealClip } from "./meal";
import { isRideAnimation } from "./ride-clips";
import { carBoardingPose, riderSeat } from "../vehicles/runtime";
import { sharedAssetUrl, dyeFittedHair, usesFittedHair } from "./aether-hair";
import { createTrialProportions, trialScale } from "./trial-proportions";
import { createAetherCombat } from "./aether-combat";
import { createMotorcyclePose } from "./motorcycle-pose";
import { createAetherRide } from "./aether-ride";
import { createLocalSaddle } from "./local-saddle";
import { usePetRide } from "../pets/ride";
import { sitOnHorse } from "./saddle-pose";
import { SoftShadow } from "./SoftShadow";
import { isSwimAnimation } from "./swim-clips";

import { sharedLook, hasTrialOutfit } from "../../identity/shared-look";
import type { ExplorerAppearance } from "../../identity/explorer";
import { EXPLORER_URL } from "./explorer-rig";
import { createTrialOutfit } from "./trial-outfit";
import { createTrialAccessories } from "./trial-accessories";

const stride = /^(Carry)?(Walk|Run)$/;
const single = new Set([
  "Hit",
  "GetUp",
  "Wave",
  "Drink",
  "SitDrink",
  "Eat",
  "SitEat",
  "Angry",
  "Laugh",
]);

const models = {
  oguri: {
    name: "Oguri",
    cupScale: 0.55,
    mouth: "Mouth_Root_0188",
    left: "Hand_Attach_L_0312",
    right: "Hand_Attach_R_0349",
  },
  valeriy: {
    name: "Valeriy",
    cupScale: 0.85,
    mouth: "+ToothBone_U_A01_059",
    left: "Bip001_L_Hand_027",
    right: "Bip001_R_Hand_079",
  },
  aether: {
    name: "Aether",
    cupScale: 0.65,
    mouth: "AetherMouth",
    left: "AetherGripL",
    right: "AetherGripR",
  },
} as const;

function createTrial(
  asset: { scene: T.Group; animations: T.AnimationClip[] },
  id: LocalAvatar,
  arena: boolean,
) {
  const model = models[id];
  const clips = new Map(asset.animations.map((c) => [c.name, c]));
  for (const key of ["Idle", "Walk", "Run", "Jump"]) {
    const clip = clips.get(key);
    if (!clip?.tracks.length || !Number.isFinite(clip.duration) || clip.duration <= 0)
      throw new Error(model.name + " GLB is missing " + key);
  }
  const scene = clone(asset.scene);
  // Mesh data is shared with useGLTF. Each instance owns its skeleton and mixer.
  const skeletons = new Set<T.Skeleton>();
  scene.traverse((node) => {
    if (node instanceof T.SkinnedMesh) {
      node.frustumCulled = false;
      node.castShadow = true;
      // SkeletonUtils clones each mesh separately. Reuse one joint palette for
      // all primitives that share both the inverse binds and cloned joints.
      const candidate = node.skeleton;
      const shared = [...skeletons].find(
        (rig) =>
          rig.bones.length === candidate.bones.length &&
          rig.bones.every(
            (bone, i) =>
              bone === candidate.bones[i] &&
              rig.boneInverses[i]!.equals(candidate.boneInverses[i]!),
          ),
      );
      if (shared) node.skeleton = shared;
      else skeletons.add(candidate);
    }
  });
  // Preserve every original joint name. Grip readers expect a wrist with the palm
  // 4 cm below it. Attach an empty socket to the model's existing hand locator.
  const cup = arena ? null : createDrinkCup(true, false);
  const mouth = scene.getObjectByName(model.mouth);
  const aim = new T.Vector3(),
    tip = new T.Vector3(),
    tilt = new T.Quaternion();
  if (cup)
    for (const [side, bone] of [
      ["Left", model.left],
      ["Right", model.right],
    ] as const) {
      const hand = scene.getObjectByName(bone);
      if (!hand) continue;
      let anchor = hand;
      if (id === "valeriy") {
        // Valeriy's locator is at the wrist. Offset into the palm in bind space.
        anchor = new T.Group();
        anchor.position.set(0.0734, -0.0041, side === "Left" ? -0.0068 : 0.0068);
        hand.add(anchor);
      }
      const grip = new T.Group();
      grip.name = side + "Hand";
      grip.position.set(0, 0.04, -0.007);
      anchor.add(grip);
      if (side === "Left") anchor.add(cup);
    }
  const mixer = new T.AnimationMixer(scene);
  const combat = arena && id !== "valeriy" ? createAetherCombat(scene, clips) : null;
  const ride = !arena && id === "aether" ? createAetherRide(scene) : null;
  const bike = !arena && id !== "valeriy" ? createMotorcyclePose(scene, id) : null;
  const saddle = arena ? null : createLocalSaddle(scene, id);
  const proportions = createTrialProportions(scene, id);
  const blend = createActionBlend();
  const lean = createTurnLean();
  let active: T.AnimationAction | undefined;
  let lastPhase: string | undefined;
  let velocity = 0,
    walking = false,
    running = false,
    takeoff = -Infinity;
  const world = new T.Vector3();

  function update(
    props: AvatarV2Props,
    root: T.Group,
    placement: T.Group,
    shadow: T.Mesh | null,
    delta: number,
  ) {
    if (props.remoteGroup && !props.remoteGroup.current?.visible) return;
    const dt = Math.min(delta, 0.1);
    const speed = props.speed ?? 0;
    velocity = T.MathUtils.damp(
      velocity,
      typeof speed === "number" ? speed : speed.current,
      20,
      dt,
    );
    walking = velocity > (walking ? 0.1 : 0.35);
    running = velocity > (running ? 5 : 5.8);
    const locomotion = running ? "Run" : walking ? "Walk" : "Idle";
    const requested =
      typeof props.animation === "object" ? props.animation.current : props.animation;
    const dance =
      !requested && !walking && props.dancePlayerId ? danceFor(props.dancePlayerId) : null;
    root.getWorldPosition(world);
    const onPet = requested === "RideBike" && props.sportPose === sitOnHorse;
    let phase: string = onPet ? "RideMount" : (requested ?? locomotion);
    if (dance) phase = "Dance_" + dance.id;
    else if (requested === "CarryBox") phase = "Carry" + locomotion;
    else if (requested === "LieDown" && onLounger(world.x, world.y, world.z)) phase = "Recline";
    const held = isHandFreeJump(phase) && props.holdingFish?.();
    const clip =
      (held && clips.get("HeldFish_" + phase)) ||
      clips.get(mealClip(phase)) ||
      clips.get(locomotion)!;
    const next = mixer.clipAction(clip);
    if (active !== next) {
      const previous = active?.getClip();
      let offset = 0;
      if (
        active &&
        previous &&
        ((stride.test(previous.name) && stride.test(phase)) ||
          (isSwimAnimation(previous.name) && isSwimAnimation(phase)))
      ) {
        offset = (active.time / previous.duration) * clip.duration;
      } else if (isJumpAnimation(lastPhase) && stride.test(phase)) offset = next.time;
      const once = isJumpAnimation(phase) || single.has(clip.name);
      next.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = once;
      blend.to(next, jumpBlendSeconds(phase, lastPhase), offset, once);
      active = next;
    }
    lastPhase = phase;
    // Match the distance covered per cycle by the new feet, while leaving
    // physics and network speed alone. Keep rapid movement legible at high speeds.
    const cadence = phase.endsWith("Walk")
      ? T.MathUtils.clamp((velocity * clip.duration) / 1.55, 0.7, 1.7)
      : phase.endsWith("Run")
        ? T.MathUtils.clamp((velocity * clip.duration) / 2.7, 0.8, 1.45)
        : 1;
    next.timeScale = T.MathUtils.damp(next.timeScale, cadence, 10, dt);
    if (dance && clip.name === phase)
      next.time = Math.max(0, (clubNow() - dance.startedAt) / 1000) % clip.duration;
    combat?.restore();
    saddle?.restore();
    bike?.restore(placement);
    ride?.restore();
    proportions.restore();
    blend.update(dt);
    mixer.update(dt);
    proportions.apply(props.avatar?.explorer, phase);
    lean(scene, root, velocity, dt, !!props.groundToWorld && stride.test(phase));
    if (combat && props.sportPose) {
      combat.apply(
        props.sportPose,
        typeof props.arena === "object" ? props.arena.current.crouch : 0,
      );
      return;
    }
    if (cup) updateDrinkCup(cup, scene, phase, next.time, true);
    if (mouth && cup?.visible && cup.parent) {
      // The left hand lifts the cup. Aim the straw or bite in the palm's
      // coordinates so leaning forward while seated keeps it near the lips.
      cup.parent.worldToLocal(mouth.getWorldPosition(aim)).normalize();
      if (phase.endsWith("Drink")) tip.set(-0.096, 0.269, -0.03).normalize();
      else tip.set(0, 1, 0);
      tilt.setFromUnitVectors(tip.applyQuaternion(cup.quaternion), aim);
      cup.quaternion.premultiply(tilt);
      cup.position.copy(aim).multiplyScalar(0.026);
      cup.scale.multiplyScalar(model.cupScale);
    }
    const grounded =
      props.groundToWorld &&
      world.y > -5 &&
      !/^Sit(Drink|Eat|$)/.test(phase) &&
      phase !== "Piggyback" &&
      !isRideAnimation(phase) &&
      !isJumpAnimation(phase) &&
      !isSwimAnimation(phase) &&
      !isFlightAnimation(phase);
    // The trial has longer shins than Explorer. The bench anchor adds
    // its own offset to the feet-origin visual before this local correction.
    const seated = phase === "Sit" || phase === "SitDrink" || phase.startsWith("SitEat");
    if (onPet)
      saddle?.apply(
        placement,
        props.remoteGroup ? (props.petLook ?? null) : usePetRide.getState().look,
      );
    else placement.position.set(0, grounded ? avatarGroundOffset(world) : seated ? -0.125 : 0, 0);
    const seatOffset = proportions.seatOffset(phase);
    placement.position.y += seatOffset;
    if ((ride || bike) && !onPet && props.dancePlayerId) {
      const pose = carBoardingPose(props.dancePlayerId);
      if (pose) ride?.apply(pose.seat, pose, undefined, undefined, seatOffset);
      if (
        pose?.bikeGrips ||
        (!pose && (phase === "RideDrive" || phase === "RideBike" || phase === "RidePassenger"))
      ) {
        const seat = riderSeat(props.dancePlayerId);
        if (seat?.bike) {
          bike?.apply(
            placement,
            seat,
            pose ? T.MathUtils.smoothstep(pose.progress, 0.63, 0.96) : 1,
          );
        } else if (seat && !pose) {
          ride?.apply(seat, undefined, phase !== "RidePassenger", false, seatOffset);
        }
      }
    }
    if (shadow) {
      const standing = !!grounded && /^(Carry)?(Idle|Walk|Run)$|^Wave$/.test(phase);
      if (standing) takeoff = world.y + placement.position.y;
      const height = standing ? 0 : world.y - takeoff;
      shadow.visible = standing || (isJumpAnimation(phase) && height > -0.1 && height < 2);
      if (shadow.visible) {
        shadow.position.y = 0.028 - height;
        shadow.scale.setScalar(1 - 0.3 * Math.max(0, height));
      }
    }
  }
  function dispose() {
    active = undefined;
    blend.clear();
    lastPhase = undefined;
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    skeletons.forEach((s) => s.dispose());
  }
  return { scene, update, dispose };
}

// Load the existing wardrobe only on characters wearing a custom item.
function TrialWardrobe({
  scene,
  bindScene,
  id,
  look,
  avatar,
  speed,
  previewTrail,
  remoteGroup,
}: AvatarV2Props & {
  scene: T.Object3D;
  bindScene: T.Object3D;
  id: "aether" | "oguri";
  look: ExplorerAppearance;
}) {
  const { scene: source } = useGLTF(EXPLORER_URL);
  const accessories = useRef<ReturnType<typeof createTrialAccessories> | null>(null);
  useLayoutEffect(
    () => createTrialOutfit(scene, id, source, look, bindScene),
    [scene, id, source, look, bindScene],
  );
  const hair = avatar?.hair;
  useLayoutEffect(() => {
    const equipped = createTrialAccessories(scene, id, source, look, hair);
    accessories.current = equipped;
    return () => {
      accessories.current = null;
      equipped();
    };
  }, [scene, id, source, look, hair]);
  useFrame((_, dt) => {
    if (remoteGroup && !remoteGroup.current?.visible) return;
    const velocity = typeof speed === "object" ? speed.current : (speed ?? 0);
    accessories.current?.update(
      Math.min(dt, 0.1),
      useRenderBudget.getState().tier,
      velocity > 0.35,
      previewTrail,
    );
  });
  return null;
}

// Aether and Oguri load on demand. Valeriy remains development-only.
export default function LocalAvatarTrial(props: AvatarV2Props & { localTrial: LocalAvatar }) {
  const id = props.localTrial;
  const model = models[id];
  const asset = useGLTF(
    import.meta.env.DEV && id === "valeriy"
      ? `/art/oguri-local/${model.name}.glb`
      : sharedAssetUrl(id, props.avatar?.hair),
  );
  const arena = !!props.arena;
  const trial = useMemo(() => createTrial(asset, id, arena), [asset, id, arena]);
  const root = useRef<T.Group>(null),
    placement = useRef<T.Group>(null),
    shadow = useRef<T.Mesh>(null);
  useLayoutEffect(() => trial.dispose, [trial]);
  const look = useMemo(() => sharedLook(props.avatar?.explorer), [props.avatar?.explorer]);
  const customized =
    hasTrialOutfit(look) ||
    [
      look.headwear,
      look.hairDecoration,
      look.eyewear,
      look.audio,
      look.neck,
      look.back,
      look.aura,
    ].some((item) => item !== "none");
  const shade = props.avatar?.explorer?.colors.hair ?? props.avatar?.hairColor;
  useLayoutEffect(() => {
    if (usesFittedHair(id, props.avatar?.hair))
      return dyeFittedHair(trial.scene, props.avatar?.hair, shade);
    return undefined;
  }, [trial, id, props.avatar?.hair, shade]);
  useFrame((_, delta) => {
    if (root.current && placement.current)
      trial.update(props, root.current, placement.current, shadow.current, delta);
  });
  return (
    <group ref={root} name={model.name + "LocalTrial"}>
      <group ref={placement}>
        <primitive
          object={trial.scene}
          scale={trialScale(id, props.avatar?.explorer)}
          dispose={null}
        />
        {id !== "valeriy" && customized && (
          <Suspense fallback={null}>
            <TrialWardrobe
              {...props}
              scene={trial.scene}
              id={id}
              bindScene={asset.scene}
              look={look}
            />
          </Suspense>
        )}
        {props.groundToWorld && <SoftShadow ref={shadow} />}
      </group>
    </group>
  );
}
