/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, useRapier, type RapierRigidBody } from "@react-three/rapier";
import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGame } from "@/state/game-store";
import { mobilityNow } from "@/game/mobility/store";
import { LodAvatar } from "@/game/npc/LodAvatar";
import { SpeechBubble } from "@/game/net/PlayerChatBubble";
import { renderedVehicles } from "@/game/vehicles/runtime";
import type { RiderAction } from "@/game/avatar/body-pose";
import { PersonCollider } from "@/game/physics/PersonCollider";
import { useNpcImpact } from "@/game/traffic/useNpcImpact";
import { fixture, registerFixtures } from "@/game/world/roadside";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { LOW_QUALITY } from "@/game/engine/quality";
import { strandedAt } from "./actions";
import {
  besideRoad,
  cowAt,
  eventAt,
  HERD,
  mayPass,
  reach,
  sites,
  stopLine,
  type RoadEvent,
} from "./events";
import { hazards, stalls, workshops, type Hazard, type RoadStall, type Workshop } from "./places";
import { boxAt, handover, handoverPose } from "./handover";
import { Cones, type ConeSpot } from "./Cones";
import { Landslide } from "./Landslide";
import { askMechanic, say, workLine } from "./mechanic-talk";
import { createMechanic, stepMechanic, tyrePose, TYRE_SECONDS, type Mechanic } from "./tyre-work";
import { eventKey, readRoadside, useRoadside } from "./store";

type Piece = [T.BufferGeometry, string, [number, number, number], [number, number, number]?];
/** Small painted props in one draw call. */
function build(pieces: Piece[]) {
  const parts = pieces.map(([geometry, color, p, r = [0, 0, 0]]) => {
    const g = (geometry.index ? geometry.toNonIndexed() : geometry)
      .clone()
      .applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...r)).setPosition(...p));
    const c = new T.Color(color);
    const n = g.getAttribute("position").count;
    g.setAttribute(
      "color",
      new T.BufferAttribute(
        new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]!),
        3,
      ),
    );
    return g;
  });
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  pieces.forEach(([g]) => g.dispose());
  return merged;
}
const box = (x: number, y: number, z: number) => new T.BoxGeometry(x, y, z);
const tube = (a: number, b: number, h: number, n = 12) => new T.CylinderGeometry(a, b, h, n);
const ball = (r: number, x = 1, y = 1, z = 1) => new T.SphereGeometry(r, 12, 9).scale(x, y, z);
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

const cone = (x: number, z: number): Piece[] => [
  [tube(0.035, 0.19, 0.66), "#ef6a24", [x, 0.37, z]],
  [tube(0.09, 0.13, 0.13), "#f6f3ea", [x, 0.43, z]],
  [box(0.46, 0.05, 0.46), "#2b2b2d", [x, 0.03, z]],
];
/** Yellow diamond on a post, as on Indonesian roads. */
const warning = (x: number, z: number): Piece[] => [
  [tube(0.04, 0.04, 2), "#c9ced0", [x, 1, z]],
  [box(0.78, 0.78, 0.04), "#22252a", [x, 2.15, z], [0, 0, Math.PI / 4]],
  [box(0.7, 0.7, 0.05), "#f7c52d", [x, 2.15, z], [0, 0, Math.PI / 4]],
  [box(0.1, 0.34, 0.07), "#22252a", [x, 2.22, z]],
  [box(0.1, 0.1, 0.07), "#22252a", [x, 1.96, z]],
];

function label(text: string, back: string, ink: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.fillStyle = back;
  c.fillRect(0, 0, 512, 128);
  c.strokeStyle = ink;
  c.lineWidth = 8;
  c.strokeRect(10, 10, 492, 108);
  c.fillStyle = ink;
  c.font = "900 72px Arial, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, 256, 68, 460);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/* Placed at the kiosk: +z faces the road. */
const kiosk = () =>
  build([
    ...[-1.9, 1.9].flatMap((x): Piece[] => [
      [tube(0.05, 0.05, 2.5), "#8a6a48", [x, 1.25, -1.1]],
      [tube(0.05, 0.05, 2.25), "#8a6a48", [x, 1.12, 1.2]],
    ]),
    [box(4.2, 0.05, 2.8), "#2f6fb0", [0, 2.42, 0.05], [0.11, 0, 0]],
    [box(3.9, 1.5, 0.06), "#b7a98c", [0, 0.95, -1.12]],
    // Stacked and hanging tyres.
    ...[0, 1, 2, 3].map((i): Piece => [
      new T.TorusGeometry(0.27, 0.095, 8, 18),
      "#26272a",
      [1.45, 0.12 + i * 0.18, 0.5],
      [Math.PI / 2, 0, 0],
    ]),
    ...[-1.2, -0.5, 0.2].map((x): Piece => [
      new T.TorusGeometry(0.28, 0.07, 8, 18),
      "#2c2d30",
      [x, 1.25, -1.03],
    ]),
    // Compressor on two wheels, with its motor and hose.
    [tube(0.2, 0.2, 0.95), "#d8402f", [-1.25, 0.42, 0.35], [0, 0, Math.PI / 2]],
    [box(0.34, 0.26, 0.26), "#34373b", [-1.25, 0.74, 0.35]],
    [tube(0.12, 0.12, 0.05), "#202124", [-1.62, 0.14, 0.58], [Math.PI / 2, 0, 0]],
    [new T.TorusGeometry(0.22, 0.02, 6, 20), "#e7a92c", [-0.7, 0.05, 0.75], [Math.PI / 2, 0, 0]],
    // Water basin for finding the leak, and a stool.
    [tube(0.3, 0.24, 0.18), "#3f8bc2", [0.55, 0.1, 0.9]],
    [tube(0.25, 0.25, 0.02), "#a7d3e0", [0.55, 0.17, 0.9]],
    [box(0.34, 0.06, 0.34), "#cf5a33", [-0.15, 0.34, 0.2]],
    [box(0.28, 0.32, 0.28), "#b04a29", [-0.15, 0.17, 0.2]],
  ]);

const nails = () =>
  build([
    [box(1.35, 0.045, 0.17), "#b98a55", [0, 0.03, -0.2], [0, 0.34, 0]],
    [box(1.1, 0.045, 0.15), "#a3743f", [0.08, 0.06, 0.16], [0, -0.42, 0.02]],
    ...Array.from({ length: 11 }, (_, i): Piece => {
      const x = -0.55 + (i % 6) * 0.22,
        z = i < 6 ? -0.2 - x * 0.35 : 0.16 + x * 0.44;
      return [tube(0.006, 0.013, 0.11, 5), "#dfe4e6", [x, 0.11, z], [0.2 * Math.sin(i), 0, 0.2]];
    }),
  ]);
const pothole = () => {
  const rim = Array.from({ length: 15 }, (_, i): Piece => {
    const a = (i / 15) * Math.PI * 2;
    return [
      new T.DodecahedronGeometry(0.06 + 0.035 * ((i * 7) % 3), 0),
      i % 2 ? "#6d6a63" : "#8b857a",
      [0.66 * Math.cos(a), 0.01, 0.56 * Math.sin(a)],
    ];
  });
  const disc = (r: number, color: string, y: number): Piece => [
    new T.CircleGeometry(r, 18).scale(1.15, 0.95, 1),
    color,
    [0, y, 0],
    [-Math.PI / 2, 0, 0],
  ];
  return build([disc(0.7, "#5b5246", 0.02), disc(0.55, "#1d1a17", 0.032), ...rim]);
};
/** Locals plant a branch in the hole so that riders see it in time. */
const BRANCH: ConeSpot[] = [[0.02, -0.42]];
const branch = () => {
  return build([
    [tube(0.018, 0.03, 1.5, 6), "#6f4d2e", [0.08, 0.72, 0], [0.12, 0, 0.1]],
    ...Array.from({ length: 16 }, (_, i): Piece => {
      const a = i * 2.4,
        r = 0.1 + 0.16 * Math.abs(Math.sin(i * 1.9));
      return [
        new T.OctahedronGeometry(0.13).scale(1, 0.32, 0.6),
        i % 3 ? "#5f8f3c" : "#416d2c",
        [0.03 + r * Math.cos(a), 0.8 + i * 0.045, 0.07 + r * Math.sin(a)],
        [0.5 * Math.sin(a), -a, 0.5],
      ];
    }),
  ]);
};

const cow = (coat: string, patch: string) =>
  build([
    [ball(0.5, 0.62, 0.66, 1.28), coat, [0, 1.02, -0.05]],
    [ball(0.4, 0.66, 0.72, 0.9), coat, [0, 1.06, 0.48]],
    [ball(0.3, 1.02, 0.7, 1), patch, [0.07, 1.14, -0.35]],
    [ball(0.27, 0.64, 0.84, 1), coat, [0, 1.3, 0.82], [-0.5, 0, 0]],
    [ball(0.2, 0.8, 0.84, 1.45), coat, [0, 1.42, 1.1], [0.42, 0, 0]],
    [ball(0.12, 0.95, 0.8, 1), "#d9b7a0", [0, 1.31, 1.35]],
    ...[-1, 1].flatMap((s): Piece[] => [
      [ball(0.1, 1.5, 0.5, 0.8), patch, [0.24 * s, 1.5, 0.98]],
      [tube(0.008, 0.035, 0.2, 7), "#e8dcc0", [0.13 * s, 1.63, 1], [0, 0, -0.5 * s]],
      [ball(0.025), "#171311", [0.14 * s, 1.47, 1.19]],
    ]),
    [ball(0.13, 1, 0.8, 1), "#dba593", [0, 0.7, -0.36]],
    [tube(0.022, 0.03, 0.75, 6), coat, [0, 0.86, -0.72], [0.14, 0, 0]],
    [ball(0.07, 0.8, 1.4, 0.8), "#3a2b22", [0, 0.48, -0.78]],
  ]);
const leg = (coat: string) =>
  build([
    [tube(0.085, 0.055, 0.66, 8), coat, [0, -0.33, 0]],
    [tube(0.065, 0.07, 0.1, 8), "#2b231e", [0, -0.69, 0]],
  ]);
const coats = [
  ["#8b5330", "#a86a40"],
  ["#eee7da", "#3c332d"],
  ["#5f3d28", "#794f33"],
] as const;

/** Mount-once geometry. Small enough to keep for the session. */
let kit: ReturnType<typeof makeKit> | undefined;
function makeKit() {
  return {
    kiosk: kiosk(),
    paku: nails(),
    lubang: pothole(),
    branch: branch(),
    cows: coats.map(([a, b]) => ({ body: cow(a, b), leg: leg(a) })),
    cone: build(cone(0, 0)),
    tape: tape(),
    warning: build(warning(0, 0)),
    parcel: build([
      [box(0.34, 0.24, 0.26), "#be9564", [0, 0, 0]],
      [box(0.07, 0.246, 0.266), "#e8d6a8", [0, 0, 0]],
    ]),
    board: new T.MeshStandardMaterial({
      map: label("TAMBAL BAN", "#f7c52d", "#1d2733"),
      roughness: 0.7,
      side: T.DoubleSide,
    }),
  };
}
const shapes = () => (kit ??= makeKit());

function Person({
  avatar,
  at,
  yaw,
  pose = "Idle",
  act,
  children,
}: {
  avatar: string;
  at: [number, number, number];
  yaw: number;
  pose?: AvatarAnimation;
  /** Moves the person before each frame. The result replaces the walk or idle pose. */
  act?: (
    shell: T.Group,
    animation: { current: AvatarAnimation | undefined },
    dt: number,
    speed: { current: number },
  ) => RiderAction | undefined;
  /** Held things fall over with the person. */
  children?: ReactNode;
}) {
  const shell = useRef<T.Group>(null),
    body = useRef<T.Group>(null);
  // The collider and the knock work in world space, whatever the incident group is turned to.
  const world = useRef<T.Group>(null);
  world.current ??= new T.Group();
  const id = "jalan-" + useId();
  const { knocked } = useNpcImpact(id, world, body, true);
  const acting = useRef<RiderAction | undefined>(undefined);
  const bodyAction = useCallback(() => acting.current, []);
  useFrame((_, dt) => {
    const g = world.current!;
    if (act && shell.current)
      acting.current = knocked
        ? undefined
        : act(shell.current, animation, Math.min(dt, 0.1), speed);
    shell.current?.getWorldPosition(g.position);
    shell.current?.getWorldQuaternion(g.quaternion);
    g.rotation.setFromQuaternion(g.quaternion, "YXZ");
  }, -1);
  const speed = useRef(0);
  const animation = useRef<AvatarAnimation | undefined>(pose);
  return (
    <>
      <group ref={shell} position={at} rotation={[0, yaw, 0]}>
        <group ref={body}>
          <LodAvatar
            avatarId={avatar}
            speed={speed}
            animation={animation}
            groundToWorld={false}
            bodyAction={bodyAction}
          />
          {children}
        </group>
      </group>
      <PersonCollider target={world} npcId={id} disabled={knocked} />
    </>
  );
}

/** Turns to the player while a parcel changes hands, and waves after receiving one. */
function Keeper({ stall }: { stall: RoadStall }) {
  const wave = useRef(0);
  const act: ComponentProps<typeof Person>["act"] = (shell, animation, dt) => {
    const now = performance.now();
    const running = handover();
    const h = running?.stall === stall.id ? running : undefined;
    if (h) wave.current = now + (h.give ? 1500 : 400);
    const busy = now < wave.current;
    const face = h
      ? Math.atan2(h.player[0] - h.keeper[0], h.player[2] - h.keeper[2])
      : busy
        ? shell.rotation.y
        : stall.yaw;
    const turn = face - shell.rotation.y;
    shell.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt));
    animation.current = busy && !h ? "Wave" : "Idle";
    return h && handoverPose(h, "keeper");
  };
  return (
    <Person
      avatar={
        ["npc-bu-sri", "npc-mang-udin", "npc-hijab-b", "npc-pak-darman"][Math.round(stall.at) % 4]!
      }
      at={stall.keeper}
      yaw={stall.yaw}
      act={act}
    />
  );
}

/** The parcel while it changes hands. */
function HandoverBox() {
  const ref = useRef<T.Mesh>(null);
  useFrame(() => {
    const h = handover(),
      mesh = ref.current!;
    mesh.visible = !!h;
    if (!h) return;
    const { at, turn, size } = boxAt(h);
    mesh.position.set(...at);
    mesh.rotation.set(
      turn,
      Math.atan2(h.player[0] - h.keeper[0], h.player[2] - h.keeper[2]),
      0,
      "YXZ",
    );
    mesh.scale.setScalar(Math.max(0.001, size));
  });
  return <mesh ref={ref} geometry={shapes().parcel} material={paint} visible={false} castShadow />;
}

function TyreShop({ shop }: { shop: Workshop }) {
  const { kiosk, board } = shapes();
  const text = useRoadside((s) => (s.chat?.shop === shop.id ? s.chat.text : null));
  const start = useMemo<[number, number, number]>(
    () => [
      shop.p[0] + 0.25 * Math.cos(shop.yaw) + 0.35 * Math.sin(shop.yaw),
      shop.p[1] + 0.03,
      shop.p[2] - 0.25 * Math.sin(shop.yaw) + 0.35 * Math.cos(shop.yaw),
    ],
    [shop],
  );
  const mechanic = useRef<Mechanic | null>(null);
  mechanic.current ??= createMechanic(start[0], start[2], shop.yaw);
  const { world, rapier } = useRapier();
  const feet = useRef(start[1]);
  const nextTalk = useRef(0);
  const lastJob = useRef<unknown>(undefined);
  useEffect(
    () => () => {
      // Out of sight, the repair is simply done.
      if (useRoadside.getState().service?.shop === shop.id) useRoadside.setState({ service: null });
    },
    [shop],
  );
  const act: ComponentProps<typeof Person>["act"] = (shell, animation, dt, speed) => {
    const m = mechanic.current!,
      now = performance.now();
    const { service, chat } = useRoadside.getState();
    const job = service?.shop === shop.id ? service : undefined;
    if (job && job !== lastJob.current) {
      // Paid again before he got home from the previous vehicle.
      m.tyre = m.worked = 0;
      m.path = undefined;
    }
    lastJob.current = job;
    const at = job && renderedVehicles.get(job.id);
    const gone = !!job && (!at || Math.hypot(at.x - job.pose.x, at.z - job.pose.z) > 1.5);
    const before = m.tyre;
    const done = stepMechanic(m, dt, job && { ...job, gone });
    if (chat?.shop === shop.id && now > chat.until) useRoadside.setState({ chat: null });
    if (job) {
      if (m.hub) {
        const line = workLine(m.tyre, m.worked / TYRE_SECONDS);
        if (chat?.text !== line) say(shop.id, line, 3);
      } else if (before !== m.tyre && m.tyre === job.tyres.length)
        say(shop.id, "Beres! Hati-hati di jalan, ya.", 5);
      if (done) {
        useRoadside.setState({ service: null });
        m.tyre = 0;
        m.path = undefined;
      }
      nextTalk.current = now + 12000;
    } else if (now > nextTalk.current) {
      const [x, , z] = useGame.getState().playerPos;
      if (nextTalk.current && Math.hypot(x - m.x, z - m.z) < 14) askMechanic(shop.id);
      nextTalk.current = now + 9000 + Math.random() * 9000;
    }
    // He walks over soil, kerb and a sloping road: stand on what is really there.
    const top = feet.current + 0.9;
    const floor = world.castRay(
      new rapier.Ray({ x: m.x, y: top, z: m.z }, { x: 0, y: -1, z: 0 }),
      3,
      false,
      rapier.QueryFilterFlags.ONLY_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    if (floor) feet.current += (top - floor.timeOfImpact - feet.current) * (1 - Math.exp(-14 * dt));
    const y = feet.current;
    speed.current = m.speed;
    shell.position.set(m.x, y, m.z);
    shell.rotation.y = m.yaw;
    animation.current = m.speed ? "Walk" : "Idle";
    return (
      m.hub &&
      tyrePose(
        [m.hub[0], m.hub[1] - job!.pose.y + y, m.hub[2]],
        m,
        y,
        now / 1000,
        Math.min(1, m.worked * 3, (TYRE_SECONDS - m.worked) * 3),
      )
    );
  };
  return (
    <>
      <Person avatar="npc-bang-jali" at={start} yaw={shop.yaw} act={act}>
        {text && (
          <SpeechBubble key={text} senderId={`tambal-${shop.id}`} text={text} height={2.1} />
        )}
      </Person>
      <group name="TambalBan" position={shop.p} rotation={[0, shop.yaw, 0]}>
        <mesh geometry={kiosk} material={paint} castShadow receiveShadow />
        <mesh material={board} position={[0, 2.42, 1.56]}>
          <planeGeometry args={[2.9, 0.68]} />
        </mesh>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[2, 1.2, 0.08]} position={[0, 1.2, -1.12]} />
          <CuboidCollider args={[0.38, 0.4, 0.38]} position={[1.45, 0.4, 0.5]} />
          <CuboidCollider args={[0.55, 0.45, 0.28]} position={[-1.25, 0.45, 0.35]} />
        </RigidBody>
      </group>
    </>
  );
}

function Cow({ n, event }: { n: number; event: RoadEvent }) {
  const root = useRef<T.Group>(null),
    body = useRef<RapierRigidBody>(null);
  const legs = useRef<(T.Mesh | null)[]>([]);
  const { cows } = shapes();
  const look = cows[(n * 2 + event.site.id) % cows.length]!;
  useFrame(() => {
    const g = root.current,
      rb = body.current;
    if (!g) return;
    const now = mobilityNow() / 1000;
    const { lateral, along, way, moving } = cowAt(n, now);
    const { p, yaw } = event.site;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const x = p[0] + lateral * cos + along * sin,
      z = p[2] - lateral * sin + along * cos,
      y = p[1] + along * event.site.grade - (Math.abs(lateral) > 5.3 ? 0.14 : 0);
    g.position.set(x, y + (moving ? 0.02 * Math.abs(Math.sin(now * 5 + n)) : 0), z);
    g.rotation.y = yaw + (way * Math.PI) / 2;
    legs.current.forEach((m, i) => {
      if (m) m.rotation.x = moving ? 0.42 * Math.sin(now * 5 + n + (i % 3 ? Math.PI : 0)) : 0;
    });
    if (!rb?.isValid()) return;
    const q = { x: 0, y: Math.sin(g.rotation.y / 2), z: 0, w: Math.cos(g.rotation.y / 2) };
    if (rb.translation().y < -400) {
      // First frame: place it, a sweep from below would hit like a cannonball.
      rb.setTranslation({ x, y, z }, true);
      rb.setRotation(q, true);
      return;
    }
    rb.setNextKinematicTranslation({ x, y, z });
    rb.setNextKinematicRotation(q);
  });
  return (
    <>
      <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[0, -500, 0]}>
        <CuboidCollider args={[0.33, 0.7, 0.85]} position={[0, 0.85, 0.1]} />
      </RigidBody>
      <group ref={root}>
        <mesh geometry={look.body} material={paint} castShadow />
        {[
          [-0.19, 0.45],
          [0.19, 0.45],
          [-0.19, -0.45],
          [0.19, -0.45],
        ].map(([x, z], i) => (
          <mesh
            key={i}
            ref={(m) => {
              legs.current[i] = m;
            }}
            geometry={look.leg}
            material={paint}
            position={[x!, 0.74, z!]}
          />
        ))}
      </group>
    </>
  );
}

/** A flagman turns the lollipop sign with the same clock that releases the queue. */
function Flagman({ event, direction }: { event: RoadEvent; direction: 1 | -1 }) {
  const post = besideRoad(event.site, -direction * (stopLine(event.kind) - 3), direction * 5.6);
  const [go, turn] = useState(false);
  const scan = useRef(0);
  const faces = useMemo(
    () => [label("STOP", "#c9302c", "#ffffff"), label("JALAN", "#1f8a4c", "#ffffff")],
    [],
  );
  useEffect(() => () => faces.forEach((f) => f.dispose()), [faces]);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < scan.current) return;
    scan.current = clock.elapsedTime + 0.3;
    const open = mayPass(event, direction, mobilityNow() / 1000);
    if (open !== go) turn(open);
  });
  return (
    <group
      position={[post.x, post.y - 0.03, post.z]}
      rotation={[0, post.yaw + (direction > 0 ? Math.PI : 0), 0]}
    >
      <Person avatar={direction > 0 ? "npc-tukang" : "npc-damkar"} at={[0, -0.02, 0]} yaw={0}>
        <mesh position={[0.5, 0.95, 0.12]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.95, 8]} />
          <meshStandardMaterial color="#d8dcdd" />
        </mesh>
        <mesh position={[0.5, 2.12, 0.15]}>
          <boxGeometry args={[1.3, 0.5, 0.03]} />
          <meshStandardMaterial map={faces[go ? 1 : 0]!} roughness={0.7} />
        </mesh>
      </Person>
    </group>
  );
}

/** One piece of warning tape sagging between two cones 4 m apart. */
const tape = () =>
  build(
    Array.from({ length: 10 }, (_, i): Piece => {
      const t = (i + 0.5) / 10;
      return [
        box(0.012, 0.09, 0.402),
        i % 2 ? "#1d1d1f" : "#f4c81f",
        [0, 0.64 - 0.5 * t * (1 - t), 4 * t],
        [(0.5 * (1 - 2 * t)) / 4, 0, 0],
      ];
    }),
  );
/** Cones with warning tape along the centre line. */
function Barrier({ side }: { side: number }) {
  const { cone, tape } = shapes();
  const spots = useMemo(
    () => Array.from({ length: 7 }, (_, i): ConeSpot => [side * 0.55, 4 * i - 12]),
    [side],
  );
  return <Cones spots={spots} cone={cone} tape={tape} material={paint} />;
}

function Stranded({ event }: { event: RoadEvent }) {
  const { side, p, yaw } = event.site;
  const { cone } = shapes();
  const at = strandedAt(event);
  const spots = useMemo(() => [-7, -4].map((z): ConeSpot => [side * 2.6, side * z]), [side]);
  return (
    <>
      <group position={[side * 3.1, 0, 0]} rotation={[0, side > 0 ? 0 : Math.PI, -0.09]}>
        <VehicleModel kind="motorcycle" color="#2f6fb0" lightsEnabled={false} />
      </group>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.35, 0.6, 0.95]} position={[side * 3.1, 0.6, 0]} />
      </RigidBody>
      <Cones spots={spots} cone={cone} material={paint} />
      <Person
        avatar="npc-pedestrian-1"
        at={[
          (at.x - p[0]) * Math.cos(yaw) - (at.z - p[2]) * Math.sin(yaw),
          -0.03,
          (at.x - p[0]) * Math.sin(yaw) + (at.z - p[2]) * Math.cos(yaw),
        ]}
        yaw={(-side * Math.PI) / 2}
        pose="Wave"
      />
    </>
  );
}

const intro = {
  sapi: "Ada sapi menyeberang di depan. Pelan-pelan, ya!",
  longsor: "Longsor di depan, jalan buka-tutup. Ikuti petugas.",
  mogok: "Ada motor mogok di depan. Kamu bisa menolong pengendaranya.",
};
function Incident({ event }: { event: RoadEvent }) {
  const { site, kind } = event;
  const { warning } = shapes();
  const posts = useMemo(
    () =>
      ([1, -1] as const).map((d) => {
        const { x, y, z, yaw } = besideRoad(site, -d * (reach[kind] + 62), d * 6.5);
        return { p: [x, y - 0.12, z] as const, yaw: yaw + (d > 0 ? Math.PI : 0) };
      }),
    [site, kind],
  );
  useEffect(
    () =>
      registerFixtures(posts.map(({ p }) => ({ ...fixture("lamp", ...p, 0.06), rooted: true }))),
    [posts],
  );
  const told = useRef(false);
  useFrame(() => {
    if (told.current) return;
    const [x, , z] = useGame.getState().playerPos;
    if (Math.hypot(site.p[0] - x, site.p[2] - z) > 150) return;
    told.current = true;
    useGame.getState().setToast(intro[kind]);
  });
  return (
    <>
      <group
        name={"Kejadian-" + kind}
        position={site.p}
        rotation={[-Math.atan(site.grade), site.yaw, 0, "YXZ"]}
      >
        {kind === "longsor" && <Barrier side={site.side} />}
        {kind === "mogok" && <Stranded event={event} />}
        {kind === "sapi" && (
          <Person avatar="npc-mang-udin" at={[7.6, -0.12, -3.4]} yaw={-Math.PI / 2} />
        )}
      </group>
      {posts.map(({ p, yaw }, i) => (
        <mesh key={i} geometry={warning} material={paint} position={p} rotation={[0, yaw, 0]} />
      ))}
      {kind === "longsor" && <Landslide site={site} />}
      {kind === "longsor" &&
        ([1, -1] as const).map((d) => <Flagman key={d} event={event} direction={d} />)}
      {kind === "sapi" &&
        Array.from({ length: HERD }, (_, n) => <Cow key={n} n={n} event={event} />)}
    </>
  );
}

function RoadHazard({ hazard: h }: { hazard: Hazard }) {
  const pieces = shapes();
  return (
    <group position={h.p} rotation={[0, h.yaw, 0]}>
      <mesh name={"Bahaya-" + h.kind} geometry={pieces[h.kind]} material={paint} castShadow />
      {h.kind === "lubang" && <Cones spots={BRANCH} cone={pieces.branch} material={paint} />}
    </group>
  );
}

/** Keepers, tambal ban stands, hazards and incidents near the player. */
export function RoadLife({ x, z }: { x: number; z: number }) {
  const close = (p: readonly number[], r: number) => Math.hypot(p[0]! - x, p[2]! - z) < r;
  const [events, show] = useState<RoadEvent[]>([]);
  const helped = useRoadside((s) => s.helped);
  const scan = useRef(0);
  useEffect(readRoadside, []);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < scan.current) return;
    scan.current = clock.elapsedTime + 0.7;
    const [px, , pz] = useGame.getState().playerPos;
    const seconds = mobilityNow() / 1000;
    const next = sites.flatMap((site) =>
      Math.hypot(site.p[0] - px, site.p[2] - pz) < 330 ? (eventAt(site, seconds) ?? []) : [],
    );
    if (next.map(eventKey).join() !== events.map(eventKey).join()) show(next);
  });
  return (
    <Suspense fallback={null}>
      {stalls
        .filter((s) => close(s.p, LOW_QUALITY ? 70 : 105))
        .map((s) => (
          <Keeper key={s.id} stall={s} />
        ))}
      <HandoverBox />
      {workshops
        .filter((w) => close(w.p, 190))
        .map((w) => (
          <TyreShop key={w.id} shop={w} />
        ))}
      {hazards
        .filter((h) => close(h.p, 190))
        .map((h) => (
          <RoadHazard key={h.id} hazard={h} />
        ))}
      {events
        .filter((e) => !helped.includes(eventKey(e)))
        .map((e) => (
          <Incident key={eventKey(e)} event={e} />
        ))}
    </Suspense>
  );
}
