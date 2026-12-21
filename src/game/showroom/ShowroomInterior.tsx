/** @jsxImportSource @/game/jsx */
import { ENGKEL_YELLOW } from "@/game/vehicles/engkel";
import { Suspense, useMemo } from "react";
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Euler, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from "three";
import { GlbCar } from "@/game/assets/cars/GlbCar";
import { isGlbCar } from "@/game/assets/cars/car";
import { MotorcycleBody } from "@/game/assets/MotorcycleBody";
import { hasMotorcycleBody } from "@/game/vehicles/motorcycles";
import { StyledBatch } from "@/game/assets/StyledBatch";
import { vehicleParts } from "@/game/assets/vehicles";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { contactShadowMaterial } from "@/game/world/contact-shadows";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import type { Vec3 } from "@/game/world/layout";
import {
  MOTOR_FLOORS,
  MOTOR_VENUE,
  NIAGA_VENUE,
  type MotorFloor,
  type ShowroomVenue,
} from "./layout";
import { ShowroomStandLights } from "./ShowroomStandLights";
import { MotorTurntable } from "./MotorTurntable";
import { MotorAtrium } from "./MotorAtrium";
import { MotorGallery } from "./MotorGallery";
import { STAND_HEIGHT } from "./gallery";
import { MOTOR_GALLERIES } from "./models";
import type { VehicleKind } from "@/game/vehicles/definitions";

interface Exhibit {
  id: string;
  model: VehicleKind;
  color: string;
  x: number;
  z: number;
  yaw: number;
}
/** Unit pamer khusus untuk galeri Cung Niaga. */
const NIAGA_EXHIBITS: Exhibit[] = [
  { id: "engkel", model: "truck", color: ENGKEL_YELLOW, x: -2.75, z: -3.3, yaw: 0.32 },
  { id: "pickup-bak", model: "pickup", color: "#f4f1ea", x: 2.75, z: -3.3, yaw: -0.32 },
  { id: "viar-150", model: "viar", color: "#e6a817", x: -10.7, z: -4.8, yaw: 0.5 },
  { id: "viar-long", model: "viar", color: "#2f6fb0", x: -10.7, z: 3.9, yaw: 0.5 },
  { id: "pickup-merah", model: "pickup", color: "#b93e45", x: 10.7, z: -4.8, yaw: -0.5 },
  { id: "pickup-hijau", model: "pickup", color: "#4f7f5b", x: 10.7, z: 3.9, yaw: -0.5 },
];
const { halfWidth, halfDepth, height, doorWidth, doorHeight } = NIAGA_VENUE.room;
const wallThickness = 0.32;
const graphite = "#485260";
const slate = "#5b6570";
const trim = "#252f39";
const coral = "#e75e4c";
const ivory = "#fff5e6";
function lightTarget(origin: Vec3) {
  const target = new Object3D();
  target.position.set(...origin);
  target.updateMatrixWorld();
  return target;
}

function box(p: Vec3, s: Vec3, color: string): OutdoorPart {
  return { p, s, color };
}

const frontBayWidth = halfWidth - doorWidth / 2;
const frontBayX = doorWidth / 2 + frontBayWidth / 2;
const shell = [
  box([0, -0.24, 0], [2 * halfWidth, 0.48, 2 * halfDepth], "#475761"),
  box([0, height + 0.1, 0], [2 * halfWidth, 0.2, 2 * halfDepth], "#4c5864"),
  box([0, height / 2, -halfDepth], [2 * halfWidth, height, wallThickness], graphite),
  box(
    [0, (doorHeight + height) / 2, halfDepth],
    [doorWidth, height - doorHeight, wallThickness],
    graphite,
  ),
  ...[-1, 1].flatMap((side) => [
    box([side * halfWidth, height / 2, 0], [wallThickness, height, 2 * halfDepth], graphite),
    box(
      [side * frontBayX, height / 2, halfDepth],
      [frontBayWidth, height, wallThickness],
      graphite,
    ),
  ]),
];

const platformTop = 0.48;
const platforms = [
  { x: 0, z: -3.4, width: 10.9, depth: 6.2 },
  ...[-1, 1].flatMap((side) =>
    [-4.8, 3.9].map((z) => ({ x: side * 10.7, z, width: 5.3, depth: 5.8 })),
  ),
];
const platformBaseHeight = platformTop - 0.04;
const platformBases = platforms.map(({ x, z, width, depth }) =>
  box([x, platformBaseHeight / 2, z], [width, platformBaseHeight, depth], "#303944"),
);
const platformTops = platforms.map(({ x, z, width, depth }) =>
  box([x, platformTop - 0.038, z], [width - 0.24, 0.076, depth - 0.24], "#5c6570"),
);
const platformLights = platforms.flatMap(({ x, z, width, depth }) =>
  [-1, 1].flatMap((side) => [
    box(
      [x + side * (width / 2 - 0.07), platformTop + 0.003, z],
      [0.045, 0.009, depth - 0.16],
      coral,
    ),
    box(
      [x, platformTop + 0.003, z + side * (depth / 2 - 0.07)],
      [width - 0.12, 0.009, 0.045],
      coral,
    ),
  ]),
);

const counter = box([-10.8, 0.58, 9.4], [4.35, 1.16, 1.3], slate);
const counterTop = box([-10.8, 1.19, 9.4], [4.56, 0.12, 1.52], "#d8d5cc");
const fixtures = [
  box([0, 3.36, -11.63], [13.6, 5.8, 0.44], "#343d47"),
  box([0, 3.36, -11.37], [9.4, 4.72, 0.14], "#405d69"),
  box([0, 1.04, -11.23], [8.94, 0.085, 0.048], coral),
  ...[-1, 1].flatMap((side) => [
    box([side * 14.57, 1.06, 0], [0.36, 1.8, 23.4], slate),
    box([side * 14.38, 2.02, 0], [0.11, 0.12, 23.4], trim),
    box([side * 14.47, 6.45, 0], [0.54, 1.12, 23.6], trim),
    ...[-7.9, -3.95, 0, 3.95, 7.9].map((z) =>
      box([side * 14.71, 3.9, z], [0.37, 7.8, 0.31], slate),
    ),
    ...[5.03, 5.47, 5.91, 6.35].map((x) => ({
      ...box([side * x, 3.38, -11.34], [0.26, 5.05, 0.29], coral),
      rz: -side * 0.13,
    })),
  ]),
  box([0, 7.82, -1.55], [28.3, 0.24, 0.95], "#596775"),
  ...[-8.9, 0, 8.9].map((x) => box([x, 7.73, -1.35], [0.66, 0.27, 17.65], "#596775")),
];
const counterDetails = [
  box([-10.8, 0.32, 8.73], [4.34, 0.2, 0.045], coral),
  box([-11.48, 1.31, 9.44], [0.43, 0.12, 0.33], trim),
  { ...box([-11.48, 1.58, 9.47], [0.78, 0.49, 0.08], trim), rx: -0.13 },
  box([-9.46, 1.3, 9.29], [0.48, 0.1, 0.36], "#56858e"),
  box([-9.46, 1.4, 9.31], [0.42, 0.1, 0.3], ivory),
];
const ceilingLightMaterial = new MeshBasicMaterial({ toneMapped: false });
const ceilingLights = [
  ...[-1, 1].flatMap((side) => [
    box([side * 14.13, 6.18, 0], [0.06, 0.07, 23.55], ivory),
    box([side * 14.38, 2.08, 0], [0.044, 0.041, 23.4], "#ed826d"),
  ]),
  box([0, 6.18, -11.68], [28.3, 0.07, 0.06], ivory),
  ...[-8.9, 0, 8.9].flatMap((x) =>
    [-8, -2.1, 3.8].map((z) => box([x, 7.58, z], [0.39, 0.035, 4.45], ivory)),
  ),
];

/** Bake all stationary vehicles into shared material batches without traffic update loops. */
function displayVehicleParts(exhibits: readonly Exhibit[], surface: number) {
  const position = new Vector3();
  const yAxis = new Vector3(0, 1, 0);
  const rotation = new Quaternion();
  const partRotation = new Quaternion();
  const euler = new Euler();
  return exhibits.flatMap(({ model, color, x, z, yaw }) => {
    if (isGlbCar(model)) return [];
    rotation.setFromAxisAngle(yAxis, yaw);
    return vehicleParts(model, color, false, true).map((part) => {
      position.set(...part.p).applyQuaternion(rotation);
      partRotation.setFromEuler(euler.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0));
      euler.setFromQuaternion(partRotation.premultiply(rotation));
      return {
        ...part,
        p: [x + position.x, surface + position.y, z + position.z] as Vec3,
        rx: euler.x,
        ry: euler.y,
        rz: euler.z,
      };
    });
  });
}

const colliderBoxes = [
  ...shell,
  ...platforms.map(({ x, z, width, depth }) =>
    box([x, platformTop / 2, z], [width, platformTop, depth], trim),
  ),
  counter,
  counterTop,
];

function vehicleShadow({ model, x, z, yaw }: Exhibit, surface: number, motor: boolean) {
  const {
    size: [width, , length],
    wheels,
    wheelRadius,
  } = VEHICLE_DEFINITIONS[model];
  const shadow = (px: number, pz: number, sx: number, sz: number) => ({
    ...box([px, surface + 0.009, pz], [sx, 0.001, sz], trim),
    ry: yaw,
  });
  const body = shadow(x, z, width * 1.25, length * 1.13);
  if (!motor) return [body];
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  return [
    body,
    shadow(x, z, width * 1.08, length * 0.98),
    ...wheels.map(([dx, , dz]) =>
      shadow(
        x + dx * cos + dz * sin,
        z + dz * cos - dx * sin,
        wheelRadius * 1.67,
        wheelRadius * 2.12,
      ),
    ),
  ];
}
function rotatingDisplays(floor: MotorFloor) {
  return MOTOR_GALLERIES[floor].rounds
    .filter((stage) => stage.rotating)
    .map((stage) => ({
      ...stage,
      shadow: stage.exhibit ? vehicleShadow({ ...stage.exhibit, x: 0, z: 0, yaw: 0 }, 0, true) : [],
    }));
}
const turntables = { 1: rotatingDisplays(1), 2: rotatingDisplays(2) };

function Displays({ exhibits, motor }: { exhibits: readonly Exhibit[]; motor: boolean }) {
  const surface = motor ? STAND_HEIGHT : platformTop;
  const displayParts = useMemo(() => displayVehicleParts(exhibits, surface), [exhibits, surface]);
  const displayShadows = useMemo(
    () => exhibits.flatMap((e) => vehicleShadow(e, surface, motor)),
    [exhibits, surface, motor],
  );

  return (
    <>
      <OutdoorBatch items={displayShadows} material={contactShadowMaterial} shadows={false} />
      <StyledBatch items={displayParts} />
      {exhibits.map(({ id, model, color, x, z, yaw }) =>
        isGlbCar(model) ? (
          <Suspense key={id} fallback={null}>
            <group name={"display-" + id} position={[x, surface, z]} rotation-y={yaw}>
              <GlbCar model={model} color={color} />
            </group>
          </Suspense>
        ) : hasMotorcycleBody(model) ? (
          <Suspense key={id} fallback={null}>
            <group name={"display-" + id} position={[x, surface, z]} rotation-y={yaw}>
              <MotorcycleBody model={model} color={color} glossy />
            </group>
          </Suspense>
        ) : null,
      )}

      <RigidBody type="fixed" colliders={false} name="ShowroomVehicles">
        {exhibits.map(({ id, model, x, z, yaw }) => {
          const { half, centerY } = VEHICLE_DEFINITIONS[model].collision;
          return (
            <CuboidCollider
              key={id}
              position={[x, surface + centerY, z]}
              rotation={[0, yaw, 0]}
              args={half}
            />
          );
        })}
      </RigidBody>
    </>
  );
}
export function ShowroomInterior({ venue = MOTOR_VENUE }: { venue?: ShowroomVenue }) {
  const motor = venue.id === "motor";
  const origin = venue.room.origin;
  const galleryLightTarget = useMemo(() => lightTarget(origin), [origin]);
  return (
    <group name={`${venue.id}-ShowroomInterior`} position={origin}>
      <hemisphereLight args={["#fffcf4", "#c9d7e5", 1.65]} />
      <directionalLight
        position={[5, 7, 5]}
        target={galleryLightTarget}
        color="#fff4e3"
        intensity={1.15}
      />
      {motor ? (
        <>
          <MotorAtrium />
          {([1, 2] as const).map((floor) => (
            <group key={floor} name={`MotorFloor-${floor}`} position-y={MOTOR_FLOORS[floor].y}>
              <MotorGallery floor={floor} />
              <Displays exhibits={MOTOR_GALLERIES[floor].fixed} motor />
              {turntables[floor].map(({ code, x, z, yaw, radius, exhibit, shadow }) => (
                <MotorTurntable
                  key={code}
                  code={code}
                  x={x}
                  z={z}
                  yaw={yaw}
                  radius={radius}
                  model={exhibit?.model}
                >
                  {exhibit && (
                    <>
                      <OutdoorBatch
                        items={shadow}
                        material={contactShadowMaterial}
                        shadows={false}
                      />
                      <Suspense fallback={null}>
                        <group name={"display-" + exhibit.id}>
                          {isGlbCar(exhibit.model) && (
                            <GlbCar model={exhibit.model} color={exhibit.color} />
                          )}
                        </group>
                      </Suspense>
                    </>
                  )}
                </MotorTurntable>
              ))}
            </group>
          ))}
        </>
      ) : (
        <>
          <pointLight position={[-5, 6.1, -5]} color="#fff5e7" intensity={105} distance={24} />
          <pointLight position={[5, 6.1, 6]} color="#edf5ff" intensity={105} distance={24} />
          <OutdoorBatch items={shell} shadows={false} />
          <OutdoorBatch items={fixtures} shadows={false} />
          <OutdoorBatch items={platformBases} shape="bevel" shadows={false} />
          <OutdoorBatch items={platformTops} shadows={false} />
          <OutdoorBatch
            items={[counter, counterTop, ...counterDetails]}
            shape="bevel"
            shadows={false}
          />
          <OutdoorBatch
            items={[...ceilingLights, ...platformLights]}
            shadows={false}
            material={ceilingLightMaterial}
          />
          <Displays exhibits={NIAGA_EXHIBITS} motor={false} />
          <ShowroomStandLights platforms={platforms} surface={platformTop} />
          <mesh position={[0, 0.008, -1.4]} rotation-x={-Math.PI / 2} scale={[7.55, 8.32, 1]}>
            <ringGeometry args={[0.988, 1, 64]} />
            <meshStandardMaterial color="#8391a0" roughness={0.88} />
          </mesh>
          <Suspense fallback={null}>
            <Text position={[0, 3.65, -11.28]} color={ivory} fontSize={0.93} letterSpacing={0.065}>
              {venue.name.toUpperCase()}
            </Text>
          </Suspense>
        </>
      )}
      {venue.id === "niaga" && (
        <Suspense fallback={null}>
          <Text position={[-10.8, 1.75, 8.68]} color={ivory} fontSize={0.26} rotation-y={Math.PI}>
            SALES · KATALOG & BELI
          </Text>
        </Suspense>
      )}
      {!motor && (
        <RigidBody type="fixed" colliders={false} name="ShowroomStructure">
          {colliderBoxes.map(({ p, s }, index) => (
            <CuboidCollider key={index} position={p} args={[s[0] / 2, s[1] / 2, s[2] / 2]} />
          ))}
        </RigidBody>
      )}
    </group>
  );
}
