/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  CatmullRomCurve3,
  DefaultLoadingManager,
  DirectionalLight,
  PCFShadowMap,
  Vector3,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  House,
  Clover,
  Layers2,
  Moon,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Route,
  Sun,
  RotateCw,
  Store,
} from "lucide-react";
import { Jakarta } from "@/game/world/JakartaScene";
import {
  SEMANGGI,
  SEMANGGI_BRIDGE,
  SEMANGGI_RAMPS,
  SEMANGGI_FLYOVERS,
  type Ramp,
} from "@/game/world/jakarta";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { useSceneTime } from "@/game/time/scene-time";
import { describeTime } from "@/game/time/model";
import { sceneLighting, updateSceneLighting } from "@/game/time/lighting";
import lawn from "../../../public/assets/mountain/forest-ground.webp?inline";
import "./preview.css";

DefaultLoadingManager.setURLModifier((url) =>
  url === "/assets/mountain/forest-ground.webp" ? lawn : url,
);

// Follow the level and curves of the actual deck. Offset the bridge camera
// onto the left carriageway and leave the last metres for looking ahead.
function deckPath(road: Ramp, offset = 0) {
  return new CatmullRomCurve3(
    road.points.map(([x, z], i) => new Vector3(x, road.heights[i]! + 2.25, z + offset)),
  );
}

const views = [
  { title: "Simpang Susun Semanggi", label: "Udara", Icon: Clover, seconds: 38 },
  { title: "Sudirman ke arah selatan", label: "Bawah", Icon: Route, seconds: 14 },
  {
    title: "Jalan layang Gatot Subroto",
    label: "Atas",
    Icon: Layers2,
    seconds: 19,
    path: deckPath(SEMANGGI_BRIDGE, -4.8),
  },
  {
    title: "Putaran Semanggi",
    label: "Putar",
    Icon: RotateCw,
    seconds: 18,
    path: deckPath(SEMANGGI_RAMPS.find((r) => r.kind === "loop" && r.heights[0] === 0)!),
  },
  { title: "Gang Pelita, Mampang", label: "Gang", Icon: House, seconds: 15 },
  { title: "Ruko Jalan Bangka Raya", label: "Ruko", Icon: Store, seconds: 13 },
  {
    title: "Lingkar luar Semanggi",
    label: "Lingkar",
    Icon: Orbit,
    seconds: 30,
    path: deckPath(SEMANGGI_FLYOVERS[1]!),
  },
];

function placeCamera(controls: OrbitControls, view: number, t: number, aspect: number) {
  const { x, z } = SEMANGGI;
  const position = controls.object.position;
  const target = controls.target;
  const path = views[view]!.path;
  if (view === 0) {
    const angle = 0.95 + t * Math.PI * 2;
    const zoom = Math.max(1, 0.94 / aspect);
    position.set(x + Math.sin(angle) * 103 * zoom, 252 * zoom, z + Math.cos(angle) * 103 * zoom);
    target.set(x, 0, z);
  } else if (path) {
    const start = view === 2 ? 0.12 : 0;
    const progress = start + (0.97 - start) * t;
    path.getPointAt(progress, position);
    path.getPointAt(progress + 3 / path.getLength(), target);
    target.y -= 0.07;
  } else if (view === 1) {
    position.set(x + 4.8, 2.05, z - 38 + t * 120);
    target.set(position.x, position.y + 0.07, position.z + 3);
  } else {
    const gang = view === 4;
    position.set(gang ? 166 : 252.4, 2.3, gang ? -123 - 70 * t : -110 - 90 * t);
    target.set(position.x, position.y + 0.03, position.z - 3);
  }
  controls.update();
}

type View = { index: number; reset: number };
type Props = {
  view: View;
  playing: boolean;
  stop: () => void;
};

function Camera({ view, playing, stop }: Props) {
  const { camera, gl, invalidate, size } = useThree();
  const orbit = useRef<OrbitControls>(null);
  const progress = useRef(0);
  const aspect = size.width / size.height;
  useLayoutEffect(() => {
    camera.near = view.index === 0 ? 3 : 0.1;
    camera.updateProjectionMatrix();
    const controls = new OrbitControls(camera, gl.domElement);
    orbit.current = controls;
    controls.addEventListener("change", () => invalidate());
    controls.addEventListener("start", stop);
    controls.enablePan = view.index === 0;
    controls.minDistance = view.index === 0 ? 15 : 0.7;
    controls.maxDistance = view.index === 0 ? 580 : 5;
    controls.minPolarAngle = view.index === 0 ? 0.001 : 0.3;
    controls.maxPolarAngle = view.index === 0 ? Math.PI * 0.48 : Math.PI * 0.59;
    progress.current = 0;
    placeCamera(controls, view.index, 0, aspect);
    return () => controls.dispose();
  }, [camera, gl, invalidate, view, aspect, stop]);
  useFrame((_, dt) => {
    if (!playing || !orbit.current) return;
    const duration = views[view.index]!.seconds;
    if (progress.current >= 1) progress.current = 0;
    progress.current = Math.min(1, progress.current + Math.min(dt, 0.1) / duration);
    placeCamera(orbit.current, view.index, progress.current, aspect);
    if (progress.current >= 1) stop();
    else invalidate();
  });
  useEffect(() => {
    if (playing) invalidate();
  }, [playing, invalidate]);
  return null;
}

function Light({ night, index }: { night: boolean; index: number }) {
  const sun = useRef<DirectionalLight>(null);
  const invalidate = useThree((state) => state.invalidate);
  const minutes = night ? 19 * 60 : 9 * 60 + 45;
  useLayoutEffect(() => {
    updateSceneLighting(minutes);
    useSceneTime.setState({ ...describeTime(minutes), mode: "FIXED_TIME" });
    const light = sun.current!;
    light.target.position.set(SEMANGGI.x, 0, SEMANGGI.z);
    if (index === 4 || index === 5) light.target.position.set(index === 4 ? 166 : 254, 0, -155);
    light.target.updateMatrixWorld();
    light.position.copy(sceneLighting.direction).multiplyScalar(370).add(light.target.position);
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
    invalidate();
  }, [minutes, index, invalidate]);
  const extent = [185, 92, 155, 86, 72, 72, 155][index]!;
  const color = night ? "#435376" : "#bfdef3";
  const aerial = index === 0;
  const size = useThree((state) => state.size);
  const zoom = Math.max(1, (0.94 * size.height) / size.width);
  return (
    <>
      <color attach="background" args={[color]} />
      <fog attach="fog" args={[color, aerial ? 288 * zoom : 65, aerial ? 815 * zoom : 375]} />
      <SkyEnvironment />
      <hemisphereLight
        color={night ? "#9fb4e0" : "#e3f3ff"}
        groundColor="#a59782"
        intensity={night ? 0.75 : 1.32}
      />
      <ambientLight color={night ? "#a5c6ff" : "#fff3ec"} intensity={night ? 0.57 : 0.46} />
      <directionalLight
        ref={sun}
        intensity={night ? 0 : 2.08}
        color="#fff0d5"
        castShadow={!night}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-extent}
        shadow-camera-right={extent}
        shadow-camera-top={extent}
        shadow-camera-bottom={-extent}
        shadow-camera-near={1}
        shadow-camera-far={720}
        shadow-bias={-0.00012}
        shadow-normalBias={0.045}
        shadow-radius={2}
      />
    </>
  );
}

export function Preview() {
  const [view, setView] = useState({ index: 0, reset: 0 });
  const [playing, setPlaying] = useState(false);
  const [night, setNight] = useState(false);
  const stop = useRef(() => setPlaying(false)).current;
  const select = (index: number) => {
    setView({ index, reset: view.reset + 1 });
    stop();
  };
  const DaylightIcon = night ? Sun : Moon;
  const TourIcon = playing ? Pause : Play;
  return (
    <>
      <Canvas
        shadows={{ type: PCFShadowMap }}
        camera={{ position: [-140, 208, -366], fov: 55, near: 0.1, far: 1200 }}
        dpr={[1, 1.5]}
        frameloop="demand"
        fallback={<p>Gunakan browser dengan WebGL 2 untuk membuka peta 3D.</p>}
        onCreated={({ invalidate }) => {
          DefaultLoadingManager.onLoad = invalidate;
        }}
      >
        <Camera view={view} playing={playing} stop={stop} />
        <Jakarta />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, -480]}>
          <planeGeometry args={[4000, 4000]} />
          <meshStandardMaterial color="#679eae" />
        </mesh>
        <Light night={night} index={view.index} />
      </Canvas>
      <header>
        <section aria-live="polite">
          <small>Toko Cung Explorer</small>
          <h1>{views[view.index]!.title}</h1>
        </section>
        <button
          aria-label={night ? "Siang" : "Malam"}
          title={night ? "Siang" : "Malam"}
          onClick={() => setNight(!night)}
        >
          <DaylightIcon />
        </button>
        <button
          aria-label="Atur ulang kamera"
          title="Atur ulang kamera"
          onClick={() => select(view.index)}
        >
          <RotateCcw />
        </button>
      </header>
      <footer>
        <p>Geser untuk memutar · Cubit atau gulir untuk zoom</p>
        <div>
          <nav aria-label="Sudut pandang">
            {views.map(({ label, Icon }, i) => (
              <button key={label} aria-pressed={i === view.index} onClick={() => select(i)}>
                <Icon />
                {label}
              </button>
            ))}
          </nav>
          <button
            className="tour"
            aria-label={playing ? "Jeda tur" : "Mulai tur"}
            onClick={() => setPlaying(!playing)}
          >
            <TourIcon fill="currentColor" />
            <span>{playing ? "Jeda" : "Tur"}</span>
          </button>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
