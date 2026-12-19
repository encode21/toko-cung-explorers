/** @jsxImportSource @/game/jsx */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { MeshStandardMaterial, type Mesh } from "three";
import { useChannels } from "@/net/channel-store";
import { OptionalAsset } from "../../engine/OptionalAsset";
import { LOW_QUALITY } from "../../engine/quality";
import { useMobility } from "../../mobility/store";
import { isWoodenTruck } from "../../vehicles/engkel";
import { ENGKEL_BAK, carPath, isGlbCar, makeCar } from "./car";
import { isVehicleMesh } from "./rims";
import { CITY_VEHICLES, useVehicleWarmup, type WarmVehicle } from "./vehicle-warmup";

type Keep = (dispose: () => void) => void;

/** Draws one car too small to see: that parses it, compiles its shaders and uploads it to the GPU. */
function WarmCar({ model, url, keep, onDone }: WarmVehicle & { keep: Keep; onDone: () => void }) {
  const { scene: source } = useGLTF(url, false);
  const gl = useThree((s) => s.gl),
    scene = useThree((s) => s.scene),
    camera = useThree((s) => s.camera);
  const car = useMemo(() => {
    const front = new MeshStandardMaterial(),
      rear = new MeshStandardMaterial();
    const made = makeCar(source, model, "#d7604b", { front, rear });
    const meshes: Mesh[] = [];
    made.root.traverse((o) => {
      if (!isVehicleMesh(o)) return;
      o.frustumCulled = false;
      o.visible = false;
      meshes.push(o);
    });
    const dispose = () => {
      made.dispose();
      front.dispose();
      rear.dispose();
    };
    return { root: made.root, meshes, dispose };
  }, [source, model]);
  const queue = useRef<Mesh[] | null>(null);
  useEffect(() => {
    let live = true;
    keep(car.dispose);
    void gl.compileAsync(car.root, camera, scene).then(() => {
      if (live) queue.current = [...car.meshes];
    });
    return () => {
      live = false;
    };
  }, [car, gl, camera, scene, keep]);
  useFrame(() => {
    if (!queue.current) return;
    if (!queue.current.length) {
      queue.current = null;
      onDone();
      return;
    }
    // Behind the loading screen upload at once; during play spread it over frames.
    const count = useChannels.getState().playing ? 1 : Infinity;
    for (const mesh of queue.current.splice(0, count)) mesh.visible = true;
  });
  return <primitive object={car.root} scale={1e-4} dispose={null} />;
}

/** One car at a time: the city's regulars first, then whatever players in this channel drive. */
export function VehicleWarmup() {
  const ready = useVehicleWarmup((s) => s.scene);
  const [done, setDone] = useState<readonly string[]>([]);
  // A string keeps the selector stable across position updates.
  const driven = useMobility((s) =>
    (s.vehicles ?? [])
      .filter((v) => isGlbCar(v.model))
      .map((v) => `${v.model} ${isWoodenTruck(v.model, v.stockColor ?? v.color) ? "bak" : ""}`)
      .join(),
  );
  // three.js drops a shader with its last material, so keep them while this canvas lives.
  const kept = useRef<(() => void)[]>([]);
  const keep = useCallback<Keep>((dispose) => kept.current.push(dispose), []);
  useEffect(() => {
    const disposers = kept.current;
    return () => {
      disposers.splice(0).forEach((dispose) => dispose());
      useVehicleWarmup.setState({ scene: false, done: 0 });
    };
  }, []);
  useEffect(() => {
    useVehicleWarmup.setState({
      done: CITY_VEHICLES.filter((v) => done.includes(v.url)).length,
    });
  }, [done]);
  if (!ready) return null;
  const next = [
    ...CITY_VEHICLES,
    ...driven.split(",").flatMap((entry): WarmVehicle[] => {
      const [model = "", bed] = entry.split(" ");
      if (!isGlbCar(model)) return [];
      return [{ model, url: bed ? ENGKEL_BAK : carPath(model, LOW_QUALITY) }];
    }),
  ].find((v) => !done.includes(v.url));
  if (!next) return null;
  const finish = () => setDone((urls) => [...urls, next.url]);
  return (
    <OptionalAsset key={next.url} onError={finish}>
      <WarmCar {...next} keep={keep} onDone={finish} />
    </OptionalAsset>
  );
}
