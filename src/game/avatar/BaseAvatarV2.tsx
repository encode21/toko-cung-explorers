/** @jsxImportSource @/game/jsx */
import type { LocalAvatar } from "@/state/local-avatar";
import { sharedAssetUrl } from "./aether-hair";
import { loungeClip } from "./lounge-clip";
import { onLounger } from "../seribu/sunbeds";
import { createRidePose } from "./ride-pose";
import { carBoardingPose, riderAction, riderSeat } from "../vehicles/runtime";
import { createBodyPose, type RiderAction, type SeatSurface } from "./body-pose";
import { createJumpFeel } from "./jump-feel";
import { createRideClips, isRideAnimation } from "./ride-clips";
import { createFlightClips, isFlightAnimation } from "./flight-clips";
import { createSelfiePose } from "@/game/photo/selfie-pose";
import { createPiggybackClip } from "./piggyback-clip";
import { createSwimClips, isSwimAnimation } from "./swim-clips";
import { createRunClip } from "./run-clips";
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useFrame } from "@react-three/fiber";
import { LoadingAsset } from "@/game/engine/arrival-assets";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import * as T from "three";
import {
  DEFAULT_AVATAR,
  DEFAULT_BROW_COLOR,
  OUTFIT_UNIFORM,
  simplifiedHair,
  type AvatarConfig,
} from "@/identity/avatar";
import { avatarMaterial } from "./avatar-material";
import { createAvatarSource, type AvatarAnimation } from "./avatar-source";
import { resolveAppearance, cosmeticMeshes } from "@/identity/cosmetics";
import { mealClip } from "./meal";
import { createDrinkCup, updateDrinkCup } from "./drink-cup";
import { createSocialClips, withSeatedDrink } from "./social-clips";
import { createEmoteClips } from "./emote-clips";
import { isChatEmoteAnimation } from "../social/chat-emotes";
import { createDanceClips } from "@/game/club/dance-clips";
import type { DanceState } from "@/game/club/model";
import { danceFor, clubNow } from "@/game/club/store";
import { avatarGroundOffset } from "./grounding";
import { LOW_QUALITY } from "@/game/engine/quality";
import {
  createJumpClips,
  isJumpAnimation,
  jumpBlendSeconds,
  jumpWithCarryPose,
} from "./jump-clips";

import { ExplorerAvatar } from "./ExplorerAvatar";
import { attachMountainOutfit } from "@/game/mountain/outfit-meshes";
import { attachRiderGear, useRiderGear, type RiderStyle } from "@/game/garasi/rider-gear";
import type { MountainOutfitId } from "@/game/mountain/outfits";
import { WaterSplash } from "./WaterSplash";
import { createActionBlend } from "./action-blend";
import { createTurnLean } from "./turn-lean";
import { JumpPuffs } from "./JumpPuffs";
import { KalderaBlade } from "../arena/KalderaBlade";

export const BASE_AVATAR_URL = "/assets/characters/base-avatar-v2.glb";

/** Match `Player` locomotion so Walk/Run clips sit near timeScale 1 at normal speeds. */
const WALK_REF_SPEED = 4.2;
const RUN_REF_SPEED = 7.4;
/** Enter/exit bands avoid Idle↔Walk↔Run thrash when measured gait jitters. */
const WALK_ENTER = 0.35;
const WALK_EXIT = 0.1;
const RUN_ENTER = 5.1;
const RUN_EXIT = 4.4;
const LOCO_BLEND_LOCK = 0.18;

export interface AvatarV2Props {
  playerAvatar?: boolean;
  localTrial?: LocalAvatar | null | undefined;
  /** The FPS stance follows the gunner's smoothed input even when spectating. */
  arena?: "dungeon" | { current: { crouch: number } };
  petLook?: import("../pets/model").PetLook | undefined;
  kalderaId?: string | undefined;
  holdingFish?: () => boolean;
  holdingParcel?: () => boolean;
  remoteGroup?: { current: T.Group | null };
  /** This device's player. `remoteGroup` then only skips work while the avatar is hidden. */
  own?: boolean;
  /** Apply the active stroke after the locomotion mixer writes the limb transforms. */
  sportPose?: (scene: T.Object3D) => void;
  /** Whole-body pose for falls of characters that are not players. */
  bodyAction?: () => RiderAction | undefined;
  /** The bench or chair under a seated player. */
  seat?: { current: SeatSurface | null };
  mountainOutfit?: MountainOutfitId | null;
  /** Only the locally controlled world avatar may hold the photo-camera prop. */
  selfieCamera?: boolean;
  avatar?: AvatarConfig | undefined;
  character?: string | null | undefined;
  /** Actual horizontal metres / second, not a boolean walking flag. */
  speed?: number | { current: number };
  animation?: AvatarAnimation | { current: AvatarAnimation | undefined } | undefined;
  modelUrl?: string;
  fallback?: boolean;
  silhouette?: boolean;
  groundToWorld?: boolean;
  walkSurface?: { current: import("../player/stairs").WalkSurface | null };
  contactShadow?: boolean;
  previewTrail?: boolean;
  wardrobePreview?: boolean;
  dancePlayerId?: string;
  /** Scripted choreography for event instructors. */
  dance?: DanceState;
}
export class AssetBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
let fallbackAsset: ReturnType<typeof createAvatarSource> | undefined;
function Fallback(props: AvatarV2Props) {
  fallbackAsset ??= createAvatarSource();
  return <Rig {...props} asset={fallbackAsset} />;
}
function Loaded(props: AvatarV2Props) {
  const asset = useGLTF(props.modelUrl ?? BASE_AVATAR_URL);
  return <Rig {...props} asset={asset} />;
}
const LocalAvatarTrial = lazy(() => import("./LocalAvatarTrial"));

/** Controller-independent feet-origin renderer. Never scales the canonical player root. */
export function BaseAvatarV2(props: AvatarV2Props) {
  const trialKey =
    props.localTrial && props.localTrial !== "valeriy"
      ? sharedAssetUrl(props.localTrial, props.avatar?.hair)
      : props.localTrial;
  const regular =
    props.playerAvatar && !props.character && !props.modelUrl ? (
      <ExplorerAvatar {...props} />
    ) : (
      <Loaded {...props} />
    );
  return (
    <>
      {props.fallback ? (
        <Fallback {...props} />
      ) : (
        <AssetBoundary key={props.modelUrl ?? BASE_AVATAR_URL} fallback={<Fallback {...props} />}>
          <Suspense fallback={<LoadingAsset />}>
            {props.playerAvatar && props.localTrial ? (
              <AssetBoundary key={trialKey} fallback={regular}>
                <Suspense fallback={<LoadingAsset />}>
                  <LocalAvatarTrial {...props} localTrial={props.localTrial} />
                </Suspense>
              </AssetBoundary>
            ) : (
              regular
            )}
          </Suspense>
        </AssetBoundary>
      )}
      {props.playerAvatar && (
        <>
          <JumpPuffs animation={props.animation} />
          <WaterSplash animation={props.animation} />
        </>
      )}
    </>
  );
}
function Rig({
  kalderaId,
  remoteGroup,
  holdingFish,
  holdingParcel,
  mountainOutfit,
  selfieCamera = false,
  sportPose,
  bodyAction,
  asset,
  avatar: config = DEFAULT_AVATAR,
  character,
  speed = 0,
  animation,
  silhouette = false,
  groundToWorld = false,
  contactShadow = true,
  dancePlayerId,
  dance: choreography,
}: AvatarV2Props & { asset: { scene: T.Group; animations: T.AnimationClip[] } }) {
  const avatar = useMemo(() => resolveAppearance(config), [config]);
  // Legacy V2 has only the original hair meshes.
  const basicHair = simplifiedHair(avatar.hair);
  const legacyHair =
    (
      {
        twintails: "buns",
        waves: "bob",
        braids: "bob",
        curtains: "sidepart",
        pixie: "sidepart",
        curls: "short",
        hime: "bob",
        topknot: "buns",
        sidetail: "ponytail",
      } as Record<string, string>
    )[basicHair] ?? basicHair;
  const equippedMeshes = useMemo(() => cosmeticMeshes(config), [config]);
  const supportsDance = !!(dancePlayerId || choreography);
  const rig = useMemo(() => {
    const scene = clone(asset.scene) as T.Group;
    const materials = new Map<string, T.MeshStandardMaterial>();
    const meshes: T.SkinnedMesh[] = [];
    let skeleton: T.Skeleton | undefined;
    scene.traverse((o) => {
      if (!(o instanceof T.SkinnedMesh)) return;
      o.material = avatarMaterial(materials, o);
      skeleton ??= o.skeleton;
      o.skeleton = skeleton;
      o.castShadow = true;
      o.receiveShadow = false;
      // Shared fixed animation bounds avoids per-frame CPU skinning for bounds.
      o.boundingSphere = new T.Sphere(new T.Vector3(0, 0.85, 0), 1.35);
      o.frustumCulled = true;
      meshes.push(o);
    });
    const mixer = new T.AnimationMixer(scene);
    const clips = [
      ...asset.animations.filter(
        (c) =>
          c.name !== "Run" &&
          c.name !== "Wave" &&
          c.name !== "Drink" &&
          !isChatEmoteAnimation(c.name) &&
          !isJumpAnimation(c.name),
      ),
      ...createSocialClips(),
      ...createEmoteClips(),
      ...createJumpClips(),
      ...createSwimClips(),
      ...createFlightClips(),
      createRunClip(),
      ...(supportsDance ? createDanceClips() : []),
    ];
    const seated = clips.find((clip) => clip.name === "Sit");
    if (seated) clips.push(createPiggybackClip(seated), ...createRideClips(seated));
    for (const name of ["Walk", "Run"]) {
      const walk = clips.find((c) => c.name === name),
        carry = asset.animations.find((c) => c.name === "CarryBox");
      if (walk && carry) {
        const combined = walk.clone();
        combined.name = `Carry${name}`;
        for (const track of combined.tracks) {
          if (!/(UpperArm|LowerArm|Hand)\.quaternion$/.test(track.name)) continue;
          const pose = carry.tracks.find((t) => t.name === track.name);
          if (pose)
            for (let i = 0; i < track.values.length; i++) track.values[i] = pose.values[i % 4]!;
        }
        clips.push(combined);
      }
    }
    const cup = createDrinkCup(false);
    scene.getObjectByName("LeftHand")?.add(cup);
    const actions = new Map<string, T.AnimationAction>();
    return {
      scene,
      materials,
      meshes,
      mixer,
      actions,
      skeleton,
      clips: withSeatedDrink(clips),
      cup,
      soles: meshes.find((m) => m.name === "BodySoles"),
    };
  }, [asset, supportsDance]);
  useEffect(() => attachMountainOutfit(rig.scene, mountainOutfit), [rig, mountainOutfit]);
  const riderGear = useRiderGear(dancePlayerId);
  const riding = useMemo(
    () => (riderGear ? (JSON.parse(riderGear) as RiderStyle) : null),
    [riderGear],
  );
  useEffect(() => attachRiderGear(rig.scene, riderGear), [rig, riderGear, mountainOutfit, config]);
  const active = useRef<T.AnimationAction | null>(null),
    age = useRef(Math.random() * 3);
  const smoothedSpeed = useRef(0);
  const locoState = useRef<"Idle" | "Walk" | "Run">("Idle");
  const blendUntil = useRef(0);
  const soleY = useRef(0);
  const world = useMemo(() => new T.Vector3(), []);
  const vertex = useMemo(() => new T.Vector3(), []);
  const root = useRef<T.Group>(null);
  const placement = useRef<T.Group>(null);
  useLayoutEffect(() => {
    const koko = character === "koko-cung";
    const colors: Record<string, string> = {
      Skin: avatar.skin,
      Top: mountainOutfit
        ? avatar.outfitColor
        : koko
          ? "#bd433d"
          : (OUTFIT_UNIFORM[avatar.outfit] ?? avatar.outfitColor),
      Bottom: avatar.pantsColor ?? "#334454",
      Shoes: avatar.shoesColor ?? "#303c49",
      brows: avatar.browColor ?? DEFAULT_BROW_COLOR,
      Hair: koko ? "#241c19" : (avatar.explorer?.colors.hair ?? avatar.hairColor),
    };
    for (const [name, mat] of rig.materials) {
      if (silhouette) mat.color.set("#131b24");
      else if (colors[name]) mat.color.set(colors[name]);
    }
    // Restore fixed palette after silhouette mode as well.
    if (!silhouette)
      asset.scene.traverse((o) => {
        if (o instanceof T.SkinnedMesh) {
          const m = o.material as T.MeshStandardMaterial;
          if (!colors[m.name]) rig.materials.get(m.name)?.color.copy(m.color);
        }
      });
  }, [avatar, character, mountainOutfit, silhouette, rig, asset]);
  const blend = useMemo(() => createActionBlend(), []);
  const lean = useMemo(() => createTurnLean(), []);
  useEffect(() => {
    active.current = null;
    blend.clear();
    for (const clip of rig.clips) rig.actions.set(clip.name, rig.mixer.clipAction(clip));
    return () => {
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.scene);
      rig.actions.clear();
      rig.materials.forEach((m) => m.dispose());
      rig.skeleton?.dispose();
    };
  }, [rig, asset, blend]);
  const selfiePose = useMemo(() => createSelfiePose(rig.scene), [rig]);
  const ridePose = useMemo(() => createRidePose(rig.scene), [rig]);
  const bodyPose = useMemo(() => createBodyPose(rig.scene), [rig]);
  const jumpFeel = useMemo(createJumpFeel, [rig]);
  useFrame(({ camera }, raw) => {
    if (remoteGroup && !remoteGroup.current?.visible) return;
    selfiePose.restore();
    bodyPose?.restore();
    ridePose.restore();
    const dt = Math.min(raw, 0.05),
      rawSpeed = typeof speed === "number" ? speed : speed.current;
    // Damp measured gait so one physics hitch doesn't restart the clip or spike timeScale.
    smoothedSpeed.current = T.MathUtils.damp(smoothedSpeed.current, Math.max(0, rawSpeed), 12, dt);
    const velocity = smoothedSpeed.current;
    const requested = typeof animation === "object" ? animation.current : animation;

    let loco = locoState.current;
    if (loco === "Idle" && velocity > WALK_ENTER) loco = "Walk";
    else if (loco === "Walk" && velocity < WALK_EXIT) loco = "Idle";
    else if (loco === "Walk" && velocity > RUN_ENTER) loco = "Run";
    else if (loco === "Run" && velocity < RUN_EXIT) loco = "Walk";
    locoState.current = loco;

    const dance =
      rawSpeed < 0.35 && !requested
        ? (choreography ?? (dancePlayerId ? danceFor(dancePlayerId) : null))
        : null;
    const target = dance
      ? `Dance_${dance.id}`
      : requested === "CarryBox" && loco !== "Idle"
        ? `Carry${loco === "Run" ? "Run" : "Walk"}`
        : (requested ?? (loco === "Idle" ? "Idle" : loco));
    root.current?.getWorldPosition(world);
    const next =
      requested === "LieDown" && onLounger(world.x, world.y, world.z)
        ? rig.mixer.clipAction(loungeClip(false))
        : (jumpWithCarryPose(rig, target, holdingFish, holdingParcel) ??
          rig.actions.get(mealClip(target)) ??
          rig.actions.get("Idle")!);
    if (!next) return;
    age.current += dt;
    const locoClip =
      target === "Idle" || target === "Walk" || target === "Run" || target.startsWith("Carry");
    // Lock short loco blends so Idle↔Walk chatter can't reset().crossFade every few frames.
    // Hit/Sit/Jump/etc. always switch immediately.
    if (next !== active.current && (!locoClip || age.current >= blendUntil.current)) {
      const previousName = active.current?.getClip().name;
      // Keep the stride phase when changing pace or landing a jump; the mixer owns every joint.
      const stride = /^(Carry)?(Walk|Run)$/;
      // This rig's Run clip leads with the opposite foot from its Walk clip.
      const swap =
        stride.test(target) &&
        stride.test(previousName ?? "") &&
        target.endsWith("Run") !== previousName!.endsWith("Run")
          ? 0.5
          : 0;
      const strideTime =
        active.current &&
        previousName &&
        ((isSwimAnimation(previousName) && isSwimAnimation(target)) ||
          (stride.test(previousName) && stride.test(target)))
          ? ((active.current.time / active.current.getClip().duration + swap) % 1) *
            next.getClip().duration
          : locoClip && isJumpAnimation(previousName)
            ? next.time
            : 0;
      const once =
        isJumpAnimation(target) ||
        ["Hit", "GetUp", "Wave", "Drink", "SitDrink", "Eat", "SitEat", "Angry", "Laugh"].includes(
          mealClip(target),
        );
      next.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
      if (once) next.clampWhenFinished = true;
      blend.to(next, jumpBlendSeconds(target, previousName), strideTime, once);
      active.current = next;
      if (locoClip) blendUntil.current = age.current + LOCO_BLEND_LOCK;
    }
    // Game characters move faster than real stride distance; scale cadence to
    // controller refs so Walk@4.2 / Run@7.4 sit near timeScale 1 (not 3–4×).
    const playing = active.current ?? next;
    let desiredScale = 1;
    const playingName = playing.getClip().name;
    if (!requested || requested === "CarryBox") {
      if (playingName.endsWith("Walk"))
        desiredScale = T.MathUtils.clamp(velocity / WALK_REF_SPEED, 0.7, 1.15);
      else if (playingName.endsWith("Run"))
        desiredScale = T.MathUtils.clamp(velocity / RUN_REF_SPEED, 0.8, 1.2);
    }
    playing.timeScale = T.MathUtils.damp(playing.timeScale || 1, desiredScale, 10, dt);
    if (dance && playing.getClip().name.startsWith("Dance_")) {
      playing.time = Math.max(0, (clubNow() - dance.startedAt) / 1000) % playing.getClip().duration;
    }
    if (placement.current)
      placement.current.position.y =
        groundToWorld &&
        world.y > -5 &&
        requested !== "Sit" &&
        requested !== "SitDrink" &&
        !requested?.startsWith("SitEat") &&
        !isRideAnimation(requested) &&
        requested !== "Piggyback" &&
        !isJumpAnimation(requested) &&
        !isSwimAnimation(requested) &&
        !isFlightAnimation(requested)
          ? avatarGroundOffset(world)
          : 0;
    const distance = camera.position.distanceTo(world),
      near = distance < 12;
    // Medium/far tiers omit facial and accessory draw calls; far animation ticks at 15 Hz.
    if (distance < 24 || Math.floor(age.current * 15) !== Math.floor((age.current - dt) * 15)) {
      const step = distance < 24 ? dt : 1 / 15;
      blend.update(step);
      rig.mixer.update(step);
    }
    lean(
      rig.scene,
      root.current,
      velocity,
      dt,
      !!groundToWorld && /^(Carry)?(Walk|Run)$/.test(target),
    );
    updateDrinkCup(rig.cup, rig.scene, target, playing.time, false);
    const boarding = carBoardingPose(dancePlayerId);
    const crouch = jumpFeel(requested, velocity, dt, rig.scene);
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
    // Plant soles for standing loco only — Sit/Jump/Fall lift the whole mesh if planted.
    // Skip on LOW_QUALITY and beyond near range: bone transforms × remotes/NPCs heat phones.
    const plantSoles =
      !LOW_QUALITY &&
      near &&
      requested !== "Sit" &&
      requested !== "SitDrink" &&
      !requested?.startsWith("SitEat") &&
      !isRideAnimation(requested) &&
      requested !== "Piggyback" &&
      requested !== "SitGround" &&
      requested !== "LieDown" &&
      !isJumpAnimation(requested) &&
      !isSwimAnimation(requested) &&
      !isFlightAnimation(requested) &&
      requested !== "Fall" &&
      requested !== "GetUp" &&
      requested !== "Hit";
    const previousSoleY = soleY.current;
    rig.scene.position.y = 0;
    if (plantSoles) {
      rig.scene.updateMatrixWorld(true);
      rig.skeleton?.update();
      const soles = rig.soles;
      if (soles) {
        const p = soles.geometry.getAttribute("position");
        let lowest = Infinity;
        for (let i = 0; i < p.count; i++) {
          vertex.fromBufferAttribute(p, i);
          soles.applyBoneTransform(i, vertex);
          lowest = Math.min(lowest, vertex.y);
        }
        soleY.current = T.MathUtils.damp(previousSoleY, -lowest, 18, dt);
        rig.scene.position.y = soleY.current;
      }
    } else {
      soleY.current = T.MathUtils.damp(previousSoleY, 0, 20, dt);
      rig.scene.position.y = soleY.current;
    }
    const blink = age.current % 4.3 < 0.12;
    for (const m of rig.meshes) {
      let visible = true;
      if (m.name.startsWith("Hair_"))
        visible = m.name === `Hair_${character === "koko-cung" ? "buns" : legacyHair}`;
      else if (m.name.startsWith("Outfit_")) visible = m.name === `Outfit_${avatar.outfit}`;
      else if (m.name.startsWith("Accessory_"))
        visible =
          near && (equippedMeshes.has(m.name) || m.name === `Accessory_${avatar.accessory}`);
      else if (m.name.startsWith("Cosmetic_"))
        visible = (near || m.name === "Cosmetic_Cheongsam") && equippedMeshes.has(m.name);
      else if (m.name === "Badge") visible = near && avatar.outfit !== "casual";
      else if (m.name.startsWith("Eye"))
        visible =
          near &&
          !blink &&
          avatar.expression !== "calm" &&
          !(avatar.expression === "wink" && m.name === "EyeRight");
      else if (m.name.startsWith("Blink"))
        visible =
          near &&
          (blink ||
            avatar.expression === "calm" ||
            (avatar.expression === "wink" && m.name === "BlinkRight"));
      else if (["Smile", "TalkMouth", "Teeth", "Brows"].includes(m.name))
        visible =
          near &&
          (m.name === "Brows" ||
            (m.name === "Smile"
              ? target !== "Talk" && target !== "Laugh"
              : target === "Talk" || target === "Laugh" || avatar.expression === "grin"));
      if (
        riding?.helmet?.shape === "full" &&
        (m.name.startsWith("Hair_") ||
          m.name === "Accessory_glasses" ||
          m.name === "Accessory_headset")
      )
        visible = false;
      if (
        riding?.jacket &&
        (m.name === "BodyTop" ||
          m.name.startsWith("Outfit_") ||
          m.name === "Badge" ||
          m.name === "Accessory_scarf")
      )
        visible = false;
      m.visible = visible;
      m.castShadow = distance < 18;
    }
  });
  return (
    <group ref={root} name="AvatarV2Visual" userData={{ ignoreCameraCollision: true }}>
      <group ref={placement}>
        {/* Preserve shared rig assets; the sibling contact shadow owns its resources. */}
        <primitive object={rig.scene} dispose={null} />
        {kalderaId && <KalderaBlade id={kalderaId} scene={rig.scene} />}
        {contactShadow && (
          <mesh rotation-x={-Math.PI / 2} position-y={0.004} scale={[1, 0.65, 1]}>
            <circleGeometry args={[0.29, 24]} />
            <meshBasicMaterial color="#252c35" transparent opacity={0.12} depthWrite={false} />
          </mesh>
        )}
      </group>
    </group>
  );
}
