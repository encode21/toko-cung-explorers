/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useRef } from "react";
import * as T from "three";
import { loadBromo } from "@/game/bromo/model";
import { applyResume } from "@/game/player/resume";
import { useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { useCharter, type Landing } from "./charter";
import { Piece } from "./Piece";
import { JET_PARK } from "./model";

export const FILM_SECONDS = 50;
/** Seconds into the film at which the jet leaves the ground. */
const ROLL = 12;
const CLIMB = 24;
const DESCENT = 38;
const CLOUDS = 650;

/** Apron to the runway threshold: the nose faces +x, so the jet makes a U-turn east of the stairs. */
const taxi = new T.CatmullRomCurve3(
  [
    [JET_PARK[0], JET_PARK[1]],
    [3085, -2985],
    [3115, -2950],
    [3080, -2915],
    [3000, -2915],
    [2900, -2925],
    [2840, -2960],
    [2820, -3000],
  ].map(([x, z]) => new T.Vector3(x, 0, z)),
  false,
  "centripetal",
);
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Shared with the HUD: the skip button sets t to FILM_SECONDS. */
export const jetFilm = { t: 0 };
const jet = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
const dir = new T.Vector3();

function advance(dt: number) {
  const t = (jetFilm.t = Math.min(FILM_SECONDS, jetFilm.t + dt));
  if (t < ROLL) {
    const u = smooth(t / ROLL);
    const p = taxi.getPoint(u),
      d = taxi.getTangent(u);
    Object.assign(jet, { x: p.x, y: 0, z: p.z, heading: Math.atan2(-d.z, d.x), pitch: 0 });
  } else if (t < CLIMB) {
    const s = t - ROLL;
    const lift = Math.max(0, s - 6.5);
    Object.assign(jet, {
      x: 2820,
      z: -3000 - 6 * s * s,
      y: 0.9 * lift * lift,
      pitch: lift > 0 ? 0.2 : 0,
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
  if (t < ROLL) eye.set(3105, 4, -3018);
  else if (t < CLIMB) eye.set(2850, 2.5, -3180);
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
  const deck = useRef<T.Mesh>(null);
  const done = useRef(false);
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
        <Piece name="18.4.Airplane" at={[0, 0]} solid={false} />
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
  useEffect(() => () => useCharter.setState({ film: null }), []);
  return landing ? (
    <Suspense fallback={null}>
      <Film landing={landing} />
    </Suspense>
  ) : null;
}
