/** @jsxImportSource @/game/jsx */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  Box2,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Texture,
  type WebGLRenderer,
} from "three";
import type { GLTFLoader } from "three-stdlib";
import { vehicleBitmaps } from "./vehicle-bitmaps";
import { MeshoptDecoder as meshopt } from "three/addons/libs/meshopt_decoder.module.js";
import { useChannels } from "@/net/channel-store";
import { OptionalAsset } from "../../engine/OptionalAsset";
import { FAST_TABLET, LOW_QUALITY, MOBILE_TABLET } from "../../engine/quality";
import { PATROL_WAGON } from "../../traffic/patrol-car";
import { RoadBeams } from "../../traffic/VehicleLights";
import { vehicleParts, type VehiclePart } from "../vehicles";
import { dissolvingPaint, PendingBody, StyledBatch, vehicleBodyPaint } from "../StyledBatch";
import { VehiclePlates } from "../VehiclePlates";
import { makeBrakeKit } from "./brakes";
import { carReflections, makeCar } from "./car";
import { isVehicleMesh, makeRims } from "./rims";
import { forgetPart, loadPart, useCachedPart } from "./use-wheel-setup";
import { useVehicleAsset, warmCopies } from "./vehicle-memory";
import {
  CITY_VEHICLES,
  finishWarm,
  LOBBY_VEHICLES,
  useVehicleWarmup,
  vehicleCacheComplete,
  type WarmVehicle,
} from "./vehicle-warmup";

type WarmProps = WarmVehicle & { onDone: () => void };
const isPart = ({ model }: WarmVehicle) => model === "rim" || model === "brake";
const onDemandAsset = (url: string) => !CITY_VEHICLES.some((asset) => asset.url === url);
const PLAYER_BATCH = 4;

// Decode compressed bodies off the game thread, only once a player requests one.
let triedWorker = false;
function vehicleDecoder(loader: GLTFLoader) {
  if (FAST_TABLET) loader.register(vehicleBitmaps);
  if (!triedWorker && typeof Worker !== "undefined") {
    triedWorker = true;
    try {
      meshopt.useWorkers(1);
    } catch {
      // Embedded browsers can block blob workers. The decoder also runs inline.
    }
  }
  loader.setMeshoptDecoder(meshopt);
}

// Read from the same caches as the road renderer, including the workshop's separate loader.
function WarmPart({ url, ...props }: WarmProps) {
  const { source, status } = useCachedPart(url) ?? {};
  const { onDone } = props;
  useVehicleAsset(url, source, forgetPart);
  useEffect(() => {
    if (!status) void loadPart(url);
    else if (status === "error") onDone();
  }, [url, status, onDone]);
  return source ? <Upload url={url} source={source} {...props} /> : null;
}

function WarmBody({ url, ...props }: WarmProps) {
  const onDemand = onDemandAsset(url);
  const { scene } = useGLTF(url, false, !onDemand, onDemand ? vehicleDecoder : undefined);
  useVehicleAsset(url, scene, useGLTF.clear);
  return <Upload url={url} source={scene} {...props} />;
}

function prepare(
  source: Group,
  model: WarmVehicle["model"] | "jeep",
  bodyKit?: number,
  patrol?: boolean,
) {
  if (model === "jeep") {
    // Clone visibility only. Hardtop shares the geometry and materials with the GLTF cache.
    const root = source.clone();
    root.traverse((o) => {
      if (isVehicleMesh(o)) o.castShadow = o.receiveShadow = true;
    });
    return { root, dispose() {} };
  }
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
  // Use each variant's own rig and keep both stock and optional GT-R panels.
  const made =
    model === "bike"
      ? null
      : makeCar(
          source,
          model,
          "#d7604b",
          lamps,
          undefined,
          { bodyKit },
          patrol ? PATROL_WAGON : undefined,
          "warmup",
        );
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

// A single 4K decal can block a frame for over 100 ms, even on a one-mesh batch.
// Allocate the original texture once and copy its pixels a strip at a time.
function* uploadLargeMaps(gl: WebGLRenderer, meshes: Mesh[]) {
  if (typeof ImageBitmap === "undefined") return;
  for (const { material } of meshes) {
    for (const map of Object.values(material)) {
      if (!(map instanceof Texture) || gl.properties.has(map)) continue;
      const image = map.image;
      if (!(image instanceof ImageBitmap) || map.flipY) continue;
      const { width, height } = image;
      if (width * height <= 1024 ** 2 || Math.max(width, height) > gl.capabilities.maxTextureSize)
        continue;
      const source = new Texture(image);
      const region = new Box2();
      const rows = Math.floor((768 * 1024) / width);
      const mipmaps = map.generateMipmaps;
      let complete = false;
      try {
        map.source.dataReady = false;
        gl.initTexture(map);
        map.source.dataReady = true;
        for (let y = 0; y < height; y += rows) {
          region.min.set(0, y);
          region.max.set(width, Math.min(y + rows, height));
          map.generateMipmaps = mipmaps && region.max.y === height;
          gl.copyTextureToTexture(source, map, region, region.min);
          map.generateMipmaps = mipmaps;
          complete = region.max.y === height;
          yield;
        }
      } finally {
        map.source.dataReady = true;
        map.generateMipmaps = mipmaps;
        if (!complete) map.needsUpdate = true;
      }
    }
  }
}

// Four meshes can reference six or more new images. Upload before drawing so even
// a single multi-map material can span frames, including Safari's HTML images.
function uploadTabletMaps(gl: WebGLRenderer, meshes: Mesh[], start: number, end: number) {
  let remaining = 2;
  for (let i = start; i < end; i++) {
    for (const map of Object.values(meshes[i]!.material)) {
      if (!(map instanceof Texture) || gl.properties.has(map)) continue;
      if (
        !(map.image instanceof HTMLImageElement) &&
        !(typeof ImageBitmap !== "undefined" && map.image instanceof ImageBitmap)
      )
        continue;
      if (!remaining) return i;
      gl.initTexture(map);
      remaining--;
    }
  }
  return end;
}

// The pickup uses procedural parts, so it never enters the GLB queue on its own.
function PickupShaders() {
  const parts = useMemo(() => vehicleParts("pickup", "#f4f1ea"), []);
  return (
    <StyledBatch
      items={parts}
      animate={(p: VehiclePart) => p.wheel !== undefined || p.door !== undefined}
    />
  );
}

// Stand-ins use this shader when a car arrives. Compile it before then.
const keptPaint = dissolvingPaint();
function DissolveShader() {
  const parts = useMemo(() => vehicleParts("city-car", "#fff").slice(0, 1), []);
  return <PendingBody items={parts} material={keptPaint} />;
}

// The rental jeep needs the mountain lighting, after the city warmup has finished.
export function WarmJeep({ urls }: { urls: string[] }) {
  const body = useGLTF(urls[0]!);
  const wheel = useGLTF(urls[1]!);
  const [index, setIndex] = useState(0);
  const next = useCallback(() => setIndex((i) => i + 1), []);
  const source = [body, wheel][index]?.scene;
  return source ? (
    <Upload key={index} model="jeep" url={urls[index]!} source={source} onDone={next} />
  ) : null;
}

/** Draw each asset too small to see, with the shader variants used on the road. */
function Upload({
  model,
  bodyKit,
  patrol,
  npcTraffic,
  url,
  source,
  onDone,
}: Omit<WarmProps, "model"> & { model: WarmVehicle["model"] | "jeep"; source: Group }) {
  const gl = useThree((s) => s.gl),
    scene = useThree((s) => s.scene),
    camera = useThree((s) => s.camera);
  const car = useMemo(() => {
    const { root, dispose } = prepare(source, model, bodyKit, patrol);
    const meshes: Mesh[] = [];
    root.traverse((o) => {
      if (!isVehicleMesh(o)) return;
      o.frustumCulled = false;
      o.visible = false;
      meshes.push(o);
    });
    return { root, meshes, dispose };
  }, [source, model, bodyKit, patrol]);
  const cursor = useRef(-1);
  const onDemand = onDemandAsset(url);
  const tabletUpload = onDemand && MOBILE_TABLET;
  const parallel = tabletUpload && gl.extensions.has("KHR_parallel_shader_compile");
  // Without completion polling, a first draw can still block on unfinished shaders.
  const batch = !onDemand || npcTraffic ? 8 : MOBILE_TABLET && !parallel ? 2 : PLAYER_BATCH;
  const preparation = useRef<Generator<void, void> | null>(null);
  useEffect(() => {
    // Only the common traffic bodies need to be prepared again under Bromo's lights.
    if (model !== "jeep")
      warmCopies.set(url, {
        dispose: car.dispose,
        ...(LOBBY_VEHICLES.some((a) => a.url === url) && { traffic: car.root }),
      });
    const programs = new Set<{ isReady(): boolean }>();
    function compile(group: Group) {
      for (const material of gl.compile(group, camera, scene)) {
        const { currentProgram } = gl.properties.get(material) as {
          currentProgram?: { isReady(): boolean };
        };
        if (currentProgram) programs.add(currentProgram);
      }
    }
    if (!onDemand) compile(car.root);
    function* prepareUpload() {
      if (tabletUpload) {
        // Submit shaders ahead of the first draw even if the driver can't report readiness.
        const unique = new Map(car.meshes.map((m) => [m.material, m]));
        const batch = new Group();
        for (const mesh of unique.values()) {
          batch.add(new Mesh(mesh.geometry, mesh.material));
          if (model === "rim" || model === "brake")
            batch.add(new InstancedMesh(mesh.geometry, mesh.material, 1));
          if (batch.children.length < PLAYER_BATCH) continue;
          compile(batch);
          batch.clear();
          yield;
        }
        if (batch.children.length) compile(batch);
      }
      yield* uploadLargeMaps(gl, car.meshes);
      for (const program of programs) while (!program.isReady()) yield;
    }
    preparation.current = prepareUpload();
    cursor.current = 0;
    return () => {
      preparation.current?.return();
      cursor.current = -1;
    };
  }, [car, gl, camera, scene, url, onDemand, tabletUpload, model]);
  useFrame(() => {
    const start = cursor.current;
    if (start < 0) return;
    const background =
      model === "jeep" || useVehicleWarmup.getState().cached || useChannels.getState().playing;
    if (background && !start && !preparation.current?.next().done) return;
    // Hide the previous batch so the final frame never redraws the entire car.
    let end = background ? Math.min(start + batch, car.meshes.length) : car.meshes.length;
    if (background && tabletUpload) end = uploadTabletMaps(gl, car.meshes, start, end);
    for (let i = Math.max(0, start - batch); i < end; i++) car.meshes[i]!.visible = i >= start;
    cursor.current = end;
    if (end === car.meshes.length) {
      cursor.current = -1;
      // R3F renders synchronously after useFrame. Advance after this draw, without an idle frame.
      queueMicrotask(onDone);
    }
  });
  return (
    <primitive object={car.root} scale={1e-4} dispose={null}>
      {MOBILE_TABLET && model === "city-car" && <PickupShaders />}
      {model === "city-car" && <DissolveShader />}
      {model === "city-car" && <RoadBeams kind={model} warmup />}
      {model === "city-car" && <VehiclePlates model={model} warmup />}
    </primitive>
  );
}

// Each lane overlaps shader compilation and upload with other ready models.
const LANES = 4;

export function VehicleWarmup({ vehicles }: { vehicles: boolean }) {
  const ready = useVehicleWarmup((s) => s.scene);
  const cached = useVehicleWarmup((s) => s.cached);
  const pending = useVehicleWarmup((s) => s.pending);
  useEffect(() => {
    if (!vehicles || cached !== null) return;
    const controller = new AbortController();
    // A cache read must never hold up the normal loader.
    const timer = setTimeout(() => useVehicleWarmup.setState({ cached: false }), 1500);
    void vehicleCacheComplete(controller.signal).then((cached) => {
      if (!controller.signal.aborted) useVehicleWarmup.setState({ cached });
    });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [vehicles, cached]);
  // three.js drops a shader with its last material, so keep them while this canvas lives.
  useEffect(() => {
    return () => {
      for (const copy of warmCopies.values()) copy.dispose();
      warmCopies.clear();
      useVehicleWarmup.setState(useVehicleWarmup.getInitialState());
    };
  }, []);
  // Cached tablets can enter immediately, but compiling before the street lights mount
  // prepares a different shader and stalls again when the delivery truck comes into view.
  if (!vehicles || cached === null || (!ready && (!cached || FAST_TABLET))) return null;
  const lanes = cached ? 1 : LANES;
  return pending
    .slice(0, lanes)
    .map((next, i) => <WarmLane key={next.url} next={next} ahead={pending[i + lanes]} />);
}

function WarmLane({ next, ahead }: { next: WarmVehicle; ahead: WarmVehicle | undefined }) {
  const finish = useCallback((stalled = false) => finishWarm(next, stalled), [next]);
  useEffect(() => {
    if (ahead) {
      if (isPart(ahead)) void loadPart(ahead.url);
      else if (onDemandAsset(ahead.url)) useGLTF.preload(ahead.url, false, false, vehicleDecoder);
      else useGLTF.preload(ahead.url, false);
    }
  }, [ahead]);
  useEffect(() => {
    // A hung file must neither lock players out nor stall the rest of the queue.
    const timer = setTimeout(() => finish(true), 20_000);
    return () => clearTimeout(timer);
  }, [finish]);
  const Asset = isPart(next) ? WarmPart : WarmBody;
  return (
    <OptionalAsset
      onError={() => {
        if (!isPart(next)) useGLTF.clear(next.url);
        finish();
      }}
    >
      <Asset {...next} onDone={finish} />
    </OptionalAsset>
  );
}
