import { useJetSki, remoteJetSki } from "../seribu/jet-ski-ride";
import { useEffect, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group, type Object3D } from "three";
import { isSwimAnimation } from "@/game/avatar/swim-clips";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { LOW_QUALITY } from "@/game/engine/quality";
import { useGang } from "@/game/gang/store";
import { useHome } from "@/game/home/store";
import { miniParticipant } from "@/game/minigames/store";
import { useTruckRoom } from "@/game/missions/truck-state";
import { useMobility } from "@/game/mobility/store";
import { useMountain } from "@/game/mountain/store";
import { vehicleFor } from "@/game/vehicles/model";
import { useBusRide } from "@/game/world/bus-ride";
import { localLrtRider } from "@/game/world/lrt-ride";
import { getLocalNetAnim, localBoat, setLocalPet } from "@/net/local-pose";
import { playerId, remoteStates } from "@/net/useWorldChannel";
import { useGame } from "@/state/game-store";
import { CAT_URL, catRig } from "./cat-rig";
import {
  createFollower,
  follow,
  isPetLook,
  petLook,
  strayPosition,
  strayTarget,
  type Follower,
  type PetLook,
} from "./model";
import { inOwnGang, petScene, usePets } from "./store";

type Point = [number, number, number];
type Cat = { rig: ReturnType<typeof catRig>; body: Follower; look: PetLook; sit: number };
const ROLL_SECONDS = 1.1;
const world = new Vector3();

const riding = (id: string) => {
  const { vehicles, carries } = useMobility.getState();
  return (
    !!vehicleFor(vehicles ?? [], id) ||
    useTruckRoom.getState().mission?.truck?.driver === id ||
    carries.some((c) => c.status === "active" && (c.passenger === id || c.carrier === id))
  );
};
/** Named lookups walk the whole scene, so keep each result while it stays mounted. */
function find(found: Map<string, Object3D>, scene: Object3D, name: string) {
  const known = found.get(name);
  if (known?.parent && known.name === name) return known;
  const object = scene.getObjectByName(name);
  if (object) found.set(name, object);
  else found.delete(name);
  return object;
}
const localOnFoot = () =>
  !riding(playerId) &&
  !localBoat &&
  !useJetSki.getState().ride &&
  !localLrtRider() &&
  !useBusRide.getState().riding &&
  !useMountain.getState().flight &&
  !miniParticipant() &&
  !isSwimAnimation(getLocalNetAnim());

/** Oyen beside the player and the cats of players nearby, in world coordinates. */
export function Pets() {
  return (
    <OptionalAsset>
      <Cats />
    </OptionalAsset>
  );
}

function Cats() {
  const { scene: source } = useGLTF(CAT_URL);
  const root = useRef<Group>(null);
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
      setLocalPet();
    };
  }, []);

  useFrame(({ clock, scene }, rawDelta) => {
    if (!root.current) return;
    const delta = Math.min(rawDelta, 0.05);
    const seen = new Set<string>();
    const show = (id: string, look: PetLook, start: () => Follower) => {
      let cat = cats.current.get(id);
      if (!cat) {
        cat = { rig: catRig(source, LOW_QUALITY), body: start(), look, sit: 0 };
        cat.rig.setLook(look);
        cat.rig.root.name = `Pet:${id}`;
        root.current!.add(cat.rig.root);
        cats.current.set(id, cat);
      }
      if (cat.look !== look) cat.rig.setLook((cat.look = look));
      seen.add(id);
      return cat;
    };
    const draw = (cat: Cat, roll = 0, happy = Infinity) => {
      const { body, rig } = cat;
      cat.sit += ((body.idle > 1.2 && !roll ? 1 : 0) - cat.sit) * Math.min(1, delta * 6);
      rig.root.position.set(...body.position);
      rig.root.rotation.y = body.yaw;
      rig.animate(clock.elapsedTime, delta, { speed: body.speed, sit: cat.sit, roll, happy });
    };

    const { data: pet, out, rolledAt, happyAt } = usePets.getState();
    const { pendingTeleport, playerPos } = useGame.getState();
    const player = pet && find(found.current, scene, "Player");
    let own: Cat | null = null;
    if (pet && player && !pendingTeleport) {
      player.getWorldPosition(world);
      const feet: Point = [world.x, world.y - 0.83, world.z];
      const yaw =
        player.getObjectByName("CharacterVisual")?.parent?.rotation.y ??
        useGame.getState().playerYaw;
      const home = useHome.getState();
      if (pet.adopted) {
        if (home.inside ? !home.guest : out && localOnFoot()) {
          // Runs up to greet whoever just came home or entered the world.
          own = show("own", petLook(pet), () => createFollower(feet, yaw, home.inside ? 2 : 4));
          follow(own.body, feet, yaw, delta);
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
        const roll = (now - rolledAt) / 1000 / ROLL_SECONDS;
        draw(own, roll < 1 ? Math.max(0.001, roll) : 0, (now - happyAt) / 1000);
      }
    }
    petScene.position = own ? own.body.position : null;
    setLocalPet(own && pet?.adopted ? own.look : undefined);

    const range = LOW_QUALITY ? 12 : 40;
    for (const [id, s] of remoteStates) {
      if (!isPetLook(s.pet) || Math.hypot(s.x - playerPos[0], s.z - playerPos[2]) > range) continue;
      // RemotePlayers already decided who shares this room, floor and gang with us.
      const owner = find(found.current, scene, `remote-${id}`);
      if (!owner?.visible || riding(id) || remoteJetSki(s) !== null) continue;
      const feet: Point = [owner.position.x, owner.position.y, owner.position.z];
      const cat = show(id, s.pet, () => createFollower(feet, owner.rotation.y));
      follow(cat.body, feet, owner.rotation.y, delta);
      draw(cat);
    }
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
