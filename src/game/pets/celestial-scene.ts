import { Frustum, MathUtils, Matrix4, Sphere, Vector3, type Object3D, type Camera } from "three";
import { createCelestialBatch } from "./celestial-batch";
import { celestial as cfg, limits, palette, type Tier } from "./celestial-config";
import { CelestialIdle, isRare, type Trigger, type IdleInput } from "./celestial-idle";
import { CelestialEffects } from "./celestial-effects";
import { sockets } from "./celestial-sockets";
import { animatePet, type TrickFrame } from "./tricks";
import type { worldPetRig } from "./hybrid";
import type { CelestialWorld } from "./celestial-world";
import type { CatPose } from "./cat-rig";

type Rig = ReturnType<typeof worldPetRig>;
type Actor = ReturnType<typeof createActor>;
type Env = ReturnType<CelestialWorld["frame"]>;
type Mount = { rig: Rig; local: boolean; speed: number; flying: boolean; owner: Object3D | null };
export const celestialMounts = new WeakMap<Object3D, Set<Mount>>();

function createActor(rig: Rig, local: boolean, stage: number, mounted: boolean) {
  const pose: CatPose = { speed: 0, happy: Infinity, sit: 0, roll: 0 };
  const input: IdleInput = {
    speed: 0,
    ownerSpeed: 0,
    blocked: false,
    mounted,
    nearby: false,
    clear: false,
    special: false,
    young: stage < 2,
    delayRate: 1,
    event: null,
  };
  return {
    rig,
    local,
    stage,
    mounted,
    pose,
    input,
    seen: false,
    active: false,
    show: false,
    arrived: false,
    pendingSummon: !mounted,
    rank: 0,
    distance: 0,
    visualDt: 0,
    position: new Vector3(),
    previous: new Vector3(),
    idle: new CelestialIdle(Math.imul(rig.root.id, 2654435761)),
    fx: null as CelestialEffects | null,
    bones: undefined as ReturnType<typeof sockets>,
    careUntil: 0,
    owner: null as Object3D | null,
    yaw: 0,
    trick: undefined as TrickFrame | undefined,
    flying: false,
    sit: 0,
    lastEvent: -1,
  };
}

function release(a: Actor) {
  a.sit = 0;
  if (a.active && !a.mounted && a.rig.root.parent) {
    a.pose.celestial = undefined;
    a.rig.animate(0, 0, a.pose);
  }
  a.bones?.dispose();
  a.bones = undefined;
  a.fx?.reset();
  a.idle.reset();
  a.active = false;
  a.show = false;
  a.arrived = false;
}
export function detailAt(distance: number, old: number) {
  if (distance > cfg.far * (old ? 1 + cfg.hysteresis : 1)) return 0;
  return distance <= cfg.near * (old === 2 ? 1 + cfg.hysteresis : 1) ? 2 : 1;
}
export function createCelestialScene(parent: Object3D, world: CelestialWorld) {
  const actors = new Map<Object3D, Actor>();
  const selected: Actor[] = [];
  const frustum = new Frustum(),
    matrix = new Matrix4(),
    bounds = new Sphere();
  const light = { night: 0, warm: 0, dusk: 0, rain: 0, outdoors: false };
  const stats = {
    visible: 0,
    pets: 0,
    specials: 0,
    sprites: 0,
    segments: 0,
    calls: 0,
    frameMs: 0,
    tier: 0,
    capacity: 0,
    action: "",
    elapsed: 0,
  };
  const debug = {
    enabled: true,
    tier: null as Tier | null,
    hour: null as number | null,
    rain: null as number | null,
    activity: null as null | "walk" | "run" | "fly" | "hover" | "swim",
    delayRate: 1,
    force: null as Trigger | null,
    stats,
    trigger(name: Trigger) {
      this.force = name;
    },
  };
  const fading = new Vector3(),
    dot = new Vector3();
  let fade = 1;
  let batch: ReturnType<typeof createCelestialBatch> | undefined;
  let dt = 0,
    time = 0,
    key: string | undefined,
    env: Env,
    camera: Camera,
    tier: Tier = 0,
    showOthers = true,
    paused = false;
  function begin(view: Camera, delta: number, others = true) {
    env = world.frame();
    camera = view;
    showOthers = others;
    stats.frameMs = delta * 1000;
    tier = debug.tier ?? env.tier;
    paused = env.blocked || delta > 0.5;
    dt = paused ? 0 : Math.min(0.08, delta);
    time += dt;
    if (paused || key !== env.key || !debug.enabled) {
      for (const a of actors.values()) {
        if (a.active) release(a);
        a.pendingSummon = false;
      }
      fade = 1;
      debug.force = null;
    }
    key = env.key;
    for (const a of actors.values()) a.seen = a.show = false;
    selected.length = 0;
    stats.visible =
      stats.pets =
      stats.specials =
      stats.sprites =
      stats.segments =
      stats.calls =
      stats.elapsed =
        0;
    stats.tier = tier;
    stats.capacity = limits[tier].sprites;
    stats.action = "";
    if (!cfg.enabled || paused || !debug.enabled) return;
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse),
    );
    const h = debug.hour ?? env.hour;
    const blend = time <= dt ? 1 : 1 - Math.exp(-dt * 2.7);
    const curve = (center: number, half: number) =>
      1 - MathUtils.smoothstep(Math.abs(h - center), 0, half);
    light.outdoors = env.outdoors;
    light.night +=
      (1 - MathUtils.smoothstep(h, 4.75, 7) + MathUtils.smoothstep(h, 17.75, 20) - light.night) *
      blend;
    light.warm += (curve(7, 3) - light.warm) * blend;
    light.dusk += (curve(17.8, 2.5) - light.dusk) * blend;
    light.rain += ((debug.rain ?? env.rain) - light.rain) * blend;
  }
  function add(
    rig: Rig,
    stage: number,
    local: boolean,
    owner: Object3D | null,
    speed: number,
    yaw: number,
    sit: number,
    happy: number,
    idleSeconds: number,
    trick?: TrickFrame,
    mounted = false,
    flying = false,
    visualDt = dt,
    lodDistance?: number,
  ) {
    const root = rig.root;
    let a = actors.get(root);
    if (!a) {
      a = createActor(rig, local, stage, mounted);
      actors.set(root, a);
    }
    a.seen = true;
    if (a.owner && a.owner !== owner) release(a);
    a.owner = owner;
    a.yaw = yaw;
    a.trick = trick;
    a.flying = flying;
    const pose = a.pose;
    pose.sit = sit;
    pose.happy = happy;
    pose.idleSeconds = idleSeconds;
    pose.speed = speed;
    pose.celestial = undefined;
    root.getWorldPosition(a.position);
    // Mesh quality and pose cadence may change independently of the effects budget.
    const distance = (a.distance = camera.position.distanceTo(a.position));
    pose.distance = lodDistance ?? distance;
    a.visualDt = visualDt;
    if (!cfg.enabled || !debug.enabled || paused || (!local && !showOthers) || !root.visible)
      return;
    const f = a.idle.frame;
    f.detail = detailAt(distance, a.active ? f.detail : 0);
    if (!f.detail) return;
    bounds.center.copy(a.position);
    bounds.center.y += cfg.height[stage]! * 0.53;
    bounds.radius = cfg.height[stage]! * 0.91;
    if (!frustum.intersectsSphere(bounds)) return;
    stats.visible++;
    if (root.userData["lod"] === undefined) return;
    const n = limits[tier].pets;
    a.rank = local ? -100 : trick || happy < 2 ? -50 : distance - (a.active ? 0.28 : 0);
    let i = selected.length;
    while (i && selected[i - 1]!.rank > a.rank) i--;
    if (i < n) {
      for (let j = Math.min(selected.length, n - 1); j > i; j--) selected[j] = selected[j - 1]!;
      selected[i] = a;
    }
  }
  function finish(dismiss = false) {
    const cap = limits[tier];
    // Reserve existing rare sequences first, including their fade-out.
    for (const a of selected) {
      a.show = true;
      if (isRare(a.idle.frame.action)) {
        if (stats.specials < cap.specials) stats.specials++;
        else a.idle.reset();
      }
    }
    for (const [root, a] of actors) {
      if (!a.seen) {
        if (
          dismiss &&
          a.local &&
          !a.mounted &&
          a.active &&
          debug.enabled &&
          !paused &&
          !env.reduced
        ) {
          fade = 0;
          fading.copy(a.position);
          fading.y += cfg.height[a.stage]! * 0.48;
        }
        release(a);
        actors.delete(root);
      } else if (!a.show) {
        if (a.active) release(a);
        if (!a.mounted && (a.visualDt > 0 || a.local))
          animatePet(a.rig, time, a.visualDt, a.yaw, a.pose, a.trick);
        if (root.userData["lod"] !== undefined) a.pendingSummon = false;
      }
    }
    if (!selected.length && fade >= 0.6) {
      if (batch) batch.mesh.visible = false;
      if (batch && !actors.size) {
        batch.dispose();
        batch = undefined;
      }
      return;
    }
    if (!batch) {
      batch = createCelestialBatch();
      parent.add(batch.mesh);
    }
    batch.begin(tier);
    for (const a of selected) {
      const { rig, pose, position, idle, local, stage, input } = a;
      const { root } = rig;
      const sample = world.sample(root, a.owner, local, time, stage);
      const cut =
        sample.teleport || (a.arrived && position.distanceToSquared(a.previous) > cfg.cut ** 2);
      if (cut) {
        release(a);
        a.pendingSummon = false;
      }
      a.previous.copy(position);
      a.arrived = true;
      const f = idle.frame;
      const fx = (a.fx ??= new CelestialEffects());
      const bones = (a.bones ??= sockets(root, stage));
      a.active = true;
      const event = sample.event;
      const valid = event && event.id !== a.lastEvent;
      if (valid) a.lastEvent = event.id;
      const dx = sample.owner.x - position.x,
        dz = sample.owner.z - position.z;
      const palm = sample.hand;
      const target =
        palm && (f.action === "blessing" || f.action === "pet" || event?.action === "pet")
          ? palm
          : sample.owner;
      const turn = Math.atan2(target.x - position.x, target.z - position.z) - a.yaw;
      f.yaw = Math.atan2(Math.sin(turn), Math.cos(turn));
      f.compact = !sample.room || !sample.rune;
      f.reduced = env.reduced;
      input.speed = pose.speed;
      input.ownerSpeed = sample.speed;
      input.nearby = dx * dx + dz * dz < 9 && Math.abs(position.y - sample.owner.y) < 0.65;
      input.clear = sample.clear;
      f.turnOnly = !input.nearby || !sample.clear;
      input.blocked = cut || !!a.trick || !sample.ready || !sample.grounded || sample.water;
      input.delayRate = debug.delayRate;
      const wasRare = isRare(f.action);
      input.special = wasRare || stats.specials < cap.specials;
      input.event = valid ? event.action : null;
      const force = local ? debug.force : null;
      // Developer previews change the render input only, never the follower or network state.
      const activity = local ? debug.activity : null;
      if (activity) {
        pose.speed =
          activity === "walk" ? 1.2 : activity === "run" ? 7.4 : activity === "fly" ? 10 : 0;
        input.blocked = true;
      }
      if (
        force &&
        force !== "land" &&
        force !== "jump" &&
        force !== "swim" &&
        force !== "dismiss"
      ) {
        if (!isRare(force) || input.special) idle.start(force);
      } else if (a.pendingSummon && !input.blocked && !a.mounted && pose.speed < cfg.exit)
        idle.start("summon");
      a.pendingSummon = false;
      if (force === "dismiss") {
        fade = 0;
        fading.copy(position);
        fading.y += cfg.height[stage]! * 0.48;
      }
      idle.update(dt, input);
      if (!wasRare && isRare(f.action)) stats.specials++;
      stats.pets++;
      if (local) {
        stats.action = f.action ?? "idle";
        stats.elapsed = f.elapsed;
      }
      if (!a.mounted) {
        pose.celestial = f;
        if (input.event) a.careUntil = time + 2;
        if (time < a.careUntil) pose.happy = Infinity;
        if (!input.young) {
          a.sit = MathUtils.damp(a.sit, f.action === "sleep" ? f.weight : 0, 7, dt);
          pose.sit = a.sit;
          if (f.action && f.action !== "sleep") pose.happy = Infinity;
        }
        if (a.visualDt > 0 || a.local) animatePet(rig, time, a.visualDt, a.yaw, pose, a.trick);
      }
      if (!bones || cut) continue;
      root.updateWorldMatrix(true, true);
      fx.draw(
        batch,
        bones,
        idle,
        stage,
        sample,
        light,
        tier,
        dt,
        pose.speed,
        a.flying || activity === "fly" || activity === "hover",
        a.trick?.id === "jump",
        activity === "swim" ? "swim" : force,
        !!valid && event.levelUp,
        input.young &&
          !a.trick &&
          pose.sit > 0.9 &&
          (pose.idleSeconds ?? 0) >= 6 &&
          pose.happy >= 2,
        1 - MathUtils.smoothstep(a.distance, cfg.far * 0.87, cfg.far * (1 + cfg.hysteresis)),
      );
    }
    if (fade < 0.6 && stats.pets < cap.pets) {
      stats.pets++;
      for (let i = 0; i < 4; i++) {
        dot.copy(fading);
        dot.x += Math.sin(4 * i) * (0.15 + fade * 0.33);
        dot.y += fade * (0.76 + 0.13 * i);
        batch.sprite("star", dot, 0.14, 0.14, i % 2 ? palette.gold : palette.star, 1 - fade / 0.6);
      }
    }
    fade += dt;
    batch.end();
    Object.assign(stats, batch.stats);
    debug.force = null;
  }
  return {
    get pending() {
      return actors.size > 0 || !!batch;
    },
    begin,
    add,
    finish,
    debug,
    dispose() {
      for (const a of actors.values()) release(a);
      actors.clear();
      selected.length = 0;
      batch?.dispose();
      batch = undefined;
    },
  };
}
