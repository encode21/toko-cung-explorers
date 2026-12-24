/** @jsxImportSource @/game/jsx */
/* eslint-disable react-refresh/only-export-components -- Standalone trailer stage. */
// Trailer stage: ?shot=name renders production scenes with a scripted camera. See capture.mjs.
import { Suspense, useMemo, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import type { Group, PerspectiveCamera } from "three";
import { OutdoorNeighborhood } from "@/game/world/OutdoorNeighborhood";
import { TokoCung } from "@/game/world/TokoCung";
import { VenueFronts } from "@/game/venues/VenueFronts";
import { ClubFacade } from "@/game/club/ClubFacade";
import { ClubScene } from "@/game/club/ClubScene";
import { useClub } from "@/game/club/store";
import { DANCES } from "@/game/club/model";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { useSceneTime } from "@/game/time/scene-time";
import { describeTime } from "@/game/time/model";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { VehicleLightPool } from "@/game/traffic/VehicleLights";
import { vehicleSeatAnchor } from "@/game/vehicles/definitions";
import { renderedVehicles, renderedVehicleMotion } from "@/game/vehicles/runtime";
import type { RideModel, RideVehicle } from "@/game/vehicles/model";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { DEFAULT_AVATAR, type AvatarConfig } from "@/identity/avatar";
import { DEFAULT_EXPLORER, type ExplorerAppearance } from "@/identity/explorer";
import { DEFAULT_CLUB_TARGETS } from "@/game/club/defaults";
import { useWorldEditor } from "@/game/editor/store";
import BromoScene from "@/game/bromo/BromoScene";
import { elevation, loadBromo } from "@/game/bromo/model";
import { CAT_URL, catRig } from "@/game/pets/cat-rig";
import { CAMP_SLOTS } from "@/game/bromo/camping";
import { FishingSpot } from "@/game/fishing/FishingSpot";
import { FishingTackle } from "@/game/fishing/FishingTackle";
import { fightMs, fishingSite } from "@/game/fishing/float";
import { FISHING_SPOT } from "@/game/fishing/model";
import { useFishing } from "@/game/fishing/store";
import { startGangFixture } from "../../../tests/fixtures/obby/gang";
import { useGang } from "@/game/gang/store";
import { GangScene } from "@/game/gang/GangScene";
import { HomeScene } from "@/game/home/HomeScene";
import { STARTER_LAYOUT } from "@/game/home/design";
import { useHomeDesign } from "@/game/home/design-store";
import { HOME_ORIGIN } from "@/game/home/model";
import { useKebun } from "@/game/kebun/store";
import { yardPosition } from "@/game/kebun/model";
import MandalikaScene from "@/game/mandalika/MandalikaScene";
import { MX, MZ } from "@/game/mandalika/model";
import { useMobility } from "@/game/mobility/store";
import { Helicopter } from "@/game/mountain/Helicopter";
import { MOUNTAIN_SUMMIT } from "@/game/mountain/model";
import { MountainScene } from "@/game/mountain/MountainScene";
import { SpeechBubble } from "@/game/net/PlayerChatBubble";
import { PlayerNameBadge } from "@/game/net/PlayerNameBadge";
import { PasarScene } from "@/game/pasar/PasarScene";
import { BEACH } from "@/game/swimming/model";
import { SwimmingBeach } from "@/game/swimming/SwimmingBeach";
import { SITES } from "@/game/venues/layout";
import { useSports, type Match } from "@/game/venues/sports";
import VenueScene from "@/game/venues/VenueScene";
import { busNow, useBusService } from "@/game/world/bus-service";
import { CityBusFleet } from "@/game/world/CityBusFleet";
import { LRT_FLEET, lrtCentre, lrtPose, lrtTrack } from "@/game/world/lrt";
import { BRT_FLEET, brtPose } from "@/game/world/transjakarta";
import { newMatch, step } from "../../../relay/sports.mjs";
import { useGame } from "@/state/game-store";
import "@/styles.css";

type P = [number, number, number];
type View = [eye: P, target: P, fov?: number];
type Area =
  "city" | "bromo" | "club" | "studio" | "mandalika" | "mountain" | "home" | "venue" | "gang";
interface Shot {
  area: Area;
  clock: number;
  cam: (t: number) => View;
  at?: P;
  extra?: ReactNode;
  /** Fills the stores a scene reads, before it mounts. */
  setup?: () => void;
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp = (a: P, b: P, k: number): P => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
  mix(a[2], b[2], k),
];
const ease = (t: number) => t * t * (3 - 2 * t);
const pan =
  (a: P, b: P, ta: P, tb: P, seconds: number, fov = 50) =>
  (t: number): View => {
    const k = ease(Math.min(1, Math.max(0, t / seconds)));
    return [lerp(a, b, k), lerp(ta, tb, k), fov];
  };
/** Seconds since recording started; capture.mjs zeroes it after assets settle. */
const w = window as Window & { shotT?: number; drawCalls?: number; ready?: number };
const T = () => w.shotT ?? 0;

type Pose = { x: number; y: number; z: number; yaw: number; speed: number };
function Ride({
  model,
  color,
  path,
  riders = 1,
  tuning,
}: {
  model: RideModel;
  color: string;
  path: (t: number) => Pose;
  riders?: number;
  tuning?: RideVehicle["tuning"];
}) {
  const id = "trailer-" + model;
  const root = useRef<Group>(null);
  const vehicle = useMemo<RideVehicle>(
    () => ({
      id,
      model,
      color,
      personal: true,
      revision: 1,
      pose: path(0),
      ...(tuning && { tuning }),
      occupants: [{ connectionId: "driver", seat: 0, status: "active" }],
    }),
    [id, model, color, path, tuning],
  );
  const bike = ["motorcycle", "scooter", "sport-bike", "cung-eclipse"].includes(model);
  useFrame(() => {
    const p = path(T());
    renderedVehicles.set(id, p);
    renderedVehicleMotion.set(id, { lift: 0, roll: 0, steer: 0 });
    root.current?.position.set(p.x, p.y, p.z);
    root.current?.rotation.set(0, p.yaw, 0);
  }, -1);
  return (
    <group ref={root}>
      <VehicleModel kind={model} color={color} vehicle={vehicle} />
      {Array.from({ length: riders }, (_, i) => {
        const s = vehicleSeatAnchor(model, { x: 0, y: 0, z: 0, yaw: 0 }, i);
        return (
          <group key={i} position={[s.x, s.y - 0.83, s.z]}>
            <Actor
              look={i ? 1 : bike ? 6 : 0}
              animation={bike ? "RideBike" : i ? "RidePassenger" : "RideDrive"}
            />
          </group>
        );
      })}
    </group>
  );
}
const dress = (
  hair: AvatarConfig["hair"],
  colors: Partial<ExplorerAppearance["colors"]>,
  wear: Partial<Omit<ExplorerAppearance, "colors">>,
): AvatarConfig => ({
  ...DEFAULT_AVATAR,
  hair,
  explorer: {
    ...DEFAULT_EXPLORER,
    headwear: "none",
    back: "none",
    ...wear,
    colors: { ...DEFAULT_EXPLORER.colors, ...colors },
  },
});
/** 0 is the boy in the blue beanie from the key art; the rest are players around him. */
const LOOKS = [
  dress(
    "short",
    {
      jacket: "#2456d6",
      trim: "#ffffff",
      pants: "#2b2d38",
      shoes: "#f2f4f8",
      accessory: "#2456d6",
    },
    {
      top: "hoodie",
      bottom: "shorts",
      footwear: "sneakers",
      headwear: "beanie",
      back: "sling-bag",
    },
  ),
  dress(
    "buns",
    { jacket: "#ff6fa8", trim: "#ffffff", pants: "#3b3f63", accessory: "#ffd34d" },
    {
      gender: "female",
      top: "varsity",
      bottom: "tennis",
      footwear: "high-tops",
      headwear: "cat-band",
    },
  ),
  dress(
    "spiky",
    { jacket: "#18b6a4", trim: "#ffe14d", pants: "#23272f", accessory: "#111319" },
    { top: "racer", bottom: "cargo", footwear: "speed", eyewear: "sunglasses" },
  ),
  dress(
    "twintails",
    { hair: "#7a3f9d", jacket: "#8d5bff", trim: "#ffffff", pants: "#2a2250", accessory: "#ff8bd1" },
    {
      gender: "female",
      top: "idol",
      bottom: "tutu",
      footwear: "moon-boots",
      headwear: "star-band",
    },
  ),
  dress(
    "sidepart",
    { jacket: "#ffb01f", trim: "#7a2d12", pants: "#3d4d6b", accessory: "#ffffff" },
    { top: "tshirt", bottom: "jeans", footwear: "sneakers", audio: "headphones" },
  ),
  dress(
    "hijab",
    { jacket: "#2fae5f", trim: "#eafff0", pants: "#44506a", hair: "#f4d494" },
    { gender: "female", top: "overshirt", bottom: "skirt-leggings", footwear: "slip-on" },
  ),
  dress(
    "short",
    { jacket: "#1fa84a", trim: "#111111", pants: "#22252c", accessory: "#1fa84a" },
    { top: "explorer-jacket", bottom: "jeans", footwear: "sneakers", headwear: "baseball-cap" },
  ),
];
/** Played once, on cue: one-shot clips would otherwise finish while assets load. */
const wave = {
  get current(): AvatarAnimation | undefined {
    return T() > 0.15 ? "Wave" : undefined;
  },
};
function Actor({
  look = 0,
  animation,
  dance,
  speed = 0,
}: {
  look?: number;
  animation?: AvatarAnimation | { current: AvatarAnimation | undefined };
  dance?: number;
  speed?: number;
}) {
  return (
    <BaseAvatarV2
      playerAvatar
      speed={speed}
      avatar={LOOKS[look % LOOKS.length]!}
      {...(animation && { animation })}
      {...(dance !== undefined && {
        dance: { id: DANCES[dance % DANCES.length]!, startedAt: 0, groupId: "trailer" },
      })}
    />
  );
}
function Cat({ path }: { path: (t: number) => Pose & { sit: number; roll: number } }) {
  const { scene } = useGLTF(CAT_URL);
  const rig = useMemo(() => catRig(scene, false), [scene]);
  const root = useRef<Group>(null);
  rig.setLook(3);
  useFrame((_, delta) => {
    const p = path(T());
    root.current?.position.set(p.x, p.y, p.z);
    root.current?.rotation.set(0, p.yaw, 0);
    rig.animate(T(), delta, {
      speed: p.speed,
      sit: p.sit,
      roll: p.roll,
      happy: p.sit ? Math.max(0, T() - 1.7) : 9,
    });
  });
  return (
    <group ref={root}>
      <primitive object={rig.root} />
    </group>
  );
}

/** Another player as the game shows them: name tag, and a chat bubble for part of the shot. */
function Player({
  at,
  yaw = 0,
  name,
  say,
  from = 0.3,
  look,
  animation,
  speed,
}: {
  at: P;
  yaw?: number;
  name: string;
  say?: string;
  from?: number;
  look: number;
  animation?: AvatarAnimation;
  speed?: number;
}) {
  const bubble = useRef<Group>(null);
  useFrame(() => {
    const k = Math.min(1, Math.max(0, (T() - from) / 0.18));
    if (bubble.current) bubble.current.scale.setScalar(Math.max(0.001, k * (1 + 0.6 * (1 - k))));
  });
  return (
    <group position={at}>
      <group rotation-y={yaw}>
        <Actor look={look} {...(animation && { animation })} speed={speed ?? 0} />
      </group>
      <PlayerNameBadge name={name} seed={name} />
      {say && (
        <group ref={bubble}>
          <SpeechBubble senderId={name} text={say} height={2.48} />
        </group>
      )}
    </group>
  );
}
/** Moves its children along a path in world space. */
function Mover({
  path,
  children,
}: {
  path: (t: number) => Pose & { pitch?: number };
  children: ReactNode;
}) {
  const root = useRef<Group>(null);
  useFrame(() => {
    const p = path(T());
    root.current?.position.set(p.x, p.y, p.z);
    root.current?.rotation.set(p.pitch ?? 0, p.yaw, 0, "YXZ");
  }, -1);
  return <group ref={root}>{children}</group>;
}
function Boat() {
  const { scene } = useGLTF("/assets/world/yacht.glb");
  return <primitive object={scene} scale={0.46} position={[0, 5.25, 0.57]} />;
}
function Chopper() {
  const root = useRef<Group>(null);
  useFrame((_, delta) => {
    root.current?.getObjectByName("MainRotor")?.rotateY(delta * 38);
    root.current?.getObjectByName("Fenestron")?.rotateX(delta * 44);
  });
  return (
    <group ref={root}>
      <Helicopter />
    </group>
  );
}
/** The float is already out: bite at 0.8 s, fish in hand from about 2.5 s. */
function Angler() {
  const step = useRef(0);
  useFrame(() => {
    const now = performance.now();
    const cast = {
      id: "trailer",
      rodId: "aurora",
      biteAt: now + 800,
      greenAt: now + 1200,
      tolerance: 200,
      expiresAt: now + 9000,
      step: 1,
      shadow: { tier: "Legendary", sizeCm: 104, taps: 1, startAt: now - 2000 },
    };
    const base = {
      storage: "account",
      serverNow: now,
      rods: [],
      ownedRods: [],
      fish: [],
      tiers: {},
      collection: [],
      catch: null,
    };
    if (step.current === 0) {
      step.current = 1;
      useFishing.setState({
        rodId: "aurora",
        castStarted: now - 1000,
        data: { ...base, cast: { ...cast, status: "waiting" } } as never,
      });
    } else if (step.current === 1 && T() > 0) {
      step.current = 2;
      useFishing.setState({
        castStarted: now - 1000,
        data: { ...base, cast: { ...cast, status: "waiting" } } as never,
      });
    } else if (step.current === 2 && T() > 1.35) {
      step.current = 3;
      useFishing.setState({
        revealStarted: now - fightMs("Legendary") + 450,
        data: {
          ...base,
          cast: { ...cast, status: "caught" },
          catch: { fishId: "naga", tier: "Legendary", sizeCm: 104 },
        } as never,
      });
    }
  }, -3);
  return (
    <group position={FISHING_SPOT} rotation-y={fishingSite(FISHING_SPOT[0], FISHING_SPOT[2]).yaw}>
      <Actor animation="CarryBox" />
      <FishingTackle />
    </group>
  );
}
/** The relay's own match simulation with bots; `warm` skips to the action. */
const match = (
  key: string,
  size: number,
  warm: number,
  off: P,
  fov: number,
  setTarget: P,
): Shot => {
  const site = SITES.find((s) => s.key === key)!;
  const field = site.fields[0]!;
  const m = newMatch(key, 0, size);
  m.phase = "playing";
  for (let i = 0; i < warm; i++) step(m, new Map());
  const c: P = [site.x + field.x, 0, site.z + field.z];
  const focus: P = [m.ball.x, 0, m.ball.z];
  let done = 0;
  const publish = () =>
    useSports.setState({
      venue: key,
      matches: [
        { ...m, players: m.players.map((p: object) => ({ ...p })), ball: { ...m.ball } } as Match,
      ],
      at: performance.now(),
    });
  return {
    area: "venue",
    clock: 960,
    at: [c[0], 0.83, c[2]],
    setup: publish,
    extra: <VenueScene site={site} />,
    cam: (t) => {
      let moved = false;
      for (; done < Math.floor(t * 30 + 0.01); done++) {
        step(m, new Map());
        focus[0] += (m.ball.x - focus[0]) * 0.12;
        focus[2] += (m.ball.z - focus[2]) * 0.12;
        moved = true;
      }
      if (moved) publish();
      return [
        [c[0] + off[0] + focus[0] * setTarget[0], off[1], c[2] + off[2] + focus[2] * setTarget[2]],
        [c[0] + focus[0], setTarget[1], c[2] + focus[2]],
        fov,
      ];
    },
  };
};
const zoo = SITES.find((s) => s.key === "ragunan")!;

const straight =
  (from: P, yaw: number, speed: number) =>
  (t: number): Pose => ({
    x: from[0] + Math.sin(yaw) * speed * t,
    y: from[1],
    z: from[2] + Math.cos(yaw) * speed * t,
    yaw,
    speed,
  });
/** Camera offset [side, up, ahead] in the vehicle's frame. */
const chase =
  (path: (t: number) => Pose, off: (t: number) => P, look: P, fov: number) =>
  (t: number): View => {
    const p = path(t);
    const at = ([s, u, a]: P): P => [
      p.x + a * Math.sin(p.yaw) + s * Math.cos(p.yaw),
      p.y + u,
      p.z + a * Math.cos(p.yaw) - s * Math.sin(p.yaw),
    ];
    return [at(off(t)), at(look), fov];
  };
const orbit =
  (radius: number, height: number, from: number, rate: number, fov = 26) =>
  (t: number): View => {
    const a = from + rate * t;
    return [[Math.sin(a) * radius, height, Math.cos(a) * radius], [0, 0.72, 0], fov];
  };
const garage = (model: RideModel, color: string, from: number): Shot => ({
  area: "studio",
  clock: 720,
  cam: orbit(8.6, 1.9, from, 0.5),
  extra: (
    <Ride
      model={model}
      color={color}
      path={() => ({ x: 0, y: 0, z: 0, yaw: 0, speed: 0 })}
      riders={0}
    />
  ),
});

const night = straight([-153.6, 0, -800], Math.PI, 24);
const ojol = straight([-153.4, 0, -820], Math.PI, 11);
const sand =
  (x: number, z: number, yaw: number) =>
  (t: number): Pose => {
    const p = straight([x, 0, z], yaw, 15)(t);
    return { ...p, y: elevation(p.x, p.z) - 0.08 };
  };
const truck = sand(-5400, -6850, -0.3);
const truckFront = sand(-5400, -6500, 1.2);
const oyenWalk = (t: number) => {
  const run = Math.min(t, 1.5);
  return {
    x: 1.5 - run * 1.0,
    y: 0.06,
    z: 11.6,
    yaw: t < 1.5 ? -Math.PI / 2 : -0.1,
    speed: t < 1.5 ? 1 : 0,
    sit: t < 1.7 ? 0 : 1,
    roll: 0,
  };
};

/** Down the finish straight, in formation behind the leader. */
const race = straight([MX - 40, 0.04, MZ], Math.PI / 2, 42);
const rival =
  (side: number, back: number, gain: number) =>
  (t: number): Pose => {
    const p = race(t);
    return { ...p, x: p.x - back + gain * t, z: p.z + side };
  };
const rivals = [rival(3.6, 5, 1.5), rival(-3.4, 9, 2.4), rival(1.6, 15, 1)] as const;
const Grid = () => (
  <>
    <Ride model="cung-velocity" color="#75d922" path={race} />
    <Ride model="cung-rx7" color="#c61f2b" path={rivals[0]} />
    <Ride model="cung-m4-csl" color="#f1c40f" path={rivals[1]} />
    <Ride model="sport" color="#1847b8" path={rivals[2]} />
  </>
);
const sail = (t: number) => ({
  x: -640,
  y: BEACH.surface + Math.sin(t * 1.3) * 0.06,
  z: -40 - t * 6,
  yaw: Math.PI,
  speed: 6,
  pitch: Math.sin(t * 1.1) * 0.012,
});
const swim = (t: number) => ({
  x: -575,
  y: BEACH.surface - 0.68,
  z: -80 - t * 1.6,
  yaw: Math.PI,
  speed: 1.6,
});
const fly = (t: number) => ({
  x: -100 - t * 14,
  y: 62 + t,
  z: -1230 - t * 8,
  yaw: Math.atan2(-14, -8),
  speed: 16,
  pitch: 0.12,
});
const summit = [...MOUNTAIN_SUMMIT.position] as P;
const bromoShots = ["bromo", "bromofront", "sunrise", "kemah"];
if (bromoShots.includes(new URLSearchParams(location.search).get("shot") ?? "")) await loadBromo();
const campAt: P = [-3600, 0, -2400];
campAt[1] = elevation(campAt[0], campAt[2]);
/** Follows whichever bus or train is up to speed when the shot starts. */
const follow = (poses: (() => Pose)[], off: (t: number) => P, look: P, fov: number) => {
  let pick: (() => Pose) | undefined;
  return (t: number): View => {
    if (t === 0 || !pick) pick = poses.reduce((a, b) => (b().speed > a().speed ? b : a));
    return chase(pick, () => off(t), look, fov)(t);
  };
};
const buses = BRT_FLEET.map((shift) => () => ({ y: 0, ...brtPose(shift, busNow()) }));
const trains = LRT_FLEET.map(({ direction, shift }) => (): Pose => {
  const { s, speed } = lrtPose(direction, shift, busNow());
  return { ...lrtTrack(direction, s), yaw: lrtCentre(s).yaw + (direction ? Math.PI : 0), speed };
});
const WARM = { gbk: 443, basketball: 596, republic: 250 };
/** Items drop in one by one, like a player decorating. */
let placed = -1;
function furnish(t: number) {
  const n = Math.min(STARTER_LAYOUT.placements.length, 3 + Math.floor(t * 5));
  if (n === placed) return;
  placed = n;
  useHomeDesign.setState({
    ...STARTER_LAYOUT,
    placements: STARTER_LAYOUT.placements.slice(0, n),
    level: 1,
    ready: true,
  });
}
function startFarm() {
  startGangFixture();
  const data = useGang.getState().data!;
  useGang.setState({
    data: {
      ...data,
      houses: data.houses.map((h, i) =>
        i ? h : { ...h, mine: true, warung: { id: "trailer", lot: null, level: 5 } as never },
      ),
    },
  });
  const crops = ["tomat", "jagung", "wortel", "semangka"];
  useKebun.setState({
    now: 1000,
    data: {
      serverTime: 0,
      level: 5,
      seeds: {},
      produce: {},
      kas: { cash: 0, savings: 0 },
      catalog: crops.map((id) => ({
        id,
        name: id,
        seedPrice: 1,
        sellPrice: 1,
        growSeconds: 60,
        yield: 1,
      })),
      plots: Array.from({ length: 12 }, (_, i) => ({ crop: crops[i % 4]!, readyAt: 0 })),
    },
  } as never);
}

const SHOTS: Record<string, Shot> = {
  monas: {
    area: "city",
    clock: 1050,
    at: [-120, 0.83, -1320],
    cam: pan([-78, 20, -1268], [-52, 66, -1226], [-160, 34, -1380], [-158, 50, -1380], 3.75, 50),
  },
  hi: {
    area: "city",
    clock: 720,
    at: [-160, 0.83, -960],
    cam: pan([-198, 24, -966], [-174, 28, -946], [-160, 8, -1000], [-160, 7, -1000], 2, 50),
  },
  toko: {
    area: "city",
    clock: 600,
    at: [0, 0.83, 14],
    cam: pan([4.5, 1.2, 20.5], [1.3, 1.3, 16.6], [0, 2.6, 8], [0, 1.3, 11], 1.7, 50),
    extra: (
      <group position={[0, 0.06, 13]}>
        <Actor animation={wave} />
      </group>
    ),
  },
  ojol: {
    area: "city",
    clock: 960,
    at: [-151, 0.83, -850],
    cam: chase(ojol, (t) => [mix(3.6, -2.4, ease(Math.min(1, t / 3.5))), 1.6, 5.4], [0, 1, 0], 48),
    extra: <Ride model="scooter" color="#ffc61a" path={ojol} riders={2} />,
  },
  night: {
    area: "city",
    clock: 1290,
    at: [-151, 0.83, -850],
    cam: chase(night, (t) => [mix(3, 0.6, ease(Math.min(1, t / 3.5))), 1.5, -7], [0, 1, 6], 62),
    extra: <Ride model="sport" color="#1847b8" path={night} />,
  },
  nightfront: {
    area: "city",
    clock: 1290,
    at: [-151, 0.83, -850],
    cam: chase(night, (t) => [-2.6, 0.7, 7 - t], [0, 0.7, 0], 50),
    extra: <Ride model="sport" color="#1847b8" path={night} />,
  },
  bromo: {
    area: "bromo",
    clock: 510,
    cam: chase(truck, (t) => [-5.4, 1.5, 2.2 + t * 2.4], [0, 0.9, 0.3], 52),
    extra: <Ride model="cung-raptor" color="#e8590c" path={truck} riders={2} />,
  },
  bromofront: {
    area: "bromo",
    clock: 510,
    cam: chase(truckFront, (t) => [3 - t, 0.9, 6.4], [0, 1.1, 0], 46),
    extra: <Ride model="cung-raptor" color="#e8590c" path={truckFront} riders={2} />,
  },
  sunrise: {
    area: "bromo",
    clock: 335,
    cam: pan(
      [-5600, 1268, -9646],
      [-5600, 1264.6, -9636],
      [-5540, 900, -5670],
      [-5540, 960, -5670],
      3,
      46,
    ),
  },
  club: {
    area: "club",
    clock: 1320,
    cam: pan([-4, -11.6, 9], [2.6, -12.7, 6.6], [0, -12.9, 0], [0, -12.9, 0], 3, 50),
    extra: (
      <>
        {[
          [0, 3],
          [-2, 2],
          [2, 2],
          [-3.4, 0.4],
          [3.4, 0.4],
          [-1, 0],
          [1.2, 0],
        ].map(([x, z], i) => (
          <group key={i} position={[x!, -13.98, z!]}>
            <Actor look={i} dance={2} />
          </group>
        ))}
      </>
    ),
  },
  oyen: {
    area: "city",
    clock: 960,
    at: [0, 0.83, 14],
    cam: pan([0.4, 0.75, 15.2], [0.1, 0.5, 13.4], [0.6, 0.35, 11.6], [0, 0.42, 11.6], 3, 38),
    extra: <Cat path={oyenWalk} />,
  },
  // --- main bareng
  social: {
    area: "city",
    clock: 960,
    at: [0, 0.83, 14],
    cam: pan([3.2, 1.5, 21], [-0.6, 1.7, 19.6], [0, 1.6, 13], [0, 1.6, 13], 3.6, 46),
    extra: (
      <>
        <Player
          at={[-2.7, 0.06, 13.2]}
          yaw={0.5}
          name="Raka"
          look={2}
          animation="Wave"
          say="Halo semua! 👋"
          from={0.2}
        />
        <Player
          at={[-1.0, 0.06, 12.4]}
          yaw={0.2}
          name="Nadia"
          look={1}
          animation="Talk"
          say="Bro, gas Bromo!"
          from={0.9}
        />
        <Player
          at={[0.9, 0.06, 13]}
          yaw={-0.1}
          name="Dito"
          look={0}
          animation="Laugh"
          say="Ikuuut 🔥"
          from={1.6}
        />
        <Player
          at={[2.7, 0.06, 12.4]}
          yaw={-0.4}
          name="Sasa"
          look={3}
          animation="UsePhone"
          say="Aku OTW"
          from={2.2}
        />
        <Player at={[4.5, 0.06, 13.4]} yaw={-0.7} name="Bimo" look={4} animation="Drink" />
      </>
    ),
  },
  // --- Mandalika
  mandalika: {
    area: "mandalika",
    clock: 960,
    cam: chase(race, (t) => [-3.4, 1.1, 8.5 - t * 1.4], [1, 0.8, 0], 52),
    extra: <Grid />,
  },
  mandalikaback: {
    area: "mandalika",
    clock: 960,
    cam: chase(race, (t) => [2.2 - t, 2.1, -11], [1, 0.9, 6], 58),
    extra: <Grid />,
  },
  // --- laut
  yacht: {
    area: "city",
    clock: 1035,
    at: [-600, 0.83, -60],
    cam: chase(
      sail,
      (t) => [mix(-13, -9, ease(Math.min(1, t / 4))), mix(3, 5.5, ease(Math.min(1, t / 4))), 15],
      [0, 1.6, 0],
      48,
    ),
    extra: (
      <>
        <SwimmingBeach />
        <FishingSpot />
        <Mover path={sail}>
          <Boat />
        </Mover>
      </>
    ),
  },
  mancing: {
    area: "city",
    clock: 990,
    at: [-564, 1.03, -66],
    cam: pan(
      [-558.4, 2.2, -71.5],
      [-561.7, 1.95, -69],
      [-564.6, 0.9, -68],
      [-564, 1.35, -66.2],
      3,
      50,
    ),
    extra: (
      <>
        <SwimmingBeach />
        <FishingSpot />
        <Angler />
      </>
    ),
  },
  renang: {
    area: "city",
    clock: 720,
    at: [-566, -0.4, -20],
    cam: chase(swim, (t) => [2.2 - t * 0.4, 1.3, 3.4], [0, 0.75, 0], 45),
    extra: (
      <>
        <SwimmingBeach />
        <FishingSpot />
        <Mover path={swim}>
          <Actor look={0} animation="Swim" speed={1.6} />
        </Mover>
      </>
    ),
  },
  // --- rumah dan kampung
  rumah: {
    area: "home",
    clock: 720,
    at: [HOME_ORIGIN[0] + 1.2, 0.83, HOME_ORIGIN[2] + 1.6],
    setup: () => furnish(0),
    cam: (t) => {
      furnish(t);
      return pan(
        [HOME_ORIGIN[0] + 3.6, 2.9, HOME_ORIGIN[2] + 3.9],
        [HOME_ORIGIN[0] + 1.6, 2.7, HOME_ORIGIN[2] + 4.1],
        [HOME_ORIGIN[0] - 1, 0.9, HOME_ORIGIN[2] - 1.6],
        [HOME_ORIGIN[0] - 1, 0.9, HOME_ORIGIN[2] - 1.6],
        2,
        62,
      )(t);
    },
    extra: (
      <group position={[HOME_ORIGIN[0] - 0.4, 0, HOME_ORIGIN[2] + 0.9]} rotation-y={0.5}>
        <Actor animation={wave} />
      </group>
    ),
  },
  kebun: {
    area: "gang",
    clock: 600,
    setup: startFarm,
    cam: (t) => {
      const [x, , z] = yardPosition(useGang.getState().data!, 0, -21);
      return pan([x + 6, 4.2, z + 8], [x + 4, 3.2, z + 6], [x, 0.4, z], [x, 0.4, z], 2, 48)(t);
    },
  },
  // --- olahraga dan Ragunan
  bola: match("gbk", 5, WARM.gbk, [11, 4.6, 0], 46, [0.35, 0.6, 1]),
  basket: match("basketball", 3, WARM.basketball, [4.6, 2.3, 0.5], 56, [0.3, 2, 0.4]),
  padel: match("republic", 2, WARM.republic, [0, 4.4, 15.5], 46, [0, 0.6, 0]),
  gajah: {
    area: "venue",
    clock: 540,
    at: [zoo.x, 0.83, zoo.z],
    cam: pan(
      [zoo.x - 12, 2.4, zoo.z + 9],
      [zoo.x - 14, 2, zoo.z + 6],
      [zoo.x - 31, 1.6, zoo.z],
      [zoo.x - 31, 1.6, zoo.z],
      2,
      40,
    ),
    extra: <VenueScene site={zoo} />,
  },
  harimau: {
    area: "venue",
    clock: 540,
    at: [zoo.x, 0.83, zoo.z],
    cam: pan(
      [zoo.x - 14, 2, zoo.z - 36],
      [zoo.x - 16, 1.7, zoo.z - 38],
      [zoo.x - 31, 0.9, zoo.z - 42],
      [zoo.x - 31, 0.9, zoo.z - 42],
      2,
      36,
    ),
    extra: <VenueScene site={zoo} />,
  },
  // --- petualangan
  gunung: {
    area: "mountain",
    clock: 540,
    at: summit,
    cam: pan(
      [summit[0] + 9, summit[1] + 5, summit[2] + 11],
      [summit[0] + 5, summit[1] + 3, summit[2] + 9],
      [summit[0], summit[1] + 1.4, summit[2]],
      [summit[0], summit[1] + 1.6, summit[2]],
      2,
      50,
    ),
    extra: (
      <group position={[summit[0] + 1.5, summit[1], summit[2] + 3]} rotation-y={0.4}>
        <Actor animation={wave} />
      </group>
    ),
  },
  airterjun: {
    area: "mountain",
    clock: 600,
    cam: pan([978, 27, 196], [982, 28, 184], [986, 26, 135], [986, 27, 135], 2, 50),
  },
  heli: {
    area: "city",
    clock: 1035,
    at: [-120, 0.83, -1320],
    cam: chase(fly, (t) => [mix(11, 7, ease(Math.min(1, t / 2))), 1.6, 13], [0, 1.2, 0], 46),
    extra: (
      <Mover path={fly}>
        <Chopper />
      </Mover>
    ),
  },
  kemah: {
    area: "bromo",
    clock: 1190,
    at: campAt,
    setup: () =>
      useMobility.setState({
        camping: {
          free: "#ef852c",
          rented: [],
          wallet: null,
          list: [
            {
              id: "trailer",
              x: campAt[0],
              z: campAt[2],
              yaw: 0,
              color: "#ef852c",
              mine: true,
              occupied: [...CAMP_SLOTS],
              using: null,
              closingAt: null,
            },
          ],
        },
      } as never),
    cam: pan(
      [campAt[0] + 4.6, campAt[1] + 2, campAt[2] + 11],
      [campAt[0] + 2.6, campAt[1] + 1.7, campAt[2] + 10],
      [campAt[0], campAt[1] + 1, campAt[2] + 2],
      [campAt[0], campAt[1] + 1, campAt[2] + 2],
      2,
      46,
    ),
    extra: (
      <>
        {[-1, 1].map((s) => (
          <group
            key={s}
            position={[campAt[0] + s * 1.6, campAt[1] + 0.3, campAt[2] + 4.25]}
            rotation-y={(-s * Math.PI) / 2}
          >
            <Actor look={s + 1} animation="Sit" />
          </group>
        ))}
      </>
    ),
  },
  // --- keliling kota
  busway: {
    area: "city",
    clock: 960,
    setup: () => useBusService.setState({ synced: true }),
    cam: follow(buses, (t) => [mix(-6, -4.5, t / 2), 2.4, 14], [0, 1.6, 2], 46),
    extra: <CityBusFleet />,
  },
  lrt: {
    area: "city",
    clock: 1050,
    setup: () => useBusService.setState({ synced: true }),
    cam: follow(trains, (t) => [mix(4.5, 3.5, t / 2), 5, 40 - t], [0, 1.4, 10], 40),
    extra: <CityBusFleet />,
  },
  pasar: {
    area: "city",
    clock: 1080,
    at: [101, 0.83, 2],
    cam: pan([117, 2.6, 7.4], [111, 2.2, 7.2], [97, 1.3, 6.6], [97, 1.3, 6.6], 2, 50),
    extra: (
      <>
        <PasarScene />
        <Player at={[104.6, 0.06, 5.6]} name="Alya" look={5} yaw={0.9} animation="Talk" />
        <Player at={[107, 0.06, 8.4]} name="Bimo" look={4} yaw={1.2} animation="Drink" />
      </>
    ),
  },
  "car-sport": garage("sport", "#1847b8", 0.5),
  "car-supra": garage("cung-supra", "#e8590c", 2.3),
  "car-rx7": garage("cung-rx7", "#c61f2b", 0.5),
  "car-velocity": garage("cung-velocity", "#75d922", 2.5),
  "car-raptor": garage("cung-raptor", "#e8590c", 0.6),
  "car-m4": garage("cung-m4-csl", "#f1c40f", 0.5),
  "car-angkot": garage("angkot", "#318879", 0.6),
  "car-bajaj": garage("bajaj", "#2c6fc9", 0.6),
};

const query = new URLSearchParams(location.search);
const shot = SHOTS[query.get("shot") ?? "monas"]!;
// ?cam=x,y,z,tx,ty,tz,fov scouts a new angle without editing the shot.
const scout = query.get("cam")?.split(",").map(Number);
useSceneTime.setState({ ...describeTime(shot.clock), mode: "FIXED_TIME" });
shot.setup?.();
const first = shot.cam(0)[0];
useGame.setState({ overlay: "none", playerPos: shot.at ?? first, pendingTeleport: null });
if (shot.area === "club") {
  useClub.setState({ inside: true });
  useWorldEditor.setState({ targets: DEFAULT_CLUB_TARGETS, loaded: true });
}

/** Portrait video: how much wider the lens opens so the subject still fits the narrow frame. */
const TALL: Record<string, number> = {
  social: 2.15,
  yacht: 1.75,
  mandalika: 1.35,
  mandalikaback: 1.35,
  club: 1.4,
  heli: 1.45,
  rumah: 1.2,
  lrt: 1.5,
  busway: 1.35,
  gunung: 1.4,
  airterjun: 1.2,
  kemah: 1.75,
  basket: 1.25,
  bola: 1.3,
  padel: 1.5,
  bromofront: 1.9,
  bromo: 2.2,
  gajah: 1.7,
  harimau: 1.7,
  nightfront: 1.65,
  mancing: 1.4,
  night: 1.4,
};
const name = query.get("shot") ?? "monas";
const widen =
  innerHeight > innerWidth ? (TALL[name] ?? (name.startsWith("car-") ? 2.15 : 1.15)) : 1;

function Director() {
  useFrame(({ camera, gl }) => {
    const [eye, target, fov = 50] = scout
      ? ([scout.slice(0, 3), scout.slice(3, 6), scout[6]] as unknown as View)
      : shot.cam(T());
    camera.position.set(...eye);
    (camera as PerspectiveCamera).fov = fov * widen;
    // Portrait titles sit low, so lift the subject above them (Monas needs the headroom).
    if (widen > 1 && name !== "monas")
      (camera as PerspectiveCamera).setViewOffset(
        innerWidth,
        innerHeight,
        0,
        innerHeight * 0.13,
        innerWidth,
        innerHeight,
      );
    camera.updateProjectionMatrix();
    camera.lookAt(...target);
    if (shot.area === "bromo") useGame.setState({ playerPos: eye });
    w.drawCalls = gl.info.render.calls;
    w.ready = (w.ready ?? 0) + 1;
  });
  return null;
}
const outdoors = ["city", "bromo", "mandalika", "mountain", "venue", "gang"].includes(shot.area);
const far = { city: 900, bromo: 28500, mandalika: 4400, mountain: 900 }[shot.area as string] ?? 300;
const fog = ({
  mandalika: ["#b9d8ef", 1250, 3350],
  home: ["#1a232b", 40, 160],
  bromo: ["#b8d5e8", 1000, 21200],
  club: ["#141120", 40, 120],
  studio: ["#0b1230", 14, 46],
}[shot.area as string] ?? ["#b9d8ef", 260, 880]) as [string, number, number];
createRoot(document.getElementById("root")!).render(
  <Canvas
    shadows
    dpr={1}
    gl={{ preserveDrawingBuffer: true, antialias: true }}
    camera={{ fov: 50, near: 0.1, far }}
  >
    <color attach="background" args={[fog[0]]} />
    {/* The night sky owns its own horizon colour. */}
    <fog attach="fog" args={fog} />
    {outdoors && (
      <>
        <SceneEnvironment outdoor />
        <SkyEnvironment />
      </>
    )}
    <Environment>
      <Lightformer intensity={1.6} position={[0, 12, 0]} scale={[24, 24, 1]} />
      {shot.area === "studio" && (
        <Lightformer
          intensity={1.4}
          position={[-10, 3, 4]}
          rotation-y={Math.PI / 2}
          scale={[14, 2, 1]}
          color="#7fd4ff"
        />
      )}
    </Environment>
    <Suspense fallback={null}>
      <Physics>
        {shot.area === "city" && (
          <>
            <OutdoorNeighborhood />
            <TokoCung />
            <VenueFronts />
            <ClubFacade />
          </>
        )}
        {shot.area === "bromo" && <BromoScene />}
        {shot.area === "mandalika" && <MandalikaScene />}
        {shot.area === "mountain" && <MountainScene />}
        {shot.area === "gang" && <GangScene />}
        {shot.area === "home" && (
          <>
            <ambientLight intensity={0.65} />
            <hemisphereLight args={["#fff9ec", "#978576", 0.95]} />
            <directionalLight position={[6, 15, 4]} intensity={1.8} color="#fff3de" />
            <HomeScene />
          </>
        )}
        {shot.area === "club" && (
          <>
            <ambientLight intensity={0.75} />
            <ClubScene />
          </>
        )}
        {shot.area === "studio" && (
          <>
            <hemisphereLight args={["#eff7ff", "#26407a", 1.6]} />
            <directionalLight
              position={[4, 8, 6]}
              intensity={3}
              castShadow
              shadow-mapSize-width={2048}
              shadow-mapSize-height={2048}
              shadow-normalBias={0.02}
            />
            <directionalLight position={[-6, 3, -6]} intensity={1.6} color="#35c4ff" />
            <mesh rotation-x={-Math.PI / 2} position-y={-0.015} receiveShadow>
              <circleGeometry args={[60, 64]} />
              <meshStandardMaterial color="#16235a" roughness={0.7} />
            </mesh>
            <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
              <ringGeometry args={[3.3, 3.42, 96]} />
              <meshBasicMaterial color="#ffd21f" toneMapped={false} />
            </mesh>
          </>
        )}
        {shot.extra}
      </Physics>
    </Suspense>
    <VehicleLightPool />
    <Director />
  </Canvas>,
);
