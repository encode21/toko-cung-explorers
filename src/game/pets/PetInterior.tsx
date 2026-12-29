/** @jsxImportSource @/game/jsx */
import { useRef, useMemo, useEffect, Suspense } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, CuboidCollider, CylinderCollider } from "@react-three/rapier";
import { Pieces } from "./pieces";
import { companionRig, worldPetRig } from "./companion";
import { eggShell } from "./egg";
import { Sign, Structure } from "./PetFacade";
import { CAT_WORLD_SCALE, isCat } from "./catCoats";
import type { PetKind } from "./model";
import {
  eggX,
  PET_CENTER,
  PET_RADIUS,
  PET_CEILING,
  frontWidth,
  railDepth,
  railLength,
  sectorAngle,
  shopAngle,
  zones,
  zoneDepth,
  type PetZone,
} from "./layout";
import {
  CanvasTexture,
  MathUtils,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Group,
} from "three";
import { reducedMotion } from "../vehicles/visual";
import type { AvatarAnimation } from "../avatar/avatar-source";
import { LodAvatar } from "../npc/LodAvatar";
import { NpcLabel } from "../world/NpcLabel";
import { useGame } from "@/state/game-store";
import { OptionalAsset } from "../engine/OptionalAsset";
import { PetExit } from "./PetExit";
import { FoodPouches } from "./FoodPouches";
import { safariGarden } from "./pet-plants";
import { boutique, sampleModels } from "./shop-display";
import { catTree, habitatBase, nilaSpot, puppyPark, safariSpots } from "./pet-habitats";

const cream = "#fff3de",
  honey = "#ffb750",
  jade = "#167977",
  wood = "#c88a58",
  chocolate = "#774231",
  blue = "#72dbec",
  pi = Math.PI;
function atrium() {
  const b = new Pieces();
  b.tube("#fcf0dd", [0, -0.1, 0], PET_RADIUS + 0.3, PET_RADIUS + 0.3, 0.2, [0, 0, 0], 96);
  b.tube("#d8a794", [0, 0.003, 0], 6.78, 6.78, 0.006, [0, 0, 0], 96);
  b.ring("#98778a", [0, 0.008, 0], 6.79, 0.067);
  b.ring(cream, [0, 0.01, 0], 6.58, 0.027);
  b.ring(honey, [0, 0.011, 0], 2.71, 0.041);
  for (let j = 0; j < 48; j++) {
    const a = (j * pi) / 24,
      x = Math.sin(a),
      z = Math.cos(a);
    b.box(
      j < 3 || j > 45 ? cream : j % 2 ? "#cc976a" : "#d4a577",
      [PET_RADIUS * x, PET_CEILING / 2, PET_RADIUS * z],
      [2.34, PET_CEILING, 0.17],
      0,
      [0, a, 0],
    );
    b.box(wood, [17.44 * x, 3.5, 17.44 * z], [0.118, 7, 0.15], 0, [0, a, 0]);
    b.box(cream, [17.32 * x, 7.91, 17.32 * z], [2.31, 2.57, 0.25], 0, [0, a, 0]);
    b.tube(wood, [14.6 * x, 8.92, 14.6 * z], 0.152, 0.181, 0.568);
    b.ball("#fffce9", [14.6 * x, 8.61, 14.6 * z], [0.175, 0.085, 0.175]);
    if (j % 4 === 0) b.box("#ddc9b3", [12.8 * x, 9.14, 12.8 * z], [1.4, 0.08, 0.67], 0, [0, a, 0]);
    if (j % 2 === 0) {
      b.tube(honey, [4.63 * x, 7.99, 4.63 * z], 0.029, 0.029, 2.4);
      b.ball("#fffdee", [4.63 * x, 6.78, 4.63 * z], [0.139, 0.19, 0.139]);
    }
  }
  b.tube(
    cream,
    [0, PET_CEILING + 0.125, 0],
    PET_RADIUS + 0.3,
    PET_RADIUS + 0.3,
    0.25,
    [0, 0, 0],
    96,
  );
  b.tube("#abe8ff", [0, 9.16, 0], 5, 5, 0.13, [0, 0, 0], 64);
  for (let j = 0; j < 8; j++) {
    const a = (j * pi) / 4;
    b.box(wood, [2.5 * Math.sin(a), 9.046, 2.5 * Math.cos(a)], [0.105, 0.064, 5.07], 0, [0, a, 0]);
    b.box("#fffef8", [12.8 * Math.sin(a), 8.85, 12.8 * Math.cos(a)], [4.73, 0.109, 0.156], 0, [
      0,
      a,
      0,
    ]);
    for (const side of [-1, 1])
      b.tube(
        cream,
        [
          12.8 * Math.sin(a) + Math.cos(a) * side * 1.728,
          9.035,
          12.8 * Math.cos(a) - Math.sin(a) * side * 1.728,
        ],
        0.045,
        0.045,
        0.349,
      );
    for (let k = -2; k <= 2; k++) {
      const x = 12.8 * Math.sin(a) + Math.cos(a) * k,
        z = 12.8 * Math.cos(a) - Math.sin(a) * k;
      b.tube(
        cream,
        [x, 8.564, z],
        0.121,
        0.16,
        0.409,
        [0.34 * Math.cos(a), 0, -0.34 * Math.sin(a)],
        10,
      );
      b.ball(
        "#fffccd",
        [x - 0.068 * Math.sin(a), 8.365, z - 0.068 * Math.cos(a)],
        [0.15, 0.067, 0.15],
      );
    }
  }
  for (const [r, y, w, c] of [
    [17.15, 6.45, 0.21, chocolate],
    [17.12, 6.8, 0.14, cream],
    [16.5, 8.96, 0.31, wood],
    [5.26, 8.93, 0.29, honey],
    [4.63, 7.01, 0.143, cream],
    [4.63, 6.86, 0.085, blue],
    [3.61, 9.01, 0.114, blue],
  ] as const)
    b.ring(c, [0, y, 0], r, w);
  b.ring(blue, [0, 7.96, 0], 4.63, 0.082);
  // Short paw trails connect the circular promenade to each shop window.
  for (const zone of zones) {
    const a = zone.angle;
    for (let j = 0; j < 7; j++) {
      const r = 7.21 + j * 0.61,
        u = j % 2 ? 0.155 : -0.155;
      const pad = (dx: number, dz: number, w: number) => {
        const sx = u + dx,
          sz = -r + dz;
        b.tube(
          zone.color,
          [sx * Math.cos(a) + sz * Math.sin(a), 0.012, sz * Math.cos(a) - sx * Math.sin(a)],
          w,
          w,
          0.008,
          [0, 0, 0],
          12,
        );
      };
      pad(0, 0.023, 0.108);
      for (const i of [-1, 1]) {
        pad(0.05 * i, -0.119, 0.042);
        pad(0.135 * i, -0.05, 0.036);
      }
    }
  }
  // Reception island with a recessed work area and rounded display counter.
  b.tube("#bb8979", [0, 0.008, 0], 2.015, 2.015, 0.005, [0, 0, 0], 64);
  b.tube(jade, [0, 0.165, 0], 1.82, 1.9, 0.33, [0, 0, 0], 64);
  b.tube(cream, [0, 0.471, 0], 1.82, 1.82, 0.518, [0, 0, 0], 64);
  b.tube("#965e43", [0, 0.731, 0], 1.63, 1.63, 0.01, [0, 0, 0], 64);
  b.ring(honey, [0, 0.337, 0], 1.816, 0.045);
  b.ring(wood, [0, 0.773, 0], 1.641, 0.225);
  b.ring(cream, [0, 0.865, 0], 1.672, 0.161);
  b.paw(jade, [0, 0.513, 1.841], 0.423);
  b.box("#654638", [-0.72, 1.068, 1.42], [0.594, 0.102, 0.354], 0.034);
  b.box("#46363b", [-0.72, 1.31, 1.434], [0.644, 0.44, 0.071], 0.034, [0.19, 0, 0]);
  b.box("#73ded2", [-0.72, 1.313, 1.477], [0.523, 0.337, 0.033], 0.016, [0.19, 0, 0]);
  for (let j = 0; j < 3; j++) {
    b.box(
      j === 1 ? "#f59a7b" : cream,
      [0.894, 1.036 + j * 0.069, 1.38],
      [0.48, 0.063, 0.298],
      0.021,
      [0, 0.22 * j, 0],
    );
  }
  return b.mesh();
}
function playArea(zone: PetZone) {
  const b = new Pieces();
  const cat = zone.id === "cat",
    dog = zone.id === "dog",
    sky = zone.id === "sky";
  if (sky) b.box("#37365c", [0, 2.54, -1.92], [8.52, 4.91, 0.19], 0.09);

  for (let j = -4; j <= 4; j++) b.box(chocolate, [j * 1.04, 0.12, -2.39], [1.045, 0.15, 0.16]);
  for (const i of [-1, 1]) {
    if (cat)
      for (let k = 0; k < 3; k++)
        b.tube(
          k % 2 ? cream : honey,
          [i * (3.68 - k * 0.52), 1.56 + k * 0.62, -1.84],
          0.43,
          0.39,
          0.124,
        );
  }
  if (cat) {
    b.box("#fff2de", [0, 0.091, 0.56], [5.7, 0.025, 3.6], 0.012);
    for (let x = -2; x <= 2; x++)
      for (let z = -1; z <= 1; z++)
        b.box((x + z) % 2 ? "#ebbf96" : "#f6d5b6", [x, 0.112, 0.56 + z], [0.683, 0.019, 0.683], 0, [
          0,
          pi / 4,
          0,
        ]);
    for (const i of [-1, 1]) {
      b.tube(cream, [i * 3.15, 0.122, 0.69], 0.84, 0.84, 0.047);
      b.ring("#ff899a", [i * 3.15, 0.15, 0.69], 0.72, 0.024);
    }
    b.ring(wood, [-2, 1.429, -0.766], 1.212, 0.157, [0, 0, 0]);
    b.ring("#ffb1c0", [-2, 1.429, -0.745], 1.035, 0.074, [0, 0, 0]);
    for (const { x, y, z, thickness } of catTree) {
      b.tube(wood, [x, y / 2, z], 0.139, 0.139, y);
      b.tube("#ffb8c7", [x, y, z], 0.825, 0.807, thickness);
    }
    b.box("#ffa5ad", [1.61, 2.131, -0.865], [1.187, 0.805, 1.179], 0.172);
    b.ball(chocolate, [1.61, 2.087, -0.266], [0.318, 0.308, 0.036]);
  } else if (dog) {
    for (let k = 0; k < 36; k++) {
      const x = ((k % 9) - 4) * 0.93,
        z = 0.06 + Math.floor(k / 9) * 0.65;
      const color = k % 2 ? "#40577c" : "#455e82";
      b.box(color, [x, 0.089, z], [0.921, 0.02, 0.645]);
      if (k % 9 !== 8) b.tube(color, [x + 0.46, 0.103, z], 0.102, 0.102, 0.009);
    }
    // Paw prints between the agility obstacles and the front rail.
    for (let j = -3; j <= 3; j++) {
      const x = j * 0.81,
        z = 1.19 + (j % 2 ? 0.14 : -0.14);
      for (const [dx, dz, r] of [
        [-0.05, 0, 0.092],
        [0.081, 0.05, 0.037],
        [0.081, -0.05, 0.037],
        [0.018, 0.127, 0.033],
        [0.018, -0.127, 0.033],
      ] as const)
        b.tube("#da9863", [x + dx, 0.106, z + dz], r, r, 0.004, [0, 0, 0], 10);
    }
    for (let k = -22; k <= 22; k++)
      for (const side of [-1, 1])
        b.box("#efece2", [k * 0.176, 1.13, -1.79], [0.026, 2.49, 0.032], 0, [0, 0, side * 0.46]);
    for (let k = 0; k <= 2; k++) b.box(cream, [0, 0.09 + 1.08 * k, -1.79], [8.98, 0.05, 0.062]);
    for (const i of [-1, 1]) b.box("#234970", [i * 4.18, 1.15, -1.72], [0.104, 2.28, 0.14]);
    for (let k = 0; k < 6; k++)
      b.ring(
        k % 2 ? "#ff6b46" : cream,
        [-2, 1.556, -0.61],
        0.982,
        0.149,
        [0, 0, (k * pi) / 3],
        pi / 3,
      );

    for (const i of [-1, 1]) {
      b.box(honey, [1.63 + i * 0.83, 0.704, -0.652], [2.12, 0.157, 1.53], 0.074, [
        0,
        0,
        -i * 0.587,
      ]);
      b.box("#2267ab", [1.63 + i * 0.46, 0.989, -0.648], [1.211, 0.162, 1.536], 0.07, [
        0,
        0,
        -i * 0.587,
      ]);
    }

    for (const i of [-1, 1]) b.tube(cream, [-2 + i, 0.83, -0.64], 0.071, 0.071, 1.659);
  } else if (sky) {
    b.box("#535caa", [0, 1.695, -1.774], [8.38, 3.076, 0.12]);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        b.ball(
          "#effbff",
          [side * (2.02 + k * 0.406), 2.22 + Math.sin(k) * 0.133, -1.272],
          [0.54, k === 1 ? 0.412 : 0.238, 0.301],
        );
      }
    }
    for (let j = 0; j < 32; j++)
      b.box(
        j % 3 ? cream : honey,
        [Math.sin(j * 18.62) * 3.87, 1.687 + 1.27 * Math.cos(j * 4.783), -1.69],
        [0.102, 0.102, 0.032],
        0,
        [0, 0, 0.786],
      );
    b.ring(honey, [0, 1.742, -1.568], 1.175, 0.104, [0, 0, 0]);
    zone.pets.forEach((kind, i) => {
      const x = eggX(zone.pets.length, i);
      const height = skyPlatform(kind);
      b.tube("#ad97ef", [x, (height + 0.088) / 2, 0.68], 0.874, 0.996, height - 0.088);
      b.ring(honey, [x, height - 0.026, 0.68], 0.881, 0.024);
    });
  }
  return b.mesh();
}

// The egg and its wooden nest are static, sharing a single mesh right behind the paw plaque.
function EggStand({ kind, x }: { kind: PetKind; x: number }) {
  const make = useMemo(
    () => () => {
      const b = new Pieces();
      eggShell(b, kind);
      b.tube(wood, [0, -0.565, 0], 0.402, 0.375, 0.23);
      b.tube(cream, [0, -0.457, 0], 0.41, 0.41, 0.055);
      b.ring(honey, [0, -0.403, 0], 0.29, 0.05);
      return b.mesh();
    },
    [kind],
  );
  return (
    <group position={[x, 0.815, 2.2]} rotation-y={-0.08 * x} scale={1.058}>
      <Structure make={make} />
    </group>
  );
}

// The centre plinth lifts the mecha above its egg. Turn the outer dragons inwards.
function skyPlatform(kind: PetKind) {
  return kind === "naga_mecha" ? 0.818 : 0.44;
}
const displayPose: Partial<Record<PetKind, { scale: number; yaw: number }>> = {
  feniks: { scale: 0.638, yaw: 0.9 },
  naga_merah: { scale: 0.606, yaw: -0.962 },
  naga_mecha: { scale: 0.7, yaw: -0.603 },
  raptor: { scale: 0.94, yaw: 0.32 },
  kirana: { scale: 0.94, yaw: 0.32 },
  nila: { scale: 1, yaw: -0.38 },
};

export function Mascot({
  kind,
  x,
  y,
  z,
  egg = false,
  runner = -1,
}: {
  kind: PetKind;
  x: number;
  y: number;
  z: number;
  egg?: boolean;
  runner?: number;
}) {
  const moving = useRef<import("three").Group>(null);
  const pose = egg ? undefined : displayPose[kind];
  const kitten = isCat(kind);
  const stage = egg ? 4 : runner < 0 ? 3 : kitten ? 1 : 2;
  const rig = useMemo(
    () => (kitten ? worldPetRig(kind, stage, 1) : companionRig(kind, stage)),
    [kind, stage, kitten],
  );
  const shadow = kitten && !egg ? CAT_WORLD_SCALE : 1;
  useEffect(() => () => rig.dispose(), [rig]);
  const at = useMemo(() => new Vector3(), []);
  useFrame(({ clock, camera }, dt) => {
    const t = clock.elapsedTime + x + runner;
    let speed = 0,
      sit = 0;
    if (runner >= 0 && moving.current) {
      // Follow the tangent of the same oval, with staggered, gentle bursts of speed.
      const rate = kitten ? 0.85 : 1.08,
        beat = clock.elapsedTime * rate + (kitten ? 3.7 : 0),
        pulse = beat * 1.5 + runner * 2,
        angle = beat + runner * 2.26 + 0.2 * Math.sin(pulse),
        velocity = rate * (1 + 0.3 * Math.cos(pulse)),
        width = kitten ? 1.86 : 2.18,
        depth = kitten ? 0.68 : 0.59,
        dx = width * Math.cos(angle),
        dz = -depth * Math.sin(angle);
      moving.current.position.set(x + width * Math.sin(angle), y, z + depth * Math.cos(angle));
      moving.current.rotation.y = Math.atan2(dx, dz);
      speed = velocity * Math.hypot(dx, dz);
    } else {
      const safari = kind === "panda" || kind === "gorila";
      if (safari && !egg) {
        // Take turns settling down and looking up, clear of the stones around the pond.
        sit = Math.min(1, Math.max(0, 2.75 * Math.sin(t * 0.646) - 1.39));
      }
      rig.root.rotation.y = (pose?.yaw ?? 0) + 0.21 * Math.sin(t);
    }
    const distance = "ready" in rig ? rig.root.getWorldPosition(at).distanceTo(camera.position) : 0;
    rig.animate(t, dt, { speed, roll: 0, happy: 10, sit, distance });
  });
  return (
    <group ref={moving} position={[x, y, z]}>
      <mesh
        rotation-x={-pi / 2}
        position-y={0.009}
        scale={
          runner >= 0 ? [0.216 * shadow, 0.38 * shadow, 1] : [0.382 * shadow, 0.259 * shadow, 1]
        }
      >
        <circleGeometry args={[1, 24]} />
        <meshBasicMaterial color="#532741" transparent opacity={0.12} depthWrite={false} />
      </mesh>
      <group scale={pose?.scale ?? 1}>
        <primitive object={rig.root} />
      </group>
    </group>
  );
}
function Area({ zone }: { zone: PetZone }) {
  const base = useMemo(() => () => habitatBase(zone), [zone]);
  const make = useMemo(() => {
    switch (zone.id) {
      case "puppy":
        return puppyPark;
      case "safari":
        return safariGarden;
      case "shop":
        return boutique;
      default:
        return () => playArea(zone);
    }
  }, [zone]);
  const { angle, pets, id } = zone;
  const runner = id === "cat" || id === "dog" || id === "puppy";
  const ground = runner ? 0.12 : 0.09;
  return (
    <group rotation-y={angle}>
      <group position-z={-zoneDepth}>
        <Structure make={base} />
        <Structure make={make} />
        {id === "shop" ? (
          <>
            <Structure make={sampleModels} />
            <OptionalAsset>
              <FoodPouches />
            </OptionalAsset>
            <Sign text="MAKANAN PET" x={-2.45} y={3.92} z={-0.698} w={3.13} h={0.556} />
            <Sign text="PERABOT PET" x={1.9} y={3.136} z={-1.564} w={3.38} h={0.613} />
          </>
        ) : (
          <Sign
            text={zone.label.toUpperCase()}
            x={0}
            y={4.263}
            z={-1.532}
            w={id === "safari" ? 2.59 : 3.917}
            color={id === "safari" ? "#ffdb70" : "#fff9e8"}
            h={0.767}
          />
        )}
        {id === "safari"
          ? pets.map((kind) => <Mascot key={kind} kind={kind} {...safariSpots[kind]} />)
          : pets.map((kind, j) =>
              kind === "nila" ? (
                <Mascot key={kind} kind={kind} {...nilaSpot} />
              ) : (
                <Mascot
                  key={kind}
                  kind={kind}
                  x={runner ? 0 : eggX(pets.length, j)}
                  y={id === "sky" ? skyPlatform(kind) : ground}
                  z={id === "cat" ? 0.71 : runner ? 1.051 : 0.68}
                  runner={runner ? j : -1}
                />
              ),
            )}
        {pets.map((kind, j) => (
          <EggStand key={"egg" + kind} kind={kind} x={eggX(pets.length, j)} />
        ))}
      </group>
    </group>
  );
}

function Reception() {
  const actor = useRef<Group>(null);
  const animation = useRef<AvatarAnimation | undefined>("Idle");
  useFrame((_, dt) => {
    if (!actor.current) return;
    const [x, , z] = useGame.getState().playerPos;
    const dx = x - PET_CENTER,
      dz = z - PET_CENTER,
      yaw = actor.current.rotation.y;
    const target = Math.hypot(dx, dz) < 6 ? Math.atan2(dx, dz) : 0;
    const turn = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw));
    actor.current.rotation.y = MathUtils.damp(yaw, yaw + turn, 6, dt);
  });
  return (
    <group position-y={0.047}>
      <group ref={actor}>
        <LodAvatar avatarId="npc-cashier" animation={animation} />
      </group>
      <NpcLabel text="Mira · Toko Pet" height={2.034} />
    </group>
  );
}

function Divider({ angle }: { angle: number }) {
  return (
    <group rotation-y={angle}>
      <group position-z={-railDepth}>
        <mesh position-y={0.563}>
          <boxGeometry args={[0.067, 1.022, railLength]} />
          <meshStandardMaterial color="#396b81" transparent opacity={0.36} depthWrite={false} />
        </mesh>
        <mesh position-y={0.106}>
          <boxGeometry args={[0.166, 0.212, railLength]} />
          <meshStandardMaterial color="#855941" />
        </mesh>
        <mesh position-y={1.088}>
          <boxGeometry args={[0.101, 0.053, railLength]} />
          <meshStandardMaterial color="#304e59" />
        </mesh>
      </group>
    </group>
  );
}

function marqueeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 200;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#cefaff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#147e96";
  ctx.font = "900 116px system-ui,sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("CUNG PET HOUSE", 445, 102, 846);

  // A paw mark separates each repeat, including the join around the back.
  ctx.translate(0, 6);
  ctx.fillStyle = jade;
  for (const x of [-33, -12, 12, 33]) {
    ctx.beginPath();
    ctx.ellipse(958 + x, Math.abs(x) > 20 ? 88 : 72, 10, 14, x / 74, 0, 2 * pi);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(930, 117);
  ctx.bezierCurveTo(954, 78, 962, 78, 986, 117);
  ctx.bezierCurveTo(998, 148, 968, 132, 958, 132);
  ctx.bezierCurveTo(948, 132, 918, 148, 930, 117);
  ctx.fill();

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.repeat.x = 6;
  map.offset.x = 445 / canvas.width;
  map.anisotropy = 4;
  return map;
}

function PetMarquee() {
  const map = useMemo(marqueeTexture, []);
  useEffect(() => () => map.dispose(), [map]);
  useFrame((_, dt) => {
    if (!reducedMotion()) map.offset.x = (map.offset.x + dt / 7) % 1;
  });
  return (
    <group position-y={7.485}>
      <mesh>
        <cylinderGeometry args={[4.68, 4.68, 0.95, 128, 1, true]} />
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      {/* Wind the inner face in reverse so the same words read left to right from below. */}
      <mesh>
        <cylinderGeometry args={[4.58, 4.58, 0.95, 128, 1, true, 0, -2 * pi]} />
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Atrium() {
  return (
    <group>
      <ambientLight color="#fff7e9" intensity={1.57} />
      <Structure make={atrium} />
      <PetExit />
      {Array.from({ length: zones.length + 1 }, (_, i) => (
        <Divider key={i} angle={pi - (i + 0.5) * sectorAngle} />
      ))}
      <PetMarquee />
      {zones.map((zone) => (
        <Area key={zone.id} zone={zone} />
      ))}
      <Suspense fallback={null}>
        <Reception />
      </Suspense>
      <mesh position={[0, 9.081, 0]} rotation-x={pi / 2}>
        <circleGeometry args={[5, 64]} />
        <meshBasicMaterial color="#c2f5ff" toneMapped={false} />
      </mesh>
      <mesh rotation-x={pi / 2} position={[0, 6.83, 0]}>
        <torusGeometry args={[4.63, 0.08, 8, 80]} />
        <meshBasicMaterial color="#b2faff" toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function PetInterior() {
  return (
    <group name="Cung Pet House" position={[PET_CENTER, 0, PET_CENTER]}>
      <Atrium />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[PET_RADIUS, 0.2, PET_RADIUS]} position={[0, -0.2, 0]} />
        <CylinderCollider args={[0.66, 1.92]} position={[0, 0.66, 0]} />
        {Array.from({ length: 32 }, (_, j) => {
          const a = (j * pi) / 16;
          return (
            <CuboidCollider
              key={j}
              args={[1.8, PET_CEILING / 2, 0.22]}
              position={[PET_RADIUS * Math.sin(a), PET_CEILING / 2, PET_RADIUS * Math.cos(a)]}
              rotation={[0, a, 0]}
            />
          );
        })}
        {zones.map(({ angle: a, id }) => {
          const shop = id === "shop",
            r = shop ? zoneDepth + 0.79 : zoneDepth;
          return (
            <CuboidCollider
              key={id}
              rotation={[0, a, 0]}
              position={[-r * Math.sin(a), 1.84, -r * Math.cos(a)]}
              args={shop ? [frontWidth / 2 + 0.6, 1.84, 1.73] : [frontWidth / 2, 1.84, 2.69]}
            />
          );
        })}
        {[-1, 1].map((side) => {
          const a = shopAngle + (side * sectorAngle) / 2;
          return (
            <CuboidCollider
              key={"rail" + side}
              rotation={[0, a, 0]}
              position={[-railDepth * Math.sin(a), 0.55, -railDepth * Math.cos(a)]}
              args={[0.074, 0.55, railLength / 2]}
            />
          );
        })}
      </RigidBody>
    </group>
  );
}
