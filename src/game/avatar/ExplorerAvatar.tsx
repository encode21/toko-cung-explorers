/** @jsxImportSource @/game/jsx */
import { loungeClip } from "./lounge-clip";
import { onLounger } from "../seribu/sunbeds";
import { attachMountainOutfit } from "@/game/mountain/outfit-meshes";
import { attachRiderGear, useRiderGear } from "@/game/garasi/rider-gear";
import { createRidePose } from "./ride-pose";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { LOW_QUALITY } from "../engine/quality";
import { useGameSettings } from "@/state/game-settings";
import { hairTier, hasFittedMotion } from "./hair-motion";
import { wardrobeIdle } from "./wardrobe-idle";
import { carBoardingPose, riderAction, riderSeat } from "../vehicles/runtime";
import { createBodyPose } from "./body-pose";
import { createJumpFeel } from "./jump-feel";
import { isRideAnimation } from "./ride-clips";
import { isFlightAnimation } from "./flight-clips";
import { createSelfiePose } from "@/game/photo/selfie-pose";
import { isSwimAnimation } from "./swim-clips";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as T from "three";
import { mealClip } from "./meal";
import { mascotClip } from "./mascot-details";
import { updateDrinkCup } from "./drink-cup";
import { withSeatedDrink } from "./social-clips";
import { explorerClips } from "./explorer-clips";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { createExplorerRig, EXPLORER_SCALE, EXPLORER_URL } from "./explorer-rig";
import type { AvatarV2Props } from "./BaseAvatarV2";
import { KalderaBlade } from "../arena/KalderaBlade";
import { avatarGroundOffset } from "./grounding";
import { clubNow, danceFor } from "../club/store";
import { createActionBlend } from "./action-blend";
import { createTurnLean } from "./turn-lean";
import { isJumpAnimation, jumpBlendSeconds, jumpWithCarryPose } from "./jump-clips";
import { SoftShadow } from "./SoftShadow";

const capablePhone =
  typeof navigator !== "undefined" &&
  (navigator.hardwareConcurrency ?? 8) >= 4 &&
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) > 4;

export function ExplorerAvatar({
  kalderaId,
  remoteGroup,
  mountainOutfit,
  holdingFish,
  holdingParcel,
  selfieCamera = false,
  sportPose,
  bodyAction,
  avatar,
  speed = 0,
  animation,
  groundToWorld,
  previewTrail = false,
  wardrobePreview = false,
  silhouette,
  dancePlayerId,
  dance: choreography,
}: AvatarV2Props) {
  const asset = useGLTF(EXPLORER_URL);
  const mascot = avatar?.mascot;
  const clips = useMemo(() => {
    const base = withSeatedDrink(explorerClips(asset.animations, []));
    return mascot ? base.map((clip) => mascotClip(clip, mascot)) : base;
  }, [asset, mascot]);
  const rig = useMemo(() => createExplorerRig(asset.scene, clips), [asset, clips]);
  const fitted = hasFittedMotion(avatar?.hair ?? "short");
  const preview = useMemo(() => {
    const idle = wardrobePreview && rig.actions.get("Idle");
    if (!idle) return;
    return {
      clip: wardrobeIdle(idle.getClip(), rig.scene),
      reduced: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)"),
    };
  }, [wardrobePreview, rig]);
  const hidden = useRef(false);
  const lastHair = useRef<ReturnType<typeof hairTier> | undefined>(undefined);
  const selfiePose = useMemo(() => createSelfiePose(rig.scene), [rig]);
  const ridePose = useMemo(() => createRidePose(rig.scene, EXPLORER_SCALE), [rig]);
  const bodyPose = useMemo(() => createBodyPose(rig.scene), [rig]);
  const jumpFeel = useMemo(createJumpFeel, [rig]);
  const root = useRef<T.Group>(null),
    placement = useRef<T.Group>(null),
    contact = useRef<T.Mesh>(null),
    takeoff = useRef(-Infinity);
  const world = useMemo(() => new T.Vector3(), []);
  const active = useRef<T.AnimationAction | null>(null),
    velocity = useRef(0),
    walking = useRef(false),
    running = useRef(false);
  // The GLB ships every wardrobe item visible: dress the rig before its first frame is drawn.
  useLayoutEffect(() => {
    rig.apply(avatar?.explorer ?? DEFAULT_EXPLORER, silhouette, {
      hair: avatar?.hair ?? "short",
      expression: avatar?.expression ?? "smile",
      ...(avatar?.browColor && { browColor: avatar.browColor }),
      ...(mascot && { mascot }),
      ...(avatar?.uniform && { uniform: avatar.uniform }),
    });
  }, [
    rig,
    avatar?.explorer,
    avatar?.hair,
    avatar?.browColor,
    avatar?.expression,
    avatar?.uniform,
    silhouette,
    mascot,
  ]);
  useLayoutEffect(
    () => attachMountainOutfit(rig.scene, mountainOutfit, true),
    [rig, mountainOutfit],
  );
  const riderGear = useRiderGear(dancePlayerId);
  useLayoutEffect(
    () => attachRiderGear(rig.scene, riderGear, true),
    [
      rig,
      riderGear,
      mountainOutfit,
      avatar?.explorer,
      avatar?.hair,
      avatar?.expression,
      silhouette,
    ],
  );
  const blend = useMemo(() => createActionBlend(), []);
  const lean = useMemo(() => createTurnLean(), []);
  useEffect(() => {
    active.current = null;
    blend.clear();
    // Effect replay reuses the rig after cleanup uncached its mixer bindings.
    // Request fresh actions instead of playing references from the disposed cache.
    for (const clip of clips) rig.actions.set(clip.name, rig.mixer.clipAction(clip));
    return () => {
      active.current = null;
      rig.dispose();
      rig.actions.clear();
      rig.mixer.uncacheRoot(rig.scene);
    };
  }, [rig, clips, blend]);
  useFrame(({ camera, gl }, delta) => {
    if (remoteGroup && !remoteGroup.current?.visible) {
      hidden.current = true;
      return;
    }
    selfiePose.restore();
    bodyPose?.restore();
    ridePose.restore();
    const dt = Math.min(delta, 0.1);
    velocity.current = T.MathUtils.damp(
      velocity.current,
      typeof speed === "number" ? speed : speed.current,
      20,
      dt,
    );
    walking.current = velocity.current > (walking.current ? 0.1 : 0.35);
    running.current = velocity.current > (running.current ? 5.0 : 5.8);
    const requested = typeof animation === "object" ? animation.current : animation;
    const dance =
      !requested && !walking.current
        ? (choreography ?? (dancePlayerId ? danceFor(dancePlayerId) : null))
        : null;
    const locomotion = running.current ? "Run" : walking.current ? "Walk" : "Idle";
    const name = dance
      ? `Dance_${dance.id}`
      : requested === "CarryBox"
        ? `Carry${locomotion}`
        : requested && !["Idle", "Walk", "Run"].includes(requested)
          ? requested
          : locomotion;
    root.current?.getWorldPosition(world);
    const freeze = preview && name === "Idle" && preview.reduced?.matches;
    const next =
      preview && name === "Idle" && !freeze
        ? rig.mixer.clipAction(preview.clip)
        : requested === "LieDown" && onLounger(world.x, world.y, world.z)
          ? rig.mixer.clipAction(loungeClip(true))
          : (jumpWithCarryPose(rig, name, holdingFish, holdingParcel) ??
            rig.actions.get(mealClip(name)) ??
            rig.actions.get(locomotion)!);
    if (active.current !== next) {
      const previousName = active.current?.getClip().name;
      let strideTime =
        ["Walk", "Run", "Idle"].includes(name) && isJumpAnimation(previousName) ? next.time : 0;
      // Keep the stroke or stride in phase when changing pace or picking up a box.
      if (
        active.current &&
        previousName &&
        ((isSwimAnimation(previousName) && isSwimAnimation(name)) ||
          (/^(Carry)?(Walk|Run)$/.test(previousName) && /^(Carry)?(Walk|Run)$/.test(name)))
      )
        strideTime =
          (active.current.time / active.current.getClip().duration) * next.getClip().duration;
      const once =
        isJumpAnimation(name) ||
        ["Hit", "GetUp", "Wave", "Drink", "SitDrink", "Eat", "SitEat", "Angry", "Laugh"].includes(
          mealClip(name),
        );
      next.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = true;
      blend.to(next, jumpBlendSeconds(name, previousName), strideTime, once);
      active.current = next;
    }
    const cadence = name.endsWith("Walk")
      ? T.MathUtils.clamp(velocity.current / 4.2, 0.7, 1.55)
      : name.endsWith("Run")
        ? T.MathUtils.clamp(velocity.current / 7.4, 0.8, 1.2)
        : 1;
    next.timeScale = T.MathUtils.damp(next.timeScale, cadence, 10, dt);
    if (dance)
      next.time = Math.max(0, (clubNow() - dance.startedAt) / 1000) % next.getClip().duration;
    // Reduced motion uses the exact idle phase of the thumbnail renderer.
    if (freeze) next.time = 0.2 - dt;
    blend.update(dt);
    rig.mixer.update(dt);
    lean(
      rig.scene,
      root.current,
      velocity.current,
      dt,
      !!groundToWorld && /^(Carry)?(Walk|Run)$/.test(name),
    );
    rig.updateProportions(name);
    updateDrinkCup(rig.cup, rig.scene, name, next.time, true);
    const boarding = carBoardingPose(dancePlayerId);
    const crouch = jumpFeel(requested, velocity.current, dt, rig.scene);
    const action = riderAction(dancePlayerId) ?? bodyAction?.() ?? crouch;
    if (action) bodyPose?.apply(action);
    else if (boarding) ridePose.apply(boarding.seat, boarding);
    else if (
      requested === "RideDrive" ||
      requested === "RideBike" ||
      requested === "RidePassenger"
    ) {
      const seat = riderSeat(dancePlayerId);
      if (seat) ridePose.apply(seat, undefined, requested !== "RidePassenger");
    }
    if (selfieCamera) selfiePose.apply();
    sportPose?.(rig.scene);
    const distanceSq = world.distanceToSquared(camera.position);
    const lensHeight = gl?.domElement?.height;
    // The adult and child share a projected skull height of about 0.46 m.
    const pixels = lensHeight
      ? (0.23 * lensHeight * camera.projectionMatrix.elements[5]!) /
        ((camera as T.PerspectiveCamera).isPerspectiveCamera
          ? Math.sqrt(Math.max(0.01, distanceSq))
          : 1)
      : undefined;
    const tier = hairTier(
      useGameSettings.getState().graphics,
      useRenderBudget.getState(),
      LOW_QUALITY,
      capablePhone,
      distanceSq,
      pixels,
      lastHair.current,
    );
    // Keep the shop and dressing mirror on the close-up cut. In-world players
    // switch to the game mesh outside conversation distance.
    const hairDetail = previewTrail || wardrobePreview ? "HIGH" : tier;
    lastHair.current = hairDetail;
    const resetHair = freeze || (fitted && (hidden.current || delta > 0.12));
    hidden.current = false;
    rig.updateHair?.(resetHair ? 0 : dt, velocity.current, hairDetail);
    const stepping = distanceSq <= 14 ** 2 && /^(Carry)?(Walk|Run)$/.test(name);
    if (placement.current) {
      const grounded =
        groundToWorld &&
        world.y > -5 &&
        requested !== "Sit" &&
        requested !== "SitDrink" &&
        !requested?.startsWith("SitEat") &&
        !isRideAnimation(requested) &&
        requested !== "Piggyback" &&
        !isJumpAnimation(requested) &&
        !isSwimAnimation(requested) &&
        !isFlightAnimation(requested);
      placement.current.position.y = grounded ? avatarGroundOffset(world) : 0;
      if (contact.current) {
        // In a jump the shadow waits on the ground the feet left, smaller the higher they are.
        const standing = !!grounded && /^(Carry)?(Idle|Walk|Run)$|^Wave$/.test(name);
        if (standing) takeoff.current = world.y + placement.current.position.y;
        const height = standing ? 0 : world.y - takeoff.current;
        contact.current.visible =
          standing || (isJumpAnimation(name) && height > -0.1 && height < 2);
        if (contact.current.visible) {
          contact.current.position.y = 0.028 - height;
          contact.current.scale.setScalar(1 - 0.3 * Math.max(0, height));
        }
      }
    }
    rig.updateEffects(dt, tier, stepping, previewTrail);
  });
  return (
    <group ref={root}>
      <group ref={placement}>
        <group scale={EXPLORER_SCALE}>
          <primitive object={rig.scene} dispose={null} />
          {kalderaId && (
            <KalderaBlade
              id={kalderaId}
              scene={rig.scene}
              back={(avatar?.explorer ?? DEFAULT_EXPLORER).back}
            />
          )}
        </group>
        {groundToWorld && <SoftShadow ref={contact} />}
      </group>
    </group>
  );
}
