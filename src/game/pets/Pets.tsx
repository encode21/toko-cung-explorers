import { isCat } from "./catCoats";
import { besideOwner, escort, type EscortGround } from "./escort";
import { escortGround } from "./escort-ground";
import { riding, localOnFoot } from "./on-foot";
import { mountLook, mountType, usePetRide, wingedMount, usesJumpPose, petFlight } from "./ride";
import { remoteJetSki } from "../seribu/jet-ski-ride";
import { clearIdlePets } from "./pet-cache";
import { useMemo, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Group, type Object3D } from "three";
import { useRapier } from "@react-three/rapier";
import { useGameSettings } from "@/state/game-settings";
import { createCelestialWorld } from "./celestial-world";
import { createCelestialScene, celestialMounts } from "./celestial-scene";
import { useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { useGang } from "@/game/gang/store";
import { useHome } from "@/game/home/store";
import { setLocalPet } from "@/net/local-pose";
import { remoteStates } from "@/net/useWorldChannel";
import { useGame } from "@/state/game-store";
import { animatePet, trickFrame, type TrickFrame } from "./tricks";
import { worldPetRig } from "./hybrid";
import type { CatPose } from "./cat-rig";
import { PetAnimationClock, petInRange, petInView, petLodDistance, petShadows } from "./pet-lod";
import {
  adultSizes,
  createFollower,
  decodePet,
  followStop,
  isPetLook,
  petLook,
  strayPosition,
  strayTarget,
  type Follower,
  type PetLook,
} from "./model";
import { inOwnGang, petScene, usePets, walkPet } from "./store";

type Point = [number, number, number];
type Cat = {
  rig?: ReturnType<typeof worldPetRig>;
  appearance: ReturnType<typeof decodePet>;
  animation: PetAnimationClock;
  pose: CatPose;
  seen: boolean;
  inRange: boolean;
  radius: number;
  body: Follower;
  look: PetLook;
};

const world = new Vector3();
const mountPoint = new Vector3();
const ignorePick = () => {};

function disposeRig(cat: Cat) {
  cat.rig?.root.removeFromParent();
  cat.rig?.dispose();
}

/** Keep the inexpensive follower alive even when its model is off screen. */
function follower(
  cats: Map<string, Cat>,
  id: string,
  look: PetLook,
  feet: Point,
  yaw: number,
  ground: EscortGround,
  ahead = 0,
  spot?: Point,
) {
  let cat = cats.get(id);
  if (!cat || cat.look !== look) {
    if (cat) disposeRig(cat);
    const appearance = decodePet(look);
    const { kind, stage } = appearance;
    const stop = followStop(kind, stage);
    const body =
      cat &&
      ((cat.appearance.kind === kind && cat.appearance.stage === stage) ||
        (isCat(cat.appearance.kind) && isCat(kind)))
        ? cat.body
        : isCat(kind) || stage === 4
          ? createFollower(spot ?? feet, yaw, ahead, stop)
          : besideOwner(feet, yaw, stop, ground, ahead);
    if (!cat && spot) body.position = spot;
    // Conservative culling bounds include the longest tails, wings and raised heads.
    const radius =
      stage === 4 ? 1 : mountType(kind) ? [1, 2.4, 3.8, 5.8][stage]! : [0.7, 1, 1.35, 1.8][stage]!;
    cat = {
      look,
      appearance,
      body,
      radius: kind === "naga_merah" && stage === 3 ? radius * adultSizes.naga_merah.scale : radius,
      seen: true,
      inRange: false,
      animation: new PetAnimationClock(cats.size + 1),
      pose: { speed: 0, sit: 0, roll: 0, happy: Infinity },
    };
    cats.set(id, cat);
  }
  cat.seen = true;
  return cat;
}

/** Named lookups walk the whole scene, so keep each result while it stays mounted. */
function find(found: Map<string, Object3D>, scene: Object3D, id: string) {
  const known = found.get(id);
  if (known?.parent) return known;
  const object = scene.getObjectByName(id === "Player" ? id : `remote-${id}`);
  if (object) found.set(id, object);
  else found.delete(id);
  return object;
}

/** Followers, strays and nearby pets share the same models as the catalog. */
export function Pets() {
  const root = useRef<Group>(null);
  const physics = useRapier();
  const ground = useMemo(() => escortGround(physics), [physics]);
  const layer = useThree((s) => s.scene);
  const effects = useMemo(
    () => createCelestialScene(layer, createCelestialWorld(physics)),
    [layer, physics],
  );
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { celestialVfx: effects.debug });
    return () => {
      if (import.meta.env.DEV) Reflect.deleteProperty(window, "celestialVfx");
      effects.dispose();
    };
  }, [effects]);
  const feet = useMemo<Point>(() => [0, 0, 0], []);
  const cats = useRef(new Map<string, Cat>());
  const found = useRef(new Map<string, Object3D>());
  useEffect(() => {
    const all = cats.current;
    return () => {
      for (const cat of all.values()) disposeRig(cat);
      all.clear();
      clearIdlePets();
      petScene.position = null;
      petScene.mountPoint = null;
      setLocalPet();
    };
  }, []);

  useFrame(({ clock, scene, camera }, rawDelta) => {
    if (!root.current) return;
    const delta = Math.min(rawDelta, 0.05);
    // Avoid probing weather, camera and physics on frames without a dragon.
    let started = false;
    const startEffects = () => {
      if (!started) effects.begin(camera, rawDelta, useGameSettings.getState().showOtherPetVfx);
      started = true;
    };
    const tier = useRenderBudget.getState().tier;
    const draw = (
      cat: Cat,
      owner: Object3D,
      local: boolean,
      frame?: TrickFrame,
      happy = Infinity,
    ) => {
      const { body, pose, appearance } = cat;
      pose.sit += ((body.idle > 1.2 && !frame ? 1 : 0) - pose.sit) * Math.min(1, delta * 6);
      world.set(...body.position);
      const distance = camera.position.distanceTo(world);
      cat.inRange = local || petInRange(distance, cat.inRange);
      const visible =
        local || (cat.inRange && petInView(camera, clock.elapsedTime, world, cat.radius));
      const visualDt = cat.animation.step(delta, distance, visible, local, false);
      const { kind, stage, accessory, coat } = appearance;
      if (!cat.rig) {
        if (!visible) return;
        cat.rig = worldPetRig(kind, stage, accessory, false, coat);
        cat.rig.root.userData["localPet"] = local;
        cat.rig.root.traverse((part) => {
          part.raycast = ignorePick;
        });
        cat.rig.root.name = `Pet:${local ? "own" : owner.userData["playerId"]}`;
        root.current!.add(cat.rig.root);
      }
      const rig = cat.rig;
      rig.root.visible = visible;
      rig.root.position.copy(world);
      // Steering stays smooth between samples and is never limited by the mesh tier.
      if (!local) rig.root.rotation.y = body.yaw;
      const lodDistance = petLodDistance(distance, tier, local, false);
      if (kind === "celestial" && stage !== 4) {
        // Keep the same actor across culling so returning to view won't replay Summon.
        startEffects();
        effects.add(
          rig,
          stage,
          local,
          owner,
          body.speed,
          body.yaw,
          pose.sit,
          happy,
          body.idle,
          frame,
          false,
          false,
          visualDt,
          lodDistance,
        );
      } else if (visualDt > 0 || local) {
        pose.speed = body.speed;
        pose.happy = happy;
        pose.idleSeconds = body.idle;
        pose.distance = lodDistance;
        animatePet(rig, clock.elapsedTime, visualDt, body.yaw, pose, frame);
      }
      if (visible) petShadows(rig.root, tier, local, distance);
    };

    const { data: pet, out, trick, happyAt } = usePets.getState();
    const { pendingTeleport, playerPos } = useGame.getState();
    const player = pet && find(found.current, scene, "Player");
    let own: Cat | null = null;
    const { look: mount, target } = usePetRide.getState();
    if (!mount && pet && player && !pendingTeleport) {
      player.getWorldPosition(world);
      feet[0] = world.x;
      feet[1] = world.y - 0.83;
      feet[2] = world.z;
      const yaw =
        player.getObjectByName("CharacterVisual")?.parent?.rotation.y ??
        useGame.getState().playerYaw;
      const home = useHome.getState();
      if (pet.adopted) {
        if (home.inside ? !home.guest : out && localOnFoot()) {
          // On arrival use the view direction to clear the camera. Once moving,
          // the companion follows actual footsteps, independent of camera orbit.
          const orbit = player.userData["orbitYaw"]?.current;
          const heading =
            !pet.egg && !isCat(pet.kind) && typeof orbit === "number" ? orbit + Math.PI : yaw;
          own = follower(
            cats.current,
            "own",
            petLook(pet),
            feet,
            heading,
            ground,
            home.inside ? 2 : 4,
          );
          escort(own.body, feet, heading, delta, own.appearance.kind, own.appearance.stage, ground);
          if (!home.inside) walkPet(own.body.speed * delta);
        }
      } else if (inOwnGang() && !home.inside) {
        const spot = strayPosition(useGang.getState().data!, pet.spot);
        own = follower(cats.current, "own", 1, feet, 0, ground, 0, spot);
        const { body } = own;
        const goal = strayTarget(pet.trust, spot, feet);
        const dx = goal[0] - body.position[0],
          dz = goal[2] - body.position[2];
        const gap = Math.hypot(dx, dz);
        body.speed = gap > 0.12 ? Math.min(pet.trust ? 1.6 : 3, 0.4 + gap * 2) : 0;
        body.idle = body.speed ? 0 : body.idle + delta;
        const near = Math.hypot(feet[0] - body.position[0], feet[2] - body.position[2]) < 8;
        const face = body.speed
          ? Math.atan2(dx, dz)
          : near
            ? Math.atan2(feet[0] - body.position[0], feet[2] - body.position[2])
            : body.yaw;
        body.yaw +=
          Math.atan2(Math.sin(face - body.yaw), Math.cos(face - body.yaw)) * Math.min(1, delta * 8);
        const k = body.speed ? Math.min(1, (body.speed * delta) / gap) : 0;
        body.position = [body.position[0] + dx * k, spot[1], body.position[2] + dz * k];
      }
      if (own) {
        const now = performance.now();
        const frame = trick?.kind === pet.kind ? trickFrame(trick, now) : undefined;
        if (frame?.id === "come" || frame?.id === "look") {
          const [x, , z] = own.body.position,
            target = Math.atan2(feet[0] - x, feet[2] - z);
          const turn = target - own.body.yaw;
          own.body.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 11);
        }
        draw(own, player, true, frame, (now - happyAt) / 1000);
      }
    }
    petScene.position = own ? own.body.position : null;
    petScene.mountPoint = own?.rig?.mountPoint?.getWorldPosition(mountPoint) ?? null;
    setLocalPet(
      mount ?? (own && pet?.adopted ? own.look : undefined),
      wingedMount(mount) ? target !== null : usesJumpPose(mount) ? petFlight.jumping : undefined,
    );

    // Leave a margin outside the visual cut for trailing companions and camera orbit.
    for (const [id, s] of remoteStates) {
      if (
        (s.anim === "RideBike" && mountLook(s.pet)) ||
        !isPetLook(s.pet) ||
        ((s.x - playerPos[0]) ** 2 + (s.z - playerPos[2]) ** 2 > 48 ** 2 &&
          (s.x - camera.position.x) ** 2 + (s.z - camera.position.z) ** 2 > 48 ** 2)
      )
        continue;
      // RemotePlayers already decided who shares this room, floor and gang with us.
      const owner = find(found.current, scene, id);
      if (!owner?.visible || riding(id) || remoteJetSki(s) !== null) continue;
      owner.position.toArray(feet);
      const cat = follower(cats.current, id, s.pet, feet, owner.rotation.y, ground);
      escort(
        cat.body,
        feet,
        owner.rotation.y,
        delta,
        cat.appearance.kind,
        cat.appearance.stage,
        ground,
      );
      draw(cat, owner, false);
    }
    const mounts = celestialMounts.get(scene);
    if (mounts || effects.pending) startEffects();
    if (mounts)
      for (const entry of mounts)
        effects.add(
          entry.rig,
          3,
          entry.local,
          entry.owner,
          entry.speed,
          0,
          0,
          Infinity,
          0,
          undefined,
          true,
          entry.flying,
        );
    if (started) effects.finish(!out && !mount && !useHome.getState().inside);
    for (const [id, cat] of cats.current)
      if (!cat.seen) {
        disposeRig(cat);
        cats.current.delete(id);
        found.current.delete(id);
      } else cat.seen = false;
    for (const id of found.current.keys())
      if (id !== "Player" && !remoteStates.has(id)) found.current.delete(id);
  });
  return <group ref={root} name="Pets" />;
}
