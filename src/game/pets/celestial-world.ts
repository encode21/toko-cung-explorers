import type { RapierContext } from "@react-three/rapier";
import { Mesh, Quaternion, Vector3, type Object3D } from "three";
import { getLocalNetAnim, getLocalRod, getLocalTrophy } from "@/net/local-pose";
import { remoteStates } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { doorWalkActive, useGameUi } from "@/state/game-ui-store";
import { useTravelScene } from "@/ui/hud/travel-loader";
import { avatarSurfaceY } from "../avatar/grounding";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { LOW_POWER } from "../engine/quality";
import { useMobility } from "../mobility/store";
import { localSelfie } from "../photo/photo-store";
import { waterAt } from "../swimming/model";
import { useSceneTime } from "../time/scene-time";
import { floodSurfaceAt } from "../weather/flood-surface";
import { currentWeather } from "../weather/store";
import { inMonasMuseum } from "../world/expansion-plan";
import { celestial, type Tier } from "./celestial-config";
import { localOnFoot, riding } from "./on-foot";
import { usePetRide } from "./ride";
import { usePets, type CelestialCare } from "./store";

function track() {
  return {
    ready: false,
    speed: 0,
    teleport: false,
    clear: false,
    room: false,
    grounded: false,
    water: false,
    rune: false,
    surface: null as number | null,
    ground: new Vector3(),
    normal: new Vector3(0, 1, 0),
    owner: new Vector3(),
    head: new Vector3(),
    crown: new Vector3(),
    hand: null as Vector3 | null,
    event: null as CelestialCare | null,
    // Per-instance history. A model or avatar swap must never leave an old bone attached.
    player: null as Object3D | null,
    skull: undefined as Object3D | undefined,
    hat: undefined as Object3D | undefined,
    palm: undefined as Object3D | undefined,
    grip: new Vector3(),
    last: new Vector3(),
    probe: new Vector3(),
    time: -1,
    nextProbe: 0,
    nextBones: 0,
    key: "",
    sight: false,
  };
}
type Track = ReturnType<typeof track>;

function visible(part: Object3D | undefined, player: Object3D) {
  while (part && part.visible) {
    if (part === player) return true;
    part = part.parent ?? undefined;
  }
  return false;
}

function available(s: Track, player: Object3D, local: boolean, t: number) {
  if (local) {
    const game = useGame.getState();
    const anim = getLocalNetAnim();
    return (
      game.playerGrounded &&
      !game.sitting &&
      !usePetRide.getState().look &&
      !useMobility.getState().flying &&
      (!anim || anim === "Idle" || anim === "CarryBox") &&
      !localSelfie() &&
      localOnFoot() &&
      anchors(s, player, t, !getLocalRod() && !getLocalTrophy() && anim !== "CarryBox")
    );
  }
  const remote = remoteStates.get(player.userData["playerId"]);
  return (
    !!remote &&
    (!remote.anim || remote.anim === "Idle" || remote.anim === "CarryBox") &&
    !remote.boat &&
    !remote.seatId &&
    !remote.selfie &&
    !remote.petFlying &&
    !riding(remote.id) &&
    anchors(s, player, t, !remote.rod && !remote.trophy && remote.anim !== "CarryBox")
  );
}

function anchors(s: Track, player: Object3D, t: number, freeHand: boolean) {
  if (s.skull && !visible(s.skull, player)) {
    s.skull = s.palm = s.hat = undefined;
    s.nextBones = 0;
  }
  if (!s.skull && t >= s.nextBones) {
    // Resolve the actual character, avoiding head bones on the mount or gear.
    const avatar = player.getObjectByName("CharacterVisual") ?? player;
    const head = avatar.getObjectByName("Head");
    if (visible(head, player)) {
      s.skull = head;
      s.hat = head?.getObjectByName("Socket_headwear");
      s.palm =
        avatar.getObjectByName("RightWrist_skin") ??
        avatar.getObjectByName("RightHand") ??
        avatar.getObjectByName("RightWrist");
    }
    s.nextBones = t + 0.5;
  }
  if (!s.skull) return false;
  s.skull.getWorldPosition(s.head);
  if (!Number.isFinite(s.head.lengthSq()) || s.head.distanceToSquared(s.owner) > 5) return false;
  // The two avatar rigs have different head pivots. Stay below the player label.
  s.crown.copy(s.head);
  const hat = s.hat?.children.some((part) => part.visible);
  s.crown.y = Math.min(
    s.owner.y + 1.92,
    Math.max(s.owner.y + (hat ? 1.89 : 1.76), s.head.y + 0.55),
  );
  const hand = s.palm;
  if (freeHand && hand && visible(hand, player)) {
    if (hand instanceof Mesh) {
      if (!hand.geometry.boundingBox) hand.geometry.computeBoundingBox();
      hand.geometry.boundingBox!.getCenter(s.grip);
    } else s.grip.set(0, -0.04, 0.007);
    hand.localToWorld(s.grip);
    if (s.grip.distanceToSquared(s.owner) < 5) s.hand = s.grip;
  }
  return true;
}

const ring = Array.from(
  { length: 8 },
  (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const,
);

/** One adapter per Physics scene. Results are reused and valid until the next update. */
export function createCelestialWorld({ world, rapier }: Pick<RapierContext, "world" | "rapier">) {
  const scene = {
    tier: 0 as Tier,
    reduced: false,
    hour: 12,
    rain: 0,
    outdoors: false,
    key: "",
    blocked: true,
  };
  const motion =
    typeof window === "undefined" ? null : window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const tracks = new WeakMap<Object3D, Track>();
  const ray = new rapier.Ray(new Vector3(), new Vector3());
  const flags = rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS;
  const groups = 0x00020001; // Player (1), static world (0). Never probe players or sensors.
  const at = new Vector3(),
    position = new Vector3(),
    rotation = new Quaternion();
  const volume = new rapier.Cuboid(1, 1, 1);
  const up = new Vector3(0, 1, 0);
  const disk = new rapier.Cylinder(0.09, 1);
  let lastCare = usePets.getState().celestialCare?.id ?? 0;
  let street = false,
    flood = 0,
    revision = -1,
    map = "";
  function frame() {
    const game = useGame.getState(),
      ui = useGameUi.getState();
    const travel = useTravelScene.getState(),
      place = travel.mounted;
    const art = place?.art;
    if (revision !== travel.revision || map !== (place?.key ?? "")) {
      revision = travel.revision;
      map = place?.key ?? "";
      scene.key = map + "#" + revision;
    }
    scene.blocked =
      !place ||
      !travel.ready ||
      !!game.pendingTeleport ||
      ui.traveling ||
      doorWalkActive(ui) ||
      (typeof document !== "undefined" && document.hidden);
    if (scene.blocked) lastCare = usePets.getState().celestialCare?.id ?? lastCare;
    scene.outdoors =
      (art === "kota" || art === "gang" || art === "bromo") &&
      !game.inside &&
      !map.endsWith("/pets") &&
      !inMonasMuseum(game.playerPos);
    street = scene.outdoors && art !== "bromo";
    const weather = currentWeather();
    flood = street ? weather.flood : 0;
    scene.rain = scene.outdoors ? weather.rain : 0;
    scene.hour = scene.outdoors ? useSceneTime.getState().minutes / 60 : 12;
    const tier = useRenderBudget.getState().tier;
    scene.tier = LOW_POWER || tier === "LOW" ? 0 : tier === "MEDIUM" ? 1 : 2;
    scene.reduced = !!motion?.matches;
    return scene;
  }

  function surface(x: number, z: number) {
    return street ? (floodSurfaceAt(x, z, flood) ?? waterAt(x, z)?.surface ?? null) : null;
  }

  function floor(x: number, y: number, z: number, normal?: Vector3) {
    ray.origin.x = x;
    ray.origin.y = y + 0.35;
    ray.origin.z = z;
    ray.dir.x = 0;
    ray.dir.y = -1;
    ray.dir.z = 0;
    const hit = world.castRayAndGetNormal(ray, 0.72, true, flags, groups);
    if (!hit || hit.normal.y < 0.88 || !hit.timeOfImpact) return null;
    if (normal) normal.set(hit.normal.x, hit.normal.y, hit.normal.z).normalize();
    const ground = ray.origin.y - hit.timeOfImpact;
    if (street && Math.abs(ground) < 0.16) {
      const paving = avatarSurfaceY(at.set(x, ground, z));
      if (paving > ground && paving - ground < 0.12) return paving;
    }
    return ground;
  }

  function footprint(s: Track, r: number) {
    const { ground: g, normal: n } = s;
    for (const [dx, dz] of ring) {
      const x = g.x + dx * r,
        z = g.z + dz * r;
      const expected = g.y - (r * (n.x * dx + n.z * dz)) / n.y;
      const y = floor(x, expected, z);
      if (y === null || Math.abs(y - expected) > 0.035 || (surface(x, z) ?? -Infinity) > y)
        return false;
    }
    return true;
  }

  function probe(s: Track, stage: number) {
    const { x, y, z } = position;
    const scale = celestial.scale[stage] ?? 1,
      height = celestial.height[stage] ?? 2.63;
    s.probe.copy(position);
    s.surface = surface(x, z);
    s.water = s.surface !== null && y <= s.surface + 0.07 && y >= s.surface - 1.1;
    const bottom = floor(x, y, z, s.normal);
    s.grounded = bottom !== null && Math.abs(bottom - y) < 0.24;
    s.ground.set(x, bottom ?? y, z);
    s.room = s.sight = s.rune = false;
    if (!s.grounded || bottom === null || s.water) return;
    // A volume catches thin walls and low ceilings even between radial probes.
    const half = volume.halfExtents;
    half.x = half.z = 1.85 * scale;
    half.y = (height + 0.67 * scale) / 2;
    at.set(x, bottom + half.y + 0.09 * scale, z);
    s.room = !world.intersectionWithShape(at, rotation.identity(), volume, flags, groups);
    // Include the outermost expanding wave, not just the inner glyph.
    disk.radius = 1.56 * scale;
    at.copy(s.ground).addScaledVector(s.normal, disk.halfHeight + 0.025);
    rotation.setFromUnitVectors(up, s.normal);
    s.rune =
      !world.intersectionWithShape(at, rotation, disk, flags, groups) && footprint(s, disk.radius);
    if (s.ready) {
      ray.origin.x = x;
      ray.origin.y = y + height * 0.66;
      ray.origin.z = z;
      ray.dir.x = s.crown.x - x;
      ray.dir.y = s.crown.y - ray.origin.y;
      ray.dir.z = s.crown.z - z;
      s.sight = !world.castRay(ray, 1, true, flags, groups);
    }
  }

  function sample(
    root: Object3D,
    owner: Object3D | null | undefined,
    local: boolean,
    t: number,
    stage = 3,
  ) {
    let s = tracks.get(root);
    if (!s) {
      s = track();
      tracks.set(root, s);
    }
    root.getWorldPosition(position);
    const changed = s.player !== (owner ?? null) || s.key !== scene.key;
    const dt = t - s.time;
    if (owner) owner.getWorldPosition(at);
    else at.copy(position);
    if (owner && local) at.y -= 0.83;
    s.teleport =
      s.time >= 0 &&
      (changed ||
        dt < 0 ||
        position.distanceToSquared(s.last) > 9 ||
        at.distanceToSquared(s.owner) > 9);
    s.speed = s.time >= 0 && dt > 0 && !s.teleport ? at.distanceTo(s.owner) / dt : 0;
    s.owner.copy(at);
    s.last.copy(position);
    s.key = scene.key;
    s.time = t;
    if (changed) {
      s.player = owner ?? null;
      s.skull = s.palm = s.hat = undefined;
      s.nextBones = 0;
    }
    s.hand = null;
    s.event = null;
    const ready = s.ready;
    s.ready = !!owner?.visible && !scene.blocked && !s.teleport && available(s, owner, local, t);
    if (local) {
      const event = usePets.getState().celestialCare;
      if (event && event.id !== lastCare) {
        lastCare = event.id;
        if (!scene.blocked && !s.teleport && performance.now() - event.at < 1200) s.event = event;
      }
    }
    if (scene.blocked || s.teleport) {
      s.grounded = s.water = s.rune = s.room = s.sight = false;
      s.surface = null;
      s.nextProbe = 0;
    } else if (t >= s.nextProbe || s.ready !== ready || changed) {
      const moving = s.probe.distanceToSquared(position) > 0.005;
      probe(s, stage);
      s.nextProbe = t + (moving ? 0.09 : 0.34);
    } else if (s.probe.distanceToSquared(position) > 0.04) {
      // Never carry a stationary decal across a ledge while waiting for the next probe.
      s.rune = s.room = s.grounded = s.water = false;
      s.nextProbe = Math.min(s.nextProbe, t + 0.03);
    }
    s.clear = s.ready && s.sight;
    return s;
  }
  return { frame, sample };
}
export type CelestialWorld = ReturnType<typeof createCelestialWorld>;
export type CelestialSample = ReturnType<CelestialWorld["sample"]>;
