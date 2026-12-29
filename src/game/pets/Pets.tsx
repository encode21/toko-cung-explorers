import { riding, localOnFoot } from "./on-foot";
import { mountLook, usePetRide, wingedMount, usesJumpPose, petFlight } from "./ride";
import { remoteJetSki } from "../seribu/jet-ski-ride";
import { useMemo, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Group, type Object3D } from "three";
import { useRapier } from "@react-three/rapier";
import { useGameSettings } from "@/state/game-settings";
import { createCelestialWorld } from "./celestial-world";
import { createCelestialScene, celestialMounts } from "./celestial-scene";
import { LOW_QUALITY } from "@/game/engine/quality";
import { useGang } from "@/game/gang/store";
import { useHome } from "@/game/home/store";
import { setLocalPet } from "@/net/local-pose";
import { remoteStates } from "@/net/useWorldChannel";
import { useGame } from "@/state/game-store";
import { animatePet, trickFrame, type TrickFrame } from "./tricks";
import { worldPetRig } from "./companion";
import {
  createFollower,
  decodePet,
  follow,
  followStop,
  isPetLook,
  petLook,
  stageFor,
  strayPosition,
  strayTarget,
  type Follower,
  type PetLook,
} from "./model";
import { inOwnGang, petScene, usePets } from "./store";

type Point = [number, number, number];
type Cat = {
  rig: ReturnType<typeof worldPetRig> & { mountPoint?: Object3D };
  body: Follower;
  look: PetLook;
  sit: number;
  stop: number;
  celestial?: number | undefined;
};

const world = new Vector3();
const mountPoint = new Vector3();

/** Named lookups walk the whole scene, so keep each result while it stays mounted. */
function find(found: Map<string, Object3D>, scene: Object3D, name: string) {
  const known = found.get(name);
  if (known?.parent && known.name === name) return known;
  const object = scene.getObjectByName(name);
  if (object) found.set(name, object);
  else found.delete(name);
  return object;
}

/** Followers, strays and nearby pets share the same models as the catalog. */
export function Pets() {
  const root = useRef<Group>(null);
  const physics = useRapier();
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
  const cats = useRef(new Map<string, Cat>());
  const found = useRef(new Map<string, Object3D>());
  useEffect(() => {
    const all = cats.current;
    return () => {
      for (const cat of all.values()) {
        cat.rig.root.removeFromParent();
        cat.rig.dispose();
      }
      all.clear();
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
    const seen = new Set<string>();
    const show = (id: string, look: PetLook, start: (stop: number) => Follower) => {
      let cat = cats.current.get(id);
      if (!cat || cat.look !== look) {
        cat?.rig.root.removeFromParent();
        cat?.rig.dispose();
        const { kind, stage, accessory, coat } = decodePet(look);
        const rig = worldPetRig(kind, stage, accessory, false, coat);
        rig.root.traverse((part) => {
          part.raycast = () => {};
        });
        const stop = followStop(kind, stage);
        cat = {
          rig,
          body: cat?.body ?? start(stop),
          look,
          sit: 0,
          stop,
          celestial: kind === "celestial" && stage !== 4 ? stage : undefined,
        };
        cat.rig.root.name = `Pet:${id}`;
        root.current!.add(cat.rig.root);
        cats.current.set(id, cat);
      }

      seen.add(id);
      return cat;
    };
    const draw = (
      cat: Cat,
      owner: Object3D,
      local: boolean,
      frame?: TrickFrame,
      happy = Infinity,
    ) => {
      const { body, rig } = cat;
      cat.sit += ((body.idle > 1.2 && !frame ? 1 : 0) - cat.sit) * Math.min(1, delta * 6);
      rig.root.position.set(...body.position);
      if (cat.celestial !== undefined) {
        startEffects();
        effects.add(
          rig,
          cat.celestial,
          local,
          owner,
          body.speed,
          body.yaw,
          cat.sit,
          happy,
          body.idle,
          frame,
        );
        return;
      }
      animatePet(
        rig,
        clock.elapsedTime,
        delta,
        body.yaw,
        {
          speed: body.speed,
          sit: cat.sit,
          roll: 0,
          happy,
          idleSeconds: body.idle,
          distance: camera.position.distanceTo(rig.root.position),
        },
        frame,
      );
    };

    const { data: pet, out, trick, happyAt } = usePets.getState();
    const { pendingTeleport, playerPos } = useGame.getState();
    const player = pet && find(found.current, scene, "Player");
    let own: Cat | null = null;
    const { look: mount, target } = usePetRide.getState();
    if (!mount && pet && player && !pendingTeleport) {
      player.getWorldPosition(world);
      const feet: Point = [world.x, world.y - 0.83, world.z];
      const yaw =
        player.getObjectByName("CharacterVisual")?.parent?.rotation.y ??
        useGame.getState().playerYaw;
      const home = useHome.getState();
      if (pet.adopted) {
        if (home.inside ? !home.guest : out && localOnFoot()) {
          // Greet from the side so a large pet doesn't hide the player.
          // Angle the phoenix away from the camera to keep its long tail in frame.
          // A teleport places the pet beside the owner, a quarter turn from
          // the normal greeting. Use the destination yaw even during recentering.
          let greeting = yaw;
          let resetYaw = yaw;
          if (
            (pet.kind === "kirana" || pet.kind === "feniks" || pet.kind === "celestial") &&
            !pet.egg &&
            stageFor(pet.bond) === 3
          ) {
            resetYaw = player.userData["orbitYaw"]?.current ?? yaw;
            greeting = resetYaw + (pet.kind === "feniks" ? 0.7 * Math.PI : Math.PI / 2);
          }
          own = show("own", petLook(pet), (stop) =>
            createFollower(feet, greeting, home.inside ? 2 : 4, stop),
          );
          follow(own.body, feet, resetYaw, delta, own.stop);
        }
      } else if (inOwnGang() && !home.inside) {
        const spot = strayPosition(useGang.getState().data!, pet.spot);
        own = show("own", 1, () => ({ ...createFollower(spot, 0), position: spot }));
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
    petScene.mountPoint = own?.rig.mountPoint?.getWorldPosition(mountPoint) ?? null;
    setLocalPet(
      mount ?? (own && pet?.adopted ? own.look : undefined),
      wingedMount(mount) ? target !== null : usesJumpPose(mount) ? petFlight.jumping : undefined,
    );

    const range = LOW_QUALITY ? 12 : 40;
    for (const [id, s] of remoteStates) {
      if (
        (s.anim === "RideBike" && mountLook(s.pet)) ||
        !isPetLook(s.pet) ||
        Math.hypot(s.x - playerPos[0], s.z - playerPos[2]) > range
      )
        continue;
      // RemotePlayers already decided who shares this room, floor and gang with us.
      const owner = find(found.current, scene, `remote-${id}`);
      if (!owner?.visible || riding(id) || remoteJetSki(s) !== null) continue;
      const feet: Point = [owner.position.x, owner.position.y, owner.position.z];
      const cat = show(id, s.pet, (stop) => createFollower(feet, owner.rotation.y, 0, stop));
      follow(cat.body, feet, owner.rotation.y, delta, cat.stop);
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
      if (!seen.has(id)) {
        cat.rig.root.removeFromParent();
        cat.rig.dispose();
        cats.current.delete(id);
        found.current.delete(`remote-${id}`);
      }
  });
  return <group ref={root} name="Pets" />;
}
