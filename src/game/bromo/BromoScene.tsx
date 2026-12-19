/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { useBromoTrip } from "./trip";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { naturalPineGeometry } from "../world/natural-tree-geometry";
import { MountainLantern } from "../mountain/MountainLantern";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { Model } from "../world/Model";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { useSceneTime } from "../time/scene-time";
import { ownVehicle, renderedVehicles } from "../vehicles/runtime";
import { reducedMotion } from "../vehicles/visual";
import {
  canExploreBromo,
  elevation,
  routes,
  landmarks,
  nearRoad,
  pavedFrom,
  inBromo,
  type Point,
} from "./model";
import { BromoPeople } from "./People";
import { postBuildings, postZ } from "./places";
import { BromoProps } from "./Props";
import { puff } from "./puff";
import { Steam } from "./Steam";
import { Terrain } from "./Terrain";
import { CemoroRoadside } from "./CemoroRoadside";
import { TollCars } from "./TollCars";
import { TollRails } from "./TollRails";
import { SandTracks } from "./SandTracks";
import { touchingSand } from "./tire-tracks";
import { dustStrength } from "./sand-material";
import { TollGate } from "./TollGate";
import { Camp } from "./Camp";
import { HorseRide } from "./HorseRide";
import { Obstacles } from "./Obstacles";
import { atStop, gravel } from "./track";

const pine = naturalPineGeometry();
const farPine = new T.ConeGeometry(2.2, 5.5, 7).translate(0, 4.8, 0);
const chip = new T.IcosahedronGeometry(0.07, 0);
const chipStone = new T.MeshStandardMaterial({ color: "#6a635c", roughness: 1 });
const trunk = new T.CylinderGeometry(0.13, 0.31, 1, 6);

/** Keep trees clear of stalls and viewpoints. */
const stops = [
  [-5610, -9650, 48],
  [-5880, -9330, 34],
  [-5925, -9470, 34],
  [-6850, -8640, 34],
  [-7200, -8324, 55],
] as const;

function Roadside() {
  const { trees, wood, props } = useMemo(() => {
    let seed = 451;
    const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const trees: OutdoorPart[] = [],
      wood: OutdoorPart[] = [],
      props: OutdoorPart[] = [];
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
          if (sandy && atStop(u, v)) continue;
          if (sandy && i % 6 === 0)
            props.push({
              p: [u, elevation(u, v) + 0.6, v],
              s: [0.2, 1.4, 0.2],
              ry: angle,
              color: "#e9e5da",
            });
          const village =
            (road === routes.malang &&
              (Math.abs(z - 1320) < 200 || Math.abs(z + 810) < 130 || Math.abs(z - 380) < 130)) ||
            (road === routes.cemoro && z < -7580);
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
        }
      });
    }
    return { trees, wood, props };
  }, []);
  return (
    <>
      <MountainNatureBatch
        geometry={pine}
        items={trees}
        name="Cemara Tengger"
        wind
        distance={180}
      />
      <MountainNatureBatch
        geometry={farPine}
        items={trees}
        name="Cemara jauh"
        minimumDistance={150}
        distance={940}
      />
      <MountainNatureBatch
        geometry={trunk}
        items={wood}
        name="Batang"
        distance={940}
        surface="bark"
      />
      <OutdoorBatch items={props} shadows={false} />
    </>
  );
}

/** The 68 m concrete stairway to the crater and the railing along its rim. */
function Trail() {
  const details = useMemo(() => {
    const parts: OutdoorPart[] = [];
    const rail = (a: Point, b: Point, side: number, color: string) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]),
        yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      const spot = (t: number): [number, number, number] => {
        const x = a[0] + (b[0] - a[0]) * t + side * Math.cos(yaw),
          z = a[1] + (b[1] - a[1]) * t - side * Math.sin(yaw);
        return [x, elevation(x, z), z];
      };
      const n = Math.max(1, Math.round(length / 2));
      for (let i = 0; i < n; i++) {
        const p = spot(i / n),
          q = spot((i + 1) / n);
        const run = length / n,
          rise = q[1] - p[1];
        parts.push({ p: [p[0], p[1] + 0.45, p[2]], s: [0.13, 1.3, 0.13], color });
        for (const h of [0.6, 1.05])
          parts.push({
            p: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + h, (p[2] + q[2]) / 2],
            s: [0.07, 0.07, Math.hypot(run, rise) + 0.05],
            ry: yaw,
            rx: -Math.atan2(rise, run),
            color,
          });
      }
    };
    const top = routes.walk.reduce((best, p, i) => {
      const d = (q: Point) => Math.hypot(q[0] + 5446, q[1] + 5717);
      return d(p) < d(routes.walk[best]!) ? i : best;
    }, 0);
    const foot: Point = [-5428, -5783],
      head: Point = [-5446, -5717];
    const yaw = Math.atan2(head[0] - foot[0], head[1] - foot[1]),
      length = Math.hypot(head[0] - foot[0], head[1] - foot[1]);
    const count = Math.round(length / 0.36);
    for (let i = 0; i < count; i++) {
      const x = foot[0] + ((head[0] - foot[0]) * i) / count,
        z = foot[1] + ((head[1] - foot[1]) * i) / count;
      parts.push({
        p: [x, elevation(x, z) - 0.12, z],
        s: [4.2, 0.42, 0.37],
        ry: yaw,
        color: i % 2 ? "#a9a39a" : "#9b958c",
      });
    }
    for (const side of [-2.15, 0, 2.15]) rail(foot, head, side, "#d8b44c");
    // Stay on the crater side (south) of the rim path.
    for (let i = top + 1; i < routes.walk.length - 1; i++)
      rail(routes.walk[i]!, routes.walk[i + 1]!, 2.4, "#b9b4aa");
    return parts;
  }, []);
  return <OutdoorBatch items={details} shadows={false} />;
}

/** How thick the valley mist is here, 0 to 1: thickest at dawn, drifting in banks. */
function mistAt(x: number, y: number, z: number, minutes: number, t: number) {
  const morning = Math.max(0, 1 - Math.max(0, Math.abs(minutes - 390) - 120) / 120);
  const bank = 0.5 + 0.5 * Math.sin(x * 0.0021 + t * 0.011) * Math.cos(z * 0.0017 - t * 0.007);
  // The sand sea lies near 650 m. Viewpoints above it look down on the mist.
  const valley = z < -1300 ? T.MathUtils.clamp((1010 - y) / 260, 0, 1) : 0;
  const forest = z >= -1300 ? T.MathUtils.clamp((y - 480) / 200, 0, 0.55) : y < 1150 ? 0.3 : 0.05;
  return Math.max(valley, forest) * (0.35 + 0.4 * morning + 0.2 * bank);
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
      const a = (t * 0.046 + i / 18) % 1;
      m.position.set(210 * a * a, 360 * a, 24 * Math.sin(a * 5 + i));
      m.scale.setScalar(90 + 250 * a);
      (m as T.Sprite).material.opacity = 0.62 * Math.min(1, a * 8) * (1 - a);
    });
    const car = ownVehicle();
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
            (i % 2 ? 1 : -1) * (0.85 + a * (0.3 + (i % 3) * 0.5)),
            0.12 + 4 * a * (1 - a) * (0.25 + (i % 4) * 0.16) * force,
            (i % 4 < 2 ? -1.4 : 1.2) - a * (1.5 + (i % 5) * 0.5) * force,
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
      m.position.set((i % 2 ? 1 : -1) * (0.84 + a * 0.65), a * 0.92, -1.52 - a * p.speed * 0.48);
      m.scale.setScalar(1 + a * 3.4);
      (m as T.Sprite).material.opacity = dry * 0.4 * (1 - a);
    });
  });
  return (
    <>
      <group ref={smoke} position={[-5423, 645, -5499]}>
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
  return (
    <group position={[x, y, z]} rotation-y={yaw}>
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
export default function BromoScene() {
  const panorama = useBromoTrip((s) => s.panorama);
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
  return (
    <group name="Bromo">
      <Terrain />
      <SandTracks />
      <CemoroRoadside />
      <TollRails />
      <Suspense fallback={null}>
        <TollCars />
      </Suspense>
      <Model url="/assets/bromo/horizon-0.glb" groundAlign={false} />
      <Model url="/assets/bromo/horizon-1.glb" groundAlign={false} />
      <Roadside />
      <TollGate booth="pakis" />
      <group position={[-5590, 1260, -9629]}>
        <mesh position-y={-0.03}>
          <boxGeometry args={[16, 0.2, 9]} />
          <meshStandardMaterial color="#856f55" />
        </mesh>
        {[-8, -6, -4, -2, 0, 2, 4, 6, 8].map((i) => (
          <mesh key={i} position={[i, 0.58, 4]}>
            <boxGeometry args={[0.17, 1.2, 0.17]} />
            <meshStandardMaterial color="#534639" />
          </mesh>
        ))}
        {[0.6, 1.16].map((y) => (
          <mesh key={y} position={[0, y, 4]}>
            <boxGeometry args={[16, 0.13, 0.14]} />
            <meshStandardMaterial color="#c59051" />
          </mesh>
        ))}
        <Text
          position={[0, 0.8, 3.91]}
          rotation-y={Math.PI}
          fontSize={0.47}
          outlineWidth={0.05}
          outlineColor="#3a3028"
        >
          BATOK • BROMO • SEMERU
        </Text>
      </group>
      <Sign x={-8488} z={3300} label="Jakarta ↑" />
      <Sign x={-8511} z={-1737} label="Parkir • Sewa jip" />
      <Sign
        x={-8452}
        z={-1844}
        yaw={2.18}
        label={"Khusus jip & Ford Raptor\nMobil lain parkir di pos"}
      />
      {signed.map(([label, x, z]) => (
        <Sign key={label} x={signX(x, z)} z={z} label={label} />
      ))}
      <BromoProps />
      <Trail />
      <Plume />
      {postBuildings.map(([id, name, x]) => (
        <group key={id} position={[x, 850, postZ]}>
          <Text fontSize={0.5} position={[0, 3.62, 5.43]} color="#fff6dc">
            {name}
          </Text>
          <MountainLantern position={[5.6, 0, 5.9]} active />
        </group>
      ))}
      <BromoPeople />
      <Steam />
      <Camp />
      <HorseRide />
      <Sign x={-4960} z={-6357} label="Naik Kuda" />
      <Obstacles />
      {[-8500, -5610].map((x, i) => {
        const z = [-1800, -9650][i]!;
        return (
          <group key={x} position={[x, elevation(x, z) + 0.054, z]}>
            <mesh rotation-x={-Math.PI / 2}>
              <planeGeometry args={[76, 46]} />
              <meshStandardMaterial color="#887e6e" />
            </mesh>
            {Array.from({ length: 13 }, (_, j) => (
              <mesh key={j} position={[-30 + j * 5, 0.018, 14]}>
                <boxGeometry args={[0.13, 0.025, 7]} />
                <meshStandardMaterial color="#f1e6bf" />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}
