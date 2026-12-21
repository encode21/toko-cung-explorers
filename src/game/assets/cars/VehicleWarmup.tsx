/** @jsxImportSource @/game/jsx */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Group, MeshStandardMaterial, type Mesh } from "three";
import { useChannels } from "@/net/channel-store";
import { OptionalAsset } from "../../engine/OptionalAsset";
import { LOW_QUALITY } from "../../engine/quality";
import { RoadBeams } from "../../traffic/VehicleLights";
import { vehicleBodyPaint } from "../StyledBatch";
import { makeBrakeKit } from "./brakes";
import { carReflections, makeCar } from "./car";
import { isVehicleMesh, makeRims } from "./rims";
import { loadPart, useCachedPart } from "./use-wheel-setup";
import {
  CITY_VEHICLES,
  LOBBY_VEHICLES,
  useVehicleWarmup,
  type WarmVehicle,
} from "./vehicle-warmup";

type Keep = (dispose: () => void) => void;
type WarmProps = WarmVehicle & { keep: Keep; onDone: () => void };
const isPart = ({ model }: WarmVehicle) => model === "rim" || model === "brake";

// Read from the same caches as the road renderer, including the workshop's separate loader.
function WarmPart({ url, ...props }: WarmProps) {
  const { source, status } = useCachedPart(url) ?? {};
  const { onDone } = props;
  useEffect(() => {
    if (status === "error") onDone();
  }, [status, onDone]);
  return source ? <Upload source={source} {...props} /> : null;
}

function WarmBody({ url, ...props }: WarmProps) {
  const { scene } = useGLTF(url, false);
  return <Upload source={scene} {...props} />;
}

function prepare(source: Group, model: WarmVehicle["model"]) {
  if (model === "rim") {
    const root = new Group();
    const rim = makeRims(source, undefined, carReflections());
    rim.mount(root, 1, 0.34);
    return { root, dispose: rim.dispose };
  }
  if (model === "brake") {
    const root = new Group(),
      caliper = new Group();
    root.add(caliper);
    const brakes = makeBrakeKit(source, undefined, carReflections());
    brakes.mount(root, caliper, 1, 0.34);
    return { root, dispose: brakes.dispose };
  }
  const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
  // Keep both stock and optional GT-R panels on the warmup clone.
  const made =
    model === "bike"
      ? null
      : makeCar(source, model, "#d7604b", lamps, undefined, undefined, "warmup");
  const root = made?.root ?? source.clone();
  if (!made)
    root.traverse((o) => {
      if (!isVehicleMesh(o) || Array.isArray(o.material)) return;
      o.castShadow = o.receiveShadow = true;
      if (o.material.name.startsWith("Paint.")) o.material = vehicleBodyPaint(!LOW_QUALITY);
      else if (o.material.name === "Headlight") o.material = lamps.front;
      else if (o.material.name === "TailLight") o.material = lamps.rear;
    });
  return {
    root,
    dispose() {
      made?.dispose();
      lamps.front.dispose();
      lamps.rear.dispose();
    },
  };
}

/** Draw each asset too small to see, with the shader variants used on the road. */
function Upload({ model, source, keep, onDone }: Omit<WarmProps, "url"> & { source: Group }) {
  const gl = useThree((s) => s.gl),
    scene = useThree((s) => s.scene),
    camera = useThree((s) => s.camera);
  const car = useMemo(() => {
    const { root, dispose } = prepare(source, model);
    const meshes: Mesh[] = [];
    root.traverse((o) => {
      if (!isVehicleMesh(o)) return;
      o.frustumCulled = false;
      o.visible = false;
      meshes.push(o);
    });
    return { root, meshes, dispose };
  }, [source, model]);
  const queue = useRef<Mesh[] | null>(null);
  useEffect(() => {
    keep(car.dispose);
    // The next draw finishes compilation. Async polling can outlive a channel's WebGL context.
    gl.compile(car.root, camera, scene);
    queue.current = [...car.meshes];
    return () => {
      queue.current = null;
    };
  }, [car, gl, camera, scene, keep]);
  useFrame(() => {
    if (!queue.current) return;
    // Behind the loading screen upload at once; during play spread it over frames.
    const count = useChannels.getState().playing ? 1 : Infinity;
    for (const mesh of queue.current.splice(0, count)) mesh.visible = true;
    if (!queue.current.length) {
      queue.current = null;
      // R3F renders synchronously after useFrame. Advance after this draw, without an idle frame.
      queueMicrotask(onDone);
    }
  });
  return (
    <primitive object={car.root} scale={1e-4} dispose={null}>
      {model === "city-car" && <RoadBeams kind={model} warmup />}
    </primitive>
  );
}

// Each lane overlaps shader compilation and upload with other ready models.
const LANES = 4;

export function VehicleWarmup({ vehicles }: { vehicles: boolean }) {
  const ready = useVehicleWarmup((s) => s.scene);
  // Parse cached bodies while the location mounts. GPU preparation still needs its lights.
  useEffect(() => {
    if (!vehicles || ready) return;
    let index = LOBBY_VEHICLES.length;
    let frame = requestAnimationFrame(function preload() {
      const asset = CITY_VEHICLES[index++];
      if (!asset || isPart(asset)) return;
      useGLTF.preload(asset.url, false);
      frame = requestAnimationFrame(preload);
    });
    return () => cancelAnimationFrame(frame);
  }, [vehicles, ready]);
  // three.js drops a shader with its last material, so keep them while this canvas lives.
  const kept = useRef<(() => void)[]>([]);
  const keep = useCallback<Keep>((dispose) => kept.current.push(dispose), []);
  useEffect(() => {
    const disposers = kept.current;
    return () => {
      disposers.splice(0).forEach((dispose) => dispose());
      useVehicleWarmup.setState(useVehicleWarmup.getInitialState());
    };
  }, []);
  if (!ready) return null;
  return Array.from({ length: LANES }, (_, start) => (
    <WarmLane key={start} start={start} keep={keep} />
  ));
}

function WarmLane({ start, keep }: { start: number; keep: Keep }) {
  const [index, setIndex] = useState(start);
  const lastFinished = useRef(-1);
  const next = CITY_VEHICLES[index];
  const finish = useCallback(
    (stalled = false) => {
      // A late render and its timeout must only advance the lane once.
      if (index <= lastFinished.current) return;
      lastFinished.current = index;
      useVehicleWarmup.setState((s) => ({ done: s.done + 1, stalled: s.stalled || stalled }));
      setIndex(index + LANES);
    },
    [index],
  );
  useEffect(() => {
    if (!next) return;
    const ahead = CITY_VEHICLES[index + LANES];
    if (ahead) {
      if (isPart(ahead)) void loadPart(ahead.url);
      else useGLTF.preload(ahead.url, false);
    }
    // A hung file must neither lock players out nor stall the rest of the queue.
    const timer = setTimeout(() => finish(true), 20_000);
    return () => clearTimeout(timer);
  }, [index, next, finish]);
  if (!next) return null;
  const Asset = isPart(next) ? WarmPart : WarmBody;
  return (
    <OptionalAsset
      key={next.url}
      onError={() => {
        if (!isPart(next)) useGLTF.clear(next.url);
        finish();
      }}
    >
      <Asset {...next} keep={keep} onDone={finish} />
    </OptionalAsset>
  );
}
