/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { fabricPath, trimPath, usesCollection } from "./collection-mesh";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { Suspense, useDeferredValue, useLayoutEffect, useMemo, useRef } from "react";
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { LocalAvatar } from "@/state/local-avatar";
import { AssetBoundary, type AvatarV2Props } from "./BaseAvatarV2";
import { attachMaleHair, maleHairUrl } from "./male-hair";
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
import { carBoardingPose, riderAction, riderSeat } from "../vehicles/runtime";
import { createBodyPose } from "./body-pose";
import { createJumpFeel } from "./jump-feel";
import { sharedAssetUrl, dyeFittedHair, usesFittedHair } from "./aether-hair";
import { createTrialProportions, trialScale } from "./trial-proportions";
import { stairAt } from "../player/stairs";
import { createTrialGround } from "./trial-ground";
import { createRunStop, STOP_RELEASE } from "./run-stop";
import { bindTrialRod, trialCarryJump } from "./trial-carry";
import { jumpLead, type JumpLead } from "./trial-jump";
import { createStrideCycle } from "./stride-cycle";
import { trialJump, trialStride } from "./trial-stride";
import { createAetherCombat } from "./aether-combat";
import { createMotorcyclePose } from "./motorcycle-pose";
import { createAetherRide } from "./aether-ride";
import { createLocalSaddle } from "./local-saddle";
import { usePetRide } from "../pets/ride";
import { sitOnHorse } from "./saddle-pose";
import { SoftShadow } from "./SoftShadow";
import { isSwimAnimation } from "./swim-clips";

import { playerLook } from "../../identity/player-wardrobe";
import { characterNight, lightCharacter } from "./trial-lighting";
import { applyTrialSkin } from "./trial-skin";
import { starterGarments } from "../../identity/shared-look";
import type { ExplorerAppearance } from "../../identity/explorer";
import { EXPLORER_URL } from "./explorer-rig";
import { createTrialOutfit } from "./trial-outfit";
import { createTrialAccessories, needsAccessorySource } from "./trial-accessories";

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
  const worldStride = !arena && id !== "valeriy";
  const stop = worldStride ? createRunStop() : null;
  if (worldStride) {
    for (const key of ["Stroll", "StopLeft", "StopRight"] as const)
      clips.set(key, trialStride(asset.scene, id, clips.get("Walk")!, key, "wardrobe"));
    for (const key of ["Walk", "Run"])
      clips.set(key, trialStride(asset.scene, id, clips.get(key)!, undefined, "wardrobe"));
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
  if (worldStride) bindTrialRod(scene, clips.get("CarryIdle")!);
  const mixer = new T.AnimationMixer(scene);
  const combat = arena && id !== "valeriy" ? createAetherCombat(scene, clips) : null;
  const body = arena ? null : createBodyPose(scene);
  const jumpFeel = createJumpFeel();
  const ride = !arena && id === "aether" ? createAetherRide(scene) : null;
  const bike = !arena && id !== "valeriy" ? createMotorcyclePose(scene, id) : null;
  const saddle = arena ? null : createLocalSaddle(scene, id);
  const feet = worldStride ? createTrialGround(scene, id, true) : null;
  const proportions = createTrialProportions(scene, id);
  const blend = createActionBlend();
  const cycle = worldStride ? createStrideCycle(mixer, clips) : null;
  const lean = createTurnLean();
  let active: T.AnimationAction | undefined;
  let lastPhase: string | undefined;
  let resting = 0;
  let lead: JumpLead = 0;
  let velocity = 0,
    walking = false,
    shortStep = false,
    running = false,
    takeoff = -Infinity;
  const world = new T.Vector3();
  const motion = new T.Vector3();

  function update(
    props: AvatarV2Props,
    look: ExplorerAppearance,
    root: T.Group,
    placement: T.Group,
    shadow: T.Mesh | null,
    delta: number,
  ) {
    if (props.remoteGroup && !props.remoteGroup.current?.visible) {
      stop?.reset();
      return;
    }
    const remote = !!props.remoteGroup && !props.own;
    const dt = Math.min(delta, 0.1);
    const speed = props.speed ?? 0;
    const inputSpeed = typeof speed === "number" ? speed : speed.current;
    velocity = T.MathUtils.damp(velocity, inputSpeed, 20, dt);
    walking = velocity > (walking ? 0.1 : 0.35) || (worldStride && inputSpeed > 0.35);
    running = velocity > (running ? 5 : 5.8);
    const locomotion = running ? "Run" : walking ? "Walk" : "Idle";
    const requested =
      typeof props.animation === "object" ? props.animation.current : props.animation;
    const dance =
      !requested && !walking && props.dancePlayerId ? danceFor(props.dancePlayerId) : null;
    motion.copy(world);
    root.getWorldPosition(world);
    const onPet = requested === "RideBike" && props.sportPose === sitOnHorse;
    let phase: string = onPet ? "RideMount" : (requested ?? locomotion);
    if (dance) phase = "Dance_" + dance.id;
    else if (requested === "CarryBox") phase = "Carry" + locomotion;
    else if (requested === "LieDown" && onLounger(world.x, world.y, world.z)) phase = "Recline";
    const held = isHandFreeJump(phase) && (props.holdingFish?.() || props.holdingParcel?.());
    const airborne = worldStride && (phase === "Jump" || phase === "JumpFall");
    if (airborne && phase !== lastPhase) {
      if (phase === "Jump" || lastPhase !== "Jump") {
        const progress =
          active && stride.test(active.getClip().name)
            ? active.time / active.getClip().duration
            : 0;
        lead = jumpLead(progress, Math.max(inputSpeed, velocity));
      } else if (inputSpeed < 0.65) lead = 0;
      else if (!lead) lead = 1;
    }
    // Use the compression of the first running step for a moving landing.
    // Keep the network landing phase and the two-foot settle when stopping.
    const movingLanding = worldStride && phase === "JumpLand" && inputSpeed >= 0.65 && walking;
    if (movingLanding) phase = held ? "Carry" + locomotion : locomotion;
    const freeStride = worldStride && !requested && !dance;
    const footTravel =
      worldStride &&
      props.groundToWorld &&
      (freeStride || movingLanding || requested === "CarryBox");
    const flight = footTravel ? stairAt(world.x, world.y, world.z) : undefined;
    if (!freeStride || flight) stop?.reset();
    const braking =
      freeStride && !flight
        ? stop?.update(
            dt,
            world,
            running,
            inputSpeed,
            active ? active.time / active.getClip().duration : 0,
          )
        : undefined;
    if (braking) phase = braking;
    // Don't wait for damped velocity to catch up after release. Retain the
    // walk dead band for small but intentional joystick movements.
    else if (freeStride && inputSpeed <= 0.1) phase = "Idle";
    // The internal short walk still uses the public Walk phase. A dead band
    // keeps a thumb held near the changeover from repeatedly restarting fades.
    const starting = cycle?.prepare(dt, phase, lastPhase);
    const cycling = cycle && (phase === "Walk" || phase === "Run");
    const ageScale = trialScale(id, look) / trialScale(id);
    shortStep =
      worldStride &&
      phase === "Walk" &&
      ((!!starting && !flight) ||
        velocity <
          (flight
            ? flight.tread * (shortStep ? 3.95 : 3.65)
            : (shortStep ? 2.24 : 1.95) * ageScale));
    let clip =
      (shortStep && clips.get("Stroll")) ||
      (held && !worldStride && clips.get("HeldFish_" + phase)) ||
      clips.get(mealClip(phase)) ||
      clips.get(locomotion)!;
    if (airborne) clip = trialJump(asset.scene, id, clip, lead, "wardrobe");
    if (worldStride && held && !movingLanding) clip = trialCarryJump(clip, clips.get("CarryIdle")!);
    const next = mixer.clipAction(clip);
    if (active !== next) {
      const previous = active?.getClip();
      const touchdown = worldStride && isHandFreeJump(lastPhase) && stride.test(phase);
      let offset = 0;
      if (
        active &&
        previous &&
        ((stride.test(previous.name) && stride.test(phase)) ||
          (isSwimAnimation(previous.name) && isSwimAnimation(phase)))
      ) {
        offset = (active.time / previous.duration) * clip.duration;
      } else if (cycling && starting && lastPhase !== "Walk" && lastPhase !== "Run")
        offset = cycle.offset(feet?.plantedSide()) * clip.duration;
      else if (touchdown) offset = lead === -1 ? 0.5 * clip.duration : 0;
      else if (airborne && active && lastPhase === phase) offset = active.time;
      else if (isJumpAnimation(lastPhase) && stride.test(phase)) offset = next.time;
      const once = !!braking || isJumpAnimation(phase) || single.has(clip.name);
      next.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = once;
      const leavingStop = freeStride && lastPhase?.startsWith("Stop");
      const settling =
        freeStride && phase === "Idle" && (lastPhase === "Run" || lastPhase === "Walk");
      if ((settling || leavingStop) && phase === "Idle" && !flight && !remote)
        feet?.gather(motion.subVectors(world, motion), props.walkSurface?.current);
      let fade = jumpBlendSeconds(phase, lastPhase);
      if (airborne && phase === "Jump" && !isSwimAnimation(lastPhase)) fade = 0.11;
      // The fall ends at heel strike. Release its planted foot before the
      // moving stride pulls it below the ground during the crossfade.
      else if (touchdown) fade = phase.endsWith("Run") ? 0.035 : 0.08;
      else if (cycling && (lastPhase === "Walk" || lastPhase === "Run")) {
        // Keep the contact order through a reversible stick transition.
        const acceleration = T.MathUtils.smoothstep(Math.abs(inputSpeed - velocity), 0, 2.5);
        fade = lastPhase === phase ? 0.18 : 0.35 - 0.1 * acceleration;
      } else if (cycling && starting) fade = 0.15;
      else if (braking) fade = 0.19;
      else if (leavingStop) fade = phase === "Idle" ? STOP_RELEASE : 0.14;
      else if (settling) fade = 0.2;

      // Several strides may still be visible during deceleration. Slow all of
      // them to avoid taking an extra step after the player has stopped.
      if (braking || settling) {
        for (const key of ["Run", "Walk", "Stroll"]) {
          const action = mixer.existingAction(clips.get(key)!);
          if (action?.isRunning()) action.halt(0.045);
        }
      } else if (cycling) {
        // A reversal can cancel a halt while several strides are still live.
        for (const key of ["Run", "Walk", "Stroll"]) {
          const action = mixer.existingAction(clips.get(key)!);
          if (action?.isScheduled()) {
            action.stopWarping();
            action.paused = false;
          }
        }
      }
      const smooth = airborne || touchdown || !!braking || !!leavingStop || settling || !!cycling;
      blend.to(next, fade, offset, once || touchdown, smooth);
      active = next;
    }
    lastPhase = phase;
    if (!cycling) {
      const cadence = phase.endsWith("Walk")
        ? T.MathUtils.clamp((velocity * clip.duration) / 1.55, 0.7, 1.7)
        : phase.endsWith("Run")
          ? T.MathUtils.clamp((velocity * clip.duration) / 2.7, 0.8, 1.45)
          : 1;
      next.timeScale = T.MathUtils.damp(next.timeScale, cadence, 10, dt);
    }
    if (dance && clip.name === phase)
      next.time = Math.max(0, (clubNow() - dance.startedAt) / 1000) % clip.duration;
    feet?.restore();
    body?.restore();
    combat?.restore();
    saddle?.restore();
    bike?.restore(placement);
    ride?.restore();
    proportions.restore();
    blend.update(dt);
    if (cycling) cycle.sync(next, inputSpeed, ageScale, flight?.tread);
    mixer.update(dt);
    proportions.apply(look, held ? "CarryIdle" : phase, dt);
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
      (!isJumpAnimation(phase) || (worldStride && phase === "JumpLand")) &&
      !isSwimAnimation(phase) &&
      !isFlightAnimation(phase);
    // The trial has longer shins than Explorer. The bench anchor adds
    // its own offset to the feet-origin visual before this local correction.
    const seated = phase === "Sit" || phase === "SitDrink" || phase.startsWith("SitEat");
    if (onPet)
      saddle?.apply(placement, remote ? (props.petLook ?? null) : usePetRide.getState().look);
    else placement.position.set(0, grounded ? avatarGroundOffset(world) : seated ? -0.125 : 0, 0);
    const seatOffset = proportions.seatOffset(phase);
    placement.position.y += seatOffset;
    const correctSteps = grounded && !remote && (freeStride || movingLanding);
    feet?.apply(
      root,
      dt,
      velocity,
      flight,
      footTravel ? props.walkSurface?.current : null,
      correctSteps ? !!braking || next.weight < 0.9999 : undefined,
      cycle?.lift,
      phase === "Idle",
    );
    const crouch = jumpFeel(requested, inputSpeed, dt, scene);
    const action = riderAction(props.dancePlayerId) ?? props.bodyAction?.() ?? crouch;
    resting = T.MathUtils.damp(resting, seated ? 1 : 0, 9, dt);
    if (action) body?.apply(action);
    else if (seated)
      body?.rest(resting, props.seat?.current, phase === "Sit", id === "oguri" ? "closed" : "wide");
    else if ((ride || bike) && !onPet && props.dancePlayerId) {
      const pose = carBoardingPose(props.dancePlayerId);
      if (pose) ride?.apply(pose.seat, pose, undefined, undefined, seatOffset);
      if (pose && !ride && !pose.bikeGrips)
        bike?.sit(
          placement,
          pose.seat,
          pose.driver,
          T.MathUtils.smoothstep(pose.progress, 0.67, 0.97),
        );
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
          const driver = phase !== "RidePassenger";
          if (ride) ride.apply(seat, undefined, driver, false, seatOffset);
          else bike?.sit(placement, seat, driver);
        }
      }
    }
    if (shadow) {
      const standing = !!grounded && (!!braking || /^(Carry)?(Idle|Walk|Run)$|^Wave$/.test(phase));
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

type OutfitTarget = {
  scene: T.Object3D;
  bindScene: T.Object3D;
  id: "aether" | "oguri";
  look: ExplorerAppearance;
};

// No loader or async dependency. Install the neutral cut before the first
// frame, both for empty slots and while a selected outfit is suspended.
function NeutralOutfit({ scene, bindScene, id, look }: OutfitTarget) {
  const night = useThree((s) => characterNight(s.scene));
  const {
    gender,
    colors: { skin },
  } = look;
  useLayoutEffect(() => {
    const neutral = playerLook(undefined, skin, gender);
    return createTrialOutfit(scene, id, null, neutral, bindScene, night);
  }, [scene, id, bindScene, skin, gender, night]);
  return null;
}

function TrialWardrobe({
  scene,
  bindScene,
  id,
  look,
  avatar,
  speed,
  previewTrail,
  remoteGroup,
}: AvatarV2Props & OutfitTarget) {
  const needsSource = !usesCollection(look) || needsAccessorySource(look);
  const [equipment] = useGLTF(needsSource ? [EXPLORER_URL] : []);
  const source = equipment?.scene ?? null;
  // Cache by texture URL, not by combination. A complete set uses one map.
  const [top] = useLoader(T.TextureLoader, fabricPath(id, look, "top"));
  const [bottom] = useLoader(T.TextureLoader, fabricPath(id, look, "bottom"));
  const [trim] = useLoader(T.TextureLoader, trimPath(look));
  const night = useThree((s) => characterNight(s.scene));
  const accessories = useRef<ReturnType<typeof createTrialAccessories> | null>(null);
  useLayoutEffect(() => {
    for (const texture of [top, bottom, trim])
      if (texture) {
        texture.colorSpace = T.SRGBColorSpace;
        texture.flipY = false;
      }
    return createTrialOutfit(scene, id, source, look, bindScene, night, { top, bottom, trim });
  }, [scene, id, source, look, bindScene, night, top, bottom, trim]);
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

// Keep this outside TrialWardrobe so fabric loading and the neutral outfit
// never hide a selected cut. The parent suspense waits for the hair GLB too.
function TrialMaleHair({
  scene,
  url,
  style,
  shade,
  headwear,
  top,
  speed,
  remoteGroup,
}: Pick<AvatarV2Props, "speed" | "remoteGroup"> & {
  scene: T.Object3D;
  url: string;
  style: string;
  shade: string | undefined;
  headwear: string;
  top: string;
}) {
  const asset = useGLTF(url);
  const night = useThree((s) => characterNight(s.scene));
  const hair = useRef<ReturnType<typeof attachMaleHair>>(undefined);
  useLayoutEffect(() => {
    const mounted = attachMaleHair(scene, asset.scene, style, shade, headwear, night, top);
    hair.current = mounted;
    return () => {
      hair.current = undefined;
      mounted?.();
    };
  }, [scene, asset.scene, style, shade, headwear, night, top]);
  useFrame((_, dt) => {
    if (remoteGroup && !remoteGroup.current?.visible) return;
    const velocity = typeof speed === "object" ? speed.current : (speed ?? 0);
    hair.current?.update(dt, useRenderBudget.getState().tier, velocity);
  });
  return null;
}

// Aether and Oguri load on demand. Valeriy remains development-only.
export default function LocalAvatarTrial(props: AvatarV2Props & { localTrial: LocalAvatar }) {
  const id = props.localTrial;
  const model = models[id];
  const look = useMemo(
    () =>
      playerLook(props.avatar?.explorer, props.avatar?.skin, id === "oguri" ? "female" : "male"),
    [props.avatar?.explorer, props.avatar?.skin, id],
  );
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
  const night = useThree((s) => characterNight(s.scene));
  const neutral = id !== "valeriy" && (
    <NeutralOutfit scene={trial.scene} id={id} bindScene={asset.scene} look={look} />
  );
  const customized =
    !starterGarments(look) ||
    [
      look.headwear,
      look.hairDecoration,
      look.eyewear,
      look.audio,
      look.neck,
      look.bag,
      look.back,
      look.aura,
    ].some((item) => item !== "none");
  // During a network fetch, keep the previous cut and its own dye on screen
  // together. A rapid second selection supersedes the pending render.
  const requested = props.avatar?.hair;
  const color = props.avatar?.explorer?.colors.hair ?? props.avatar?.hairColor;
  const { style, shade } = useDeferredValue(
    useMemo(() => ({ style: requested, shade: color }), [requested, color]),
  );
  const hairUrl = maleHairUrl(id, style);
  useLayoutEffect(() => {
    const skin = id !== "valeriy" && applyTrialSkin(trial.scene, id, look.colors.skin);
    const dye = usesFittedHair(id, style) ? dyeFittedHair(trial.scene, style, shade) : undefined;
    const lighting = lightCharacter(trial.scene, asset.scene, night);
    return () => {
      lighting();
      dye?.();
      if (skin) skin();
    };
  }, [trial, asset.scene, id, look.colors.skin, style, shade, night]);
  useFrame((_, delta) => {
    if (root.current && placement.current)
      trial.update(props, look, root.current, placement.current, shadow.current, delta);
  });
  return (
    <group ref={root} name={model.name + "LocalTrial"}>
      <group ref={placement}>
        <primitive object={trial.scene} scale={trialScale(id, look)} dispose={null} />
        {hairUrl && style && (
          <AssetBoundary key={hairUrl} fallback={null}>
            <TrialMaleHair
              {...props}
              scene={trial.scene}
              url={hairUrl}
              style={style}
              shade={shade}
              headwear={look.headwear}
              top={look.top}
            />
          </AssetBoundary>
        )}
        {id !== "valeriy" && customized ? (
          <Suspense fallback={neutral}>
            <TrialWardrobe
              {...props}
              scene={trial.scene}
              id={id}
              bindScene={asset.scene}
              look={look}
            />
          </Suspense>
        ) : (
          neutral
        )}
        {props.groundToWorld && <SoftShadow ref={shadow} />}
      </group>
    </group>
  );
}
