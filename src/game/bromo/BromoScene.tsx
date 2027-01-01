/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { PlayerCamps } from "./PlayerCamps";
import { useBromoTrip } from "./trip";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { junction, leavingPakis } from "../touring/pakis-world";
import { useStages } from "../engine/use-stages";
import * as T from "three";
import { useShallow } from "zustand/react/shallow";
import { useGame } from "@/state/game-store";
import { conifer } from "../world/conifer";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { Model } from "../world/Model";
import { bromoSigns } from "./road-signs";
import { bromoPuddles } from "./puddles";
import { Puddles } from "../weather/Puddles";
import { DirectionSigns } from "../world/DirectionSigns";
import { RangeCull } from "../world/RangeCull";
import { LampGlow } from "../world/RoadsideProps";
import { CulledOutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { useSceneTime } from "../time/scene-time";
import { ownVehicle, renderedVehicles } from "../vehicles/runtime";
import { reducedMotion } from "../vehicles/visual";
import {
  canExploreBromo,
  elevation,
  malangVillage,
  routes,
  landmarks,
  nearRoad,
  pavedFrom,
  post,
  inBromo,
} from "./model";
import { vent } from "./crater-relief";
import { CraterTrail } from "./CraterTrail";
import { BromoPeople } from "./People";
import { Jemplang } from "./Jemplang";
import { BromoProps } from "./Props";
import { puff } from "./puff";
import { Steam } from "./Steam";
import { ngadasLand } from "./ngadas";
import { Terrain } from "./Terrain";
import { CemoroRoadside } from "./CemoroRoadside";
import { GroundCover } from "./GroundCover";
import { MalangRoadside } from "./MalangRoadside";
import { TollRails } from "./TollRails";
import { SandTracks } from "./SandTracks";
import { SeaOfMist } from "./SeaOfMist";
import { touchingSand } from "./tire-tracks";
import { dustStrength } from "./sand-material";
import { Camp } from "./Camp";
import { HorseRide } from "./HorseRide";
import { Obstacles } from "./Obstacles";
import { atStop, gravel } from "./track";
import { SunriseTerrace } from "./SunriseTerrace";

const chip = new T.IcosahedronGeometry(0.07, 0);
const chipStone = new T.MeshStandardMaterial({ color: "#6a635c", roughness: 1 });
const trunk = new T.CylinderGeometry(0.13, 0.31, 1, 6);

// Unlit, so the stakes still read in mist and at night.
const reflector = new T.MeshBasicMaterial();

/** Keep trees clear of stalls and viewpoints. */
const stops = [
  [-5610, -9650, 48],
  [-5880, -9330, 34],
  [-5925, -9470, 34],
  [-6850, -8640, 34],
  [-7200, -8324, 55],
] as const;

function Roadside() {
  const { trees, wood, props, caps, heads, pools } = useMemo(() => {
    let seed = 451;
    const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const trees: OutdoorPart[] = [],
      wood: OutdoorPart[] = [],
      props: OutdoorPart[] = [],
      caps: OutdoorPart[] = [],
      heads: OutdoorPart[] = [],
      pools: OutdoorPart[] = [];
    for (const road of [routes.malang, routes.sand, routes.summit, routes.cemoro]) {
      road.forEach(([x, z], i) => {
        const [nx, nz] = road[i + 1] ?? [x, z];
        const angle = Math.atan2(nx - x, nz - z);
        const highway = z > 2300;
        const sandy =
          road === routes.sand ||
          (road === routes.summit && i < pavedFrom.summit) ||
          (road === routes.cemoro && i < pavedFrom.cemoro);
        if (highway && Math.abs(z - 2300) > 12) {
          props.push({ p: [x, elevation(x, z) + 0.36, z], s: [0.42, 0.72, 8.4], color: "#baa990" });
          if (i % 5 === 0) {
            props.push(
              { p: [x, elevation(x, z) + 4, z], s: [0.14, 8, 0.14], color: "#484e50" },
              { p: [x, elevation(x, z) + 8, z], s: [4, 0.13, 0.25], color: "#c7c7ae" },
            );
            for (const sign of [-1, 1]) {
              heads.push({
                p: [x + sign * 1.86, elevation(x, z) + 7.85, z],
                s: [0.56, 0.19, 0.81],
                color: "#fff3ce",
              });
              const lane = x + sign * 3.5;
              pools.push({
                p: [lane, elevation(lane, z) + 0.14, z],
                s: [14, 1, 27],
                color: "#eabe84",
              });
            }
          }
        }
        for (const s of [-1, 1]) {
          const u = x + 6.2 * s * Math.cos(angle),
            v = z - 6.2 * s * Math.sin(angle);
          if (
            road === routes.summit &&
            !sandy &&
            i % 2 === 0 &&
            Math.hypot(x + 5610, z + 9650) > 42
          )
            props.push({
              p: [u, elevation(u, v) + 0.54, v],
              s: [0.22, 1.16, 0.22],
              ry: angle,
              color: i % 4 ? "#e5bd52" : "#f4f1e1",
            });
          if (sandy && (atStop(u, v) || Math.hypot(x + 8500, z + 1800) < 70)) continue;
          // Banded stakes every 24 m lead from Jemplang over the sand towards the summit.
          if (sandy && road !== routes.cemoro) {
            if (i % 3 === 0) {
              const y = elevation(u, v);
              for (const [h, color] of [
                [0.3, "#f6f3ea"],
                [0.8, "#d8382c"],
                [1.3, "#f6f3ea"],
              ] as const)
                props.push({ p: [u, y + h, v], s: [0.26, 0.5, 0.26], ry: angle, color });
              caps.push({ p: [u, y + 1.72, v], s: [0.3, 0.34, 0.3], ry: angle, color: "#ff8a1f" });
            }
          } else if (sandy && i % 6 === 0)
            props.push({
              p: [u, elevation(u, v) + 0.6, v],
              s: [0.2, 1.4, 0.2],
              ry: angle,
              color: "#e9e5da",
            });
          const village =
            (road === routes.malang && malangVillage(z)) || (road === routes.cemoro && z < -7580);
          // The concrete markers that guide jeeps across the sand sea.
          if (road === routes.sand && s === 1 && z < -4400 && x < -3700) {
            const [a, b] = [x + 11 * Math.cos(angle), z - 11 * Math.sin(angle)];
            const h = 0.85 + 0.35 * rng();
            if (Math.hypot(a + 4930, b + 6410) > 75)
              props.push({
                p: [a, elevation(a, b) + h / 2 - 0.08, b],
                s: [0.3, h, 0.26],
                ry: angle + 0.2 * rng(),
                color: i % 3 ? "#cfc7b4" : "#bdb49f",
              });
          }
          if (sandy && z < -2500) continue;
          if (road === routes.cemoro && !sandy && i > 50 && i < road.length - 2) {
            // A broken line of windbreaks between the village and the caldera.
            // Keep gaps at the ticket gate and along the valley side of the descent.
            if (i >= 122 && i <= 130) continue;
            if (s > 0 && !village && i % 4) continue;
            const offset = s * (9 + 2.1 * Math.sin(i * 7.3 + s));
            const a = x + offset * Math.cos(angle),
              b = z - offset * Math.sin(angle);
            const h = 8 + 3 * Math.sin(i * 4.2 + s),
              y = elevation(a, b);
            wood.push({ p: [a, y + h * 0.24, b], s: [1, h * 0.64, 1], color: "#58463a" });
            trees.push({
              p: [a, y, b],
              s: [h / 8, h / 7, h / 8],
              ry: i,
              color: i % 2 ? "#2e5144" : "#416549",
            });
            if (village) continue;
          }
          if (sandy || village || (highway && i % 3)) continue;
          const d = 17 + rng() * 75;
          const tx = x + s * d * Math.cos(angle),
            tz = z - s * d * Math.sin(angle);
          if (stops.some(([a, b, r]) => Math.hypot(tx - a, tz - b) < r)) continue;
          if (tz > -9630 && tz < -9180 && Math.abs(tx + 5590) < (tz + 9630) * 0.62 + 10) continue;
          if (nearRoad(tx, tz, 13) || Math.hypot(tx + 8500, tz + 1800) < 75) continue;
          const h = 5 + rng() * 8,
            y = elevation(tx, tz);
          wood.push({ p: [tx, y + h * 0.24, tz], s: [1, h * 0.64, 1], color: "#58463a" });
          const scale = h / 7.5;
          trees.push({
            p: [tx, y, tz],
            s: [scale, scale, scale],
            ry: i,
            color: ["#2e5144", "#3d674d", "#527e53"][i % 3]!,
          });
          // Cemara grow in stands. Two smaller neighbours turn a lone tree into a grove.
          for (let k = 1; k <= 2; k++) {
            const turn = i * 1.9 + k * 2.3 + s;
            const a = tx + (4 + 2.6 * k) * Math.cos(turn),
              b = tz + (4 + 2.6 * k) * Math.sin(turn);
            if (nearRoad(a, b, 13)) continue;
            const small = scale * (0.86 - 0.18 * k),
              g = elevation(a, b);
            wood.push({
              p: [a, g + 1.8 * small, b],
              s: [small, 4.8 * small, small],
              color: "#58463a",
            });
            trees.push({
              p: [a, g, b],
              s: [small, small, small],
              ry: turn,
              color: ["#3d674d", "#2e5144", "#527e53"][(i + k) % 3]!,
            });
          }
        }
      });
    }
    // Windbreaks behind the counters and beyond the parking aisles.
    for (let i = 0; i < 68; i++) {
      const x = -8500 + (i < 32 ? -58 + 3 * i : i < 50 ? -49 - rng() * 20 : -52 + rng() * 94);
      const z = -1800 + (i < 32 ? -47 - rng() * 20 : i < 50 ? -38 + (i - 32) * 4 : 44 + rng() * 16);
      if (nearRoad(x, z, 16) || (z > -1770 && Math.abs(x + 8508) < 21)) continue;
      const y = elevation(x, z),
        scale = 0.95 + rng() * 1.35;
      wood.push({ p: [x, y + 1.8 * scale, z], s: [scale, 4.7 * scale, scale], color: "#604637" });
      trees.push({
        p: [x, y, z],
        s: [scale, scale, scale],
        ry: i,
        color: ["#315743", "#52714d", "#396345"][i % 3]!,
      });
    }
    // Follow the mapped woodland and stream margins between the Ngadas plots.
    for (let i = 0; i < 2600; i++) {
      const x = -9800 + rng() * 2500,
        z = -1600 + rng() * 2000;
      const land = ngadasLand(x, z);
      if (land === "v" || (land === "s" && i % 4) || (land === "f" && i % 6)) continue;
      const angle = rng() * Math.PI;
      for (let j = -3; j <= 3; j++) {
        const a = x + j * 6 * Math.cos(angle) + rng() * 8;
        const b = z + j * 6 * Math.sin(angle) + rng() * 8;
        if (nearRoad(a, b, 30) || ngadasLand(a, b) === "v") continue;
        const y = elevation(a, b),
          scale = (land === "f" ? 0.5 : 0.8) + rng() * 1.15;
        wood.push({ p: [a, y + 1.8 * scale, b], s: [scale, 4.8 * scale, scale], color: "#58463a" });
        trees.push({
          p: [a, y, b],
          s: [scale, scale, scale],
          ry: a,
          color: j % 2 ? "#365636" : "#4b693c",
        });
      }
    }
    const clearOfTerminal = ({ p: [x, , z] }: OutdoorPart) =>
      x < -8535 || x > -8505 || Math.abs(z - 2260) > 20;
    return {
      trees: trees.filter(clearOfTerminal),
      wood: wood.filter(clearOfTerminal),
      props,
      caps,
      heads,
      pools,
    };
  }, []);
  const pine = useMemo(conifer, []);
  return (
    <>
      <MountainNatureBatch
        geometry={pine.geometry}
        leafMap={pine.map}
        items={trees}
        name="Cemara Tengger"
        wind
        distance={120}
      />
      <MountainNatureBatch
        geometry={pine.far}
        leafMap={pine.map}
        items={trees}
        name="Cemara jauh"
        wind
        minimumDistance={120}
        distance={940}
      />
      <MountainNatureBatch
        geometry={trunk}
        items={wood}
        name="Batang"
        distance={940}
        surface="bark"
      />
      <CulledOutdoorBatch items={props} cell={400} shadows={false} />
      <LampGlow heads={heads} pools={pools} />
      <CulledOutdoorBatch items={caps} cell={400} shadows={false} material={reflector} />
    </>
  );
}

/** How thick the valley mist is here, 0 to 1: thickest at dawn, drifting in banks. */
function mistAt(x: number, y: number, z: number, minutes: number, t: number) {
  const morning = Math.max(0, 1 - Math.max(0, Math.abs(minutes - 390) - 120) / 120);
  const bank = 0.5 + 0.5 * Math.sin(x * 0.0021 + t * 0.011) * Math.cos(z * 0.0017 - t * 0.007);
  // The sand sea lies near 650 m. Viewpoints above it look down on the mist.
  const valley = z < -1300 ? T.MathUtils.clamp((1010 - y) / 260, 0, 1) : 0;
  // The road up from Pakis runs through drifting fog banks, thicker in the forest higher up.
  const climb = T.MathUtils.clamp((y - 340) / 260, 0, 1);
  const road = z >= -1300 && y < 1150 ? 0.5 + 0.2 * climb + 0.25 * bank : 0;
  const rim = z < -1300 && y < 1150 ? 0.3 : 0.05;
  return Math.max(
    Math.max(valley, rim) * (0.35 + 0.4 * morning + 0.2 * bank),
    road * (0.85 + 0.15 * morning),
  );
}

/** Veils the sky with the fog colour; drawn right after the sky dome, behind everything else. */
const veil = new T.ShaderMaterial({
  side: T.BackSide,
  depthWrite: false,
  blending: T.CustomBlending,
  // Leave the canvas opaque, or the page shows through.
  blendSrcAlpha: T.ZeroFactor,
  blendDstAlpha: T.OneFactor,
  uniforms: { color: { value: new T.Color() }, mist: { value: 0 } },
  vertexShader: `varying vec3 ray;
    void main() {
      ray = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `varying vec3 ray;
    uniform vec3 color;
    uniform float mist;
    void main() {
      float haze = mix(1.0, 0.55, smoothstep(0.05, 0.7, normalize(ray).y));
      gl_FragColor = vec4(color, .85 * smoothstep(0.0, 0.85, mist) * haze);
      #include <colorspace_fragment>
    }`,
});
const veilDome = new T.SphereGeometry(185, 24, 12);

function Plume() {
  const smoke = useRef<T.Group>(null);
  const dust = useRef<T.Group>(null);
  const chips = useRef<T.Group>(null);
  const banks = useRef<T.Group>(null);
  const sky = useRef<T.Mesh>(null);
  const mist = useRef(0.5);
  useFrame(({ camera, clock, scene }, dt) => {
    const t = clock.elapsedTime;
    const minutes = useSceneTime.getState().minutes;
    const dawn = Math.max(0, 1 - Math.abs(minutes - 357) / 80);
    const [x, y, z] = useGame.getState().playerPos;
    const target = mistAt(x, y, z, minutes, t);
    mist.current += (target - mist.current) * (1 - Math.exp(-0.6 * Math.min(dt, 0.1)));
    if (scene.fog instanceof T.Fog) {
      scene.fog.near = (800 - dawn * 650) * (1 - mist.current) ** 2 + 8;
      scene.fog.far = (22500 - dawn * 8500) ** (1 - mist.current) * 300 ** mist.current;
      veil.uniforms["color"]!.value.copy(scene.fog.color);
    }
    veil.uniforms["mist"]!.value = mist.current;
    sky.current?.position.copy(camera.position);
    banks.current?.children.forEach((m, i) => {
      // World-fixed banks that wrap round the player and drift with the wind.
      const wrap = (v: number, c: number) => c + (((((v - c) % 420) + 630) % 420) - 210);
      const u = wrap(i * 137 + t * 1.6, x),
        v = wrap(i * 211 + t * 0.5, z);
      const away = Math.hypot(u - x, v - z);
      m.position.set(u, elevation(u, v) + 2 + (i % 4) * 2, v);
      (m as T.Sprite).material.opacity =
        0.55 *
        mist.current *
        T.MathUtils.clamp((away - 25) / 50, 0, 1) *
        T.MathUtils.clamp((210 - away) / 60, 0, 1);
      if (scene.fog) (m as T.Sprite).material.color.copy(scene.fog.color).offsetHSL(0, 0, 0.1);
    });
    smoke.current?.children.forEach((m, i) => {
      // Steam rises in overlapping billows. Spread the base across the
      // vent and let the thinner upper plume drift away from the lookout.
      const a = (t * 0.034 + i / 18) % 1;
      const curl = t * 0.35 + i * 2.4;
      const width = 8 + a * 28;
      m.position.set(
        235 * a * a + width * Math.sin(curl),
        374 * a,
        width * Math.cos(curl) + a * 38,
      );
      m.scale.setScalar((54 + 142 * a) * (1 + 0.18 * Math.cos(curl)));
      (m as T.Sprite).material.opacity = 0.68 * Math.min(1, a * 14) * (1 - a) ** 1.65;
    });
    const car = ownVehicle();
    const trail = car?.model === "sport-bike";
    const p = car && canExploreBromo(car) && renderedVehicles.get(car.id);
    const onGround = p && touchingSand(p) && !reducedMotion();
    if (chips.current) {
      const stony = p && onGround && Math.abs(p.speed) > 3 ? gravel(p.x, p.z) : 0;
      chips.current.visible = stony > 0.25;
      if (p && chips.current.visible) {
        chips.current.position.set(p.x, p.y, p.z);
        chips.current.rotation.y = p.yaw;
        const force = Math.min(1, Math.abs(p.speed) / 14);
        chips.current.children.forEach((m, i) => {
          const a = (t * 2.1 + i * 0.137) % 1;
          m.visible = i < 3 + 7 * stony;
          m.position.set(
            (i % 2 ? 1 : -1) * ((trail ? 0.06 : 0.85) + a * (0.3 + (i % 3) * 0.5)),
            0.12 + 4 * a * (1 - a) * (0.25 + (i % 4) * 0.16) * force,
            (trail ? -0.82 : i % 4 < 2 ? -1.4 : 1.2) - a * (1.5 + (i % 5) * 0.5) * force,
          );
          m.rotation.set(t * 9 + i, t * 7, i);
        });
      }
    }
    if (!dust.current) return;
    const dry = dustStrength();
    dust.current.visible = !!p && !!onGround && Math.abs(p.speed) > 4 && dry > 0;
    if (!p || !dust.current.visible) return;
    dust.current.position.set(p.x, p.y + 0.32, p.z);
    dust.current.rotation.y = p.yaw;
    dust.current.children.forEach((m, i) => {
      const a = (t * 1.4 + i / 10) % 1;
      m.position.set(
        (i % 2 ? 1 : -1) * ((trail ? 0 : 0.84) + a * 0.65),
        a * 0.92,
        (trail ? -0.82 : -1.52) - a * p.speed * 0.48,
      );
      m.scale.setScalar((1 + a * 3.4) * (trail ? 0.56 : 1));
      (m as T.Sprite).material.opacity = dry * 0.4 * (1 - a);
    });
  });
  return (
    <>
      <group ref={smoke} position={[vent.x, elevation(vent.x, vent.z) + 3, vent.z]}>
        {Array.from({ length: 18 }, (_, i) => (
          <sprite key={i}>
            <spriteMaterial map={puff} transparent depthWrite={false} color="#f1ece5" />
          </sprite>
        ))}
      </group>
      <mesh
        ref={sky}
        geometry={veilDome}
        material={veil}
        renderOrder={-95}
        frustumCulled={false}
        userData={{ ignoreCameraCollision: true }}
        dispose={null}
      />
      <group ref={banks}>
        {Array.from({ length: 22 }, (_, i) => (
          <sprite key={i} scale={[90 + (i % 5) * 16, 20 + (i % 3) * 8, 1]}>
            <spriteMaterial map={puff} transparent depthWrite={false} fog={false} />
          </sprite>
        ))}
      </group>
      <group ref={chips} visible={false}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} geometry={chip} material={chipStone} dispose={null} />
        ))}
      </group>
      <group ref={dust}>
        {Array.from({ length: 10 }, (_, i) => (
          <sprite key={i}>
            <spriteMaterial map={puff} transparent depthWrite={false} color="#a3978a" />
          </sprite>
        ))}
      </group>
    </>
  );
}
const signed = landmarks
  .slice(1)
  .filter(([label]) => label !== "Pos Jemplang")
  .map(([label, x, z]) =>
    label === "Pura Luhur Poten" ? ([label, x + 44, z - 33] as const) : ([label, x, z] as const),
  );
function signX(x: number, z: number) {
  let u = x + 9;
  while (nearRoad(u, z, 7)) u += 4;
  return u;
}
function Sign({ x, z, label, yaw = 0 }: { x: number; z: number; label: string; yaw?: number }) {
  const y = elevation(x, z);
  // Bromo's long camera range is for the caldera, not kilometre-distant lettering.
  const sign = useRef<T.Group>(null);
  useFrame(({ camera }) => {
    if (sign.current)
      sign.current.visible = camera.position.distanceToSquared(sign.current.position) < 480 ** 2;
  });
  return (
    <group ref={sign} position={[x, y, z]} rotation-y={yaw}>
      <mesh position-y={1.3}>
        <boxGeometry args={[0.18, 2.6, 0.18]} />
        <meshStandardMaterial color="#777369" />
      </mesh>
      <mesh position-y={3.2}>
        <boxGeometry args={[6, 1.23, 0.13]} />
        <meshStandardMaterial color="#135848" />
      </mesh>
      {[0, Math.PI].map((a) => (
        <Text
          key={a}
          fontSize={0.48}
          maxWidth={5.8}
          textAlign="center"
          position={[0, 3.2, 0.08 * Math.cos(a)]}
          rotation-y={a}
          color="white"
        >
          {label}
        </Text>
      ))}
    </group>
  );
}
function BromoRoadSigns() {
  // Keep the same atlas while the set of nearby boards stays unchanged.
  const sites = useGame(
    useShallow((s) => {
      const [cx, , cz] = s.playerPos;
      return bromoSigns.filter(({ x, z }) => (x - cx) ** 2 + (z - cz) ** 2 < 420 ** 2);
    }),
  );
  return sites.length ? <DirectionSigns sites={sites} ground={elevation} /> : null;
}

export default function BromoScene() {
  const panorama = useBromoTrip((s) => s.panorama);
  // Leave the tunnel's first frames for the highway. Fetch village models on the way to Pakis.
  const approachingPakis = useGame((s) => s.playerPos[2] < 2950);
  const malang = useGame(
    (s) => s.playerPos[2] < 2650 && s.playerPos[2] > -2150 && s.playerPos[0] < -7700,
  );
  // Stage each landmark on its own approach, well outside its walkable area.
  const horizon = useGame((s) => s.playerPos[2] < 1720);
  const people = useGame((s) => s.playerPos[2] < 1580);
  const camp = useGame((s) => s.playerPos[2] < 1410);
  const horse = useGame((s) => s.playerPos[2] < 1250);
  const cemoro = useGame((s) => Math.hypot(s.playerPos[0] + 4000, s.playerPos[2] + 7510) < 1100);
  const crater = useGame((s) => Math.hypot(s.playerPos[0] + 5437, s.playerPos[2] + 5750) < 800);
  const summit = useGame((s) => Math.hypot(s.playerPos[0] + 5610, s.playerPos[2] + 9650) < 1000);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (!panorama) return;
    const zoom = camera.zoom;
    camera.zoom = zoom * 1.8;
    camera.updateProjectionMatrix();
    return () => {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    };
  }, [panorama, camera]);
  useEffect(() => {
    useGame.getState().setWaypoint(null);
  }, []);
  useFrame(() => {
    const game = useGame.getState(),
      [x, y, z] = game.playerPos;
    if (!inBromo(x, z) || game.pendingTeleport || ownVehicle()) return;
    if (
      y < elevation(x, z) - 6 ||
      x <= -9890 ||
      z <= -9890 ||
      x >= -910 ||
      z >= 3570 ||
      (z > -430 && x > -7430)
    )
      game.requestTeleport([-8500, 850.83, -1800]);
  });
  const [gradual] = useState(() => leavingPakis(useGame.getState().playerPos));
  const [grounded, ground] = useState(!gradual);
  const stage = useStages(grounded ? 9 : 0, gradual);
  const open = grounded && stage > 9;
  useEffect(() => {
    junction.open = open;
    return () => {
      junction.open = false;
    };
  }, [open]);
  const puddles = useMemo(bromoPuddles, []);
  useEffect(() => () => puddles[0]!.geometry.dispose(), [puddles]);
  return (
    <group name="Bromo">
      <Terrain gradual={gradual} onReady={() => ground(true)} />
      {cemoro && <CemoroRoadside />}
      {stage > 1 && <TollRails section="outer" />}
      <Suspense fallback={null}>
        {horizon && <Model url="/assets/bromo/horizon-0.glb" groundAlign={false} />}
        {people && <Model url="/assets/bromo/horizon-1.glb" groundAlign={false} />}
      </Suspense>
      {stage > 2 && malang && <MalangRoadside />}
      {stage > 3 && <Roadside />}
      {stage > 4 && <GroundCover />}
      {stage > 5 && <Puddles puddles={puddles} />}
      {stage > 5 && <SandTracks />}
      {summit && <SunriseTerrace />}
      {stage > 6 && <SeaOfMist />}
      {stage > 6 && <BromoRoadSigns />}
      <Sign
        x={-8452}
        z={-1844}
        yaw={2.18}
        label={"Jip, Reptil & Trail MX\nLainnya parkir di pos"}
      />
      {signed.map(([label, x, z]) =>
        label === "Gua Kaldera" ? (
          <Sign key={label} x={x + 9} z={z + 20} yaw={Math.PI / 2} label={label} />
        ) : (
          <Sign key={label} x={signX(x, z)} z={z} label={label} />
        ),
      )}
      {stage > 7 && approachingPakis && <BromoProps />}
      {crater && <CraterTrail />}
      {stage > 8 && <Plume />}
      <RangeCull x={post[0]} z={post[2]} range={950}>
        <Jemplang />
      </RangeCull>
      {people && <BromoPeople />}
      {stage > 8 && <Steam />}
      {camp && <Camp />}
      {stage > 9 && <PlayerCamps />}
      {horse && <HorseRide />}
      <Sign x={-4960} z={-6357} label="Naik Kuda" />
      {stage > 9 && <Obstacles />}
      <group position={[-5610, elevation(-5610, -9650) + 0.02, -9650]}>
        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[76, 46]} />
          <meshStandardMaterial
            color="#887e6e"
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        {Array.from({ length: 5 }, (_, j) => (
          <mesh key={j} position={[-30 + j * 5, 0.018, 14]}>
            <boxGeometry args={[0.13, 0.025, 7]} />
            <meshStandardMaterial color="#f1e6bf" />
          </mesh>
        ))}
      </group>
    </group>
  );
}
