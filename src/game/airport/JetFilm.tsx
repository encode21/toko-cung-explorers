/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useRef } from "react";
import * as T from "three";
import { loadBromo } from "@/game/bromo/model";
import { applyResume } from "@/game/player/resume";
import { useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { useCharter, jetFilm, FILM_SECONDS, type Landing } from "./charter";
import { JetShadow } from "./JetShadow";
import { AircraftBeacon } from "./AircraftBeacon";
import { Model } from "../world/Model";
import { JET_PARK, RUNWAY } from "./model";

const PUSHBACK = 6,
  ROLL = 23,
  CLIMB = 35,
  DESCENT = 49;
const CLOUDS = 420;
const smooth = (t: number) => t * t * (3 - 2 * t);

// Taxi to 36. Straight sections follow the painted centre, with two 30 m bends.
const taxi = new T.CurvePath<T.Vector3>();
const point = (x: number, z: number) => new T.Vector3(x, 0, z);
taxi.add(new T.LineCurve3(point(3305, -3055), point(3305, -2520)));
taxi.add(new T.QuadraticBezierCurve3(point(3305, -2520), point(3305, -2490), point(3335, -2490)));
taxi.add(new T.LineCurve3(point(3335, -2490), point(3400, -2490)));
taxi.add(
  new T.QuadraticBezierCurve3(point(3400, -2490), point(RUNWAY, -2490), point(RUNWAY, -2520)),
);

const jet = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
const dir = new T.Vector3();

function advance(dt: number) {
  const t = (jetFilm.t = Math.min(FILM_SECONDS, jetFilm.t + dt));
  if (t < PUSHBACK) {
    const turn = (smooth(t / PUSHBACK) * Math.PI) / 2;
    jet.x = JET_PARK[0] + 61 * Math.sin(turn);
    jet.z = JET_PARK[1] - 61 * (1 - Math.cos(turn));
    jet.heading = Math.PI + turn;
    jet.y = jet.pitch = 0;
  } else if (t < ROLL) {
    const u = smooth((t - PUSHBACK) / (ROLL - PUSHBACK));
    const p = taxi.getPoint(u),
      d = taxi.getTangent(u);
    Object.assign(jet, { x: p.x, y: 0, z: p.z, heading: Math.atan2(-d.z, d.x), pitch: 0 });
  } else if (t < CLIMB) {
    const s = t - ROLL;
    const lift = Math.max(0, s - 6.5);
    Object.assign(jet, {
      x: RUNWAY,
      z: -2520 - 6 * s * s,
      y: 0.9 * lift * lift,
      pitch: 0.2 * smooth(Math.min(1, lift / 2)),
    });
    jet.heading = Math.PI / 2;
  } else {
    const turning = t > DESCENT - 6 ? 0.05 : 0;
    jet.heading += turning * dt;
    jet.x += Math.cos(jet.heading) * 120 * dt;
    jet.z -= Math.sin(jet.heading) * 120 * dt;
    const down = t > DESCENT;
    jet.y = Math.max(0, jet.y + (down ? -34 : 26) * dt);
    jet.pitch = down ? -0.15 : 0.2;
  }
  return t;
}

function shot(camera: T.Camera, t: number) {
  const { x, y, z, heading } = jet;
  dir.set(Math.cos(heading), 0, -Math.sin(heading));
  const side = new T.Vector3(dir.z, 0, -dir.x);
  const at = new T.Vector3(x, y + 3, z);
  const eye = new T.Vector3();
  if (t < PUSHBACK) eye.set(x - 29, 9, z - 28);
  else if (t < ROLL) eye.set(x, 17, z).addScaledVector(dir, -34).addScaledVector(side, 30);
  else if (t < ROLL + 7.5) eye.set(x + 38, 5, z - 17);
  else if (t < CLIMB) eye.set(x + 36, y + 4, z + 20);
  else if (t < DESCENT)
    eye
      .set(x, y + 11, z)
      .addScaledVector(dir, -48)
      .addScaledVector(side, 22);
  else
    eye
      .set(x, y + 6, z)
      .addScaledVector(dir, 42)
      .addScaledVector(side, -18);
  camera.position.copy(eye);
  camera.lookAt(at);
}

function Film({ landing }: { landing: Landing }) {
  const body = useRef<T.Group>(null);
  const shade = useRef<T.Group>(null);
  const deck = useRef<T.Mesh>(null);
  const done = useRef(false);
  const gearHeight = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    jetFilm.t = 0;
    advance(0);
    useGameUi.setState((s) => ({ panels: s.panels + 1 }));
    return () => useGameUi.setState((s) => ({ panels: Math.max(0, s.panels - 1) }));
  }, []);
  // Priority 1 runs after the player's camera and takes over drawing for the length of the film.
  useFrame(({ gl, scene, camera }, delta) => {
    const t = advance(Math.min(delta, 0.1));
    const g = body.current!;
    g.position.set(jet.x, jet.y, jet.z);
    g.rotation.set(0, jet.heading, jet.pitch, "YXZ");
    const gear = g.getObjectByName("Gear");
    if (gear) {
      gearHeight.current ??= gear.position.y;
      gear.position.y = gearHeight.current + Math.min(2.1, Math.max(0, (jet.y - 6) * 0.16));
      gear.visible = jet.y < 20;
    }
    const shadow = shade.current!;
    shadow.visible = t < CLIMB && jet.y < 5;
    if (shadow.visible) {
      shadow.position.set(jet.x, 0, jet.z);
      shadow.rotation.y = jet.heading;
      shadow.scale.setScalar(1 - jet.y / 5);
    }
    deck.current!.position.set(jet.x, CLOUDS, jet.z);
    shot(camera, t);
    gl.render(scene, camera);
    if (t >= FILM_SECONDS && !done.current) {
      done.current = true;
      void land(landing);
    }
  }, 1);
  return (
    <>
      <group ref={body}>
        <Model url="/assets/airport/CungAir.glb" groundAlign={false} />
        <AircraftBeacon />
      </group>
      <group ref={shade}>
        <JetShadow />
      </group>
      <mesh ref={deck} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[20000, 20000]} />
        <meshBasicMaterial
          color="#f2f5f8"
          transparent
          opacity={0.9}
          side={T.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

/** Dropping the film first would show the parked jet again while the loader is still arriving. */
async function land(landing: Landing) {
  try {
    await loadBromo();
    const lease = useChannels.getState().lease;
    if (lease) await applyResume({ ...lease, visit: null, resume: landing });
  } catch {
    useGame.getState().setToast("Pendaratan belum berhasil. Coba masuk kembali.");
  }
  useCharter.setState({ film: null, panel: false });
}

/** Taxi, take-off, climb and descent into Pakis, played for the owner and every passenger. */
export function JetFilm() {
  const landing = useCharter((s) => s.film);
  useEffect(() => () => useCharter.setState({ film: null, cabin: false, panel: false }), []);
  return landing ? (
    <Suspense fallback={null}>
      <Film landing={landing} />
    </Suspense>
  ) : null;
}
