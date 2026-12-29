/** @jsxImportSource @/game/jsx */
import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Box, CarFront, Move, RotateCcw, Wrench, ZoomIn, ZoomOut } from "lucide-react";
import { Box3, Vector3, type Group } from "three";
import type { Dent } from "@/game/vehicles/collision";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { LOW_QUALITY, MOBILE_TABLET } from "@/game/engine/quality";
import { crumple } from "@/game/vehicles/crumple";
import { isWoodenTruck } from "@/game/vehicles/engkel";
import { plateMounts } from "@/game/vehicles/plate-mounts";
import { DisplayVehicle } from "@/game/garasi/DisplayVehicle";
import { carPath, isGlbCar } from "@/game/assets/cars/car";
import { useWheelSetup } from "@/game/assets/cars/use-wheel-setup";
import { hasFullKit, type BodyView, type VehicleTuning } from "@/game/vehicles/tuning";
import { reducedMotion } from "@/game/vehicles/visual";
import { BusModel } from "@/game/world/BusModel";
import { Helicopter } from "@/game/mountain/Helicopter";
import type { VehicleAppearance } from "@/game/vehicles/thumbnails";
import type { PreviewModel } from "@/game/showroom/catalog";
import { visualDefinition } from "@/game/vehicles/definitions";
import { hasIntegratedBikeWheels, hasMotorcycleBody } from "@/game/vehicles/motorcycles";
import { GameButton, GameIconButton } from "@/ui/game-ui/GamePanel";
import { VehicleThumbnail } from "./VehicleThumbnail";
import { GarageVehicleStage, VehicleContactShadow } from "./GarageVehicleStage";

type View = { yaw: number; pitch: number; zoom: number };
type Point = { x: number; y: number };
type PreviewVariant = "studio" | "garage" | "workshop";
type Focus = "default" | "car" | "rim" | "rear-rim" | "front-plate" | "rear-plate" | BodyView;

const bodyAngles: Partial<Record<Focus, readonly [number, number]>> = {
  hood: [0.43, 0.46],
  rear: [2.68, 0.104],
  front: [0.58, 0.104],
  side: [1.51, 0.05],
  "front-plate": [0.12, 0.11],
  "rear-plate": [Math.PI - 0.12, 0.11],
};
const minZoom = 0.72;
const maxZoom = 2.35;
const zoomStep = 1.24;
const fieldOfView = 25;
const clampZoom = (zoom: number) => Math.min(maxZoom, Math.max(minZoom, zoom));
const orbit = (view: View, yaw: number, pitch: number, variant: PreviewVariant): View => ({
  ...view,
  yaw: (view.yaw + yaw) % (2 * Math.PI),
  pitch:
    variant !== "studio"
      ? Math.min(0.44, Math.max(-0.17, view.pitch + pitch))
      : Math.min(1.03, Math.max(-1.22, view.pitch + pitch)),
});

// The garage rotates with the orbit, so express a workshop inspection as an
// offset from the same three-quarter view used by the catalog thumbnails.
function cameraOffset(model: PreviewModel | null): [number, number, number] {
  if (model && hasMotorcycleBody(model)) return [3.6, 1.35, 3.6];
  if (model === "cung-supra") return [6.32, 1.54, 5.75];
  if (model === "cung-nsx") return [6.35, 1.53, 5.85];
  if (model && hasFullKit(model)) return [6.24, 1.53, 5.7];
  if (model === "cung-taycan") return [6.65, 1.74, 5.96];
  if (model === "cung-mini") return [5.85, 1.72, 5.48];
  if (model === "cung-velocity") return [6.14, 1.58, 6.17];
  if (model === "cung-m4-csl" || model === "sedan") return [6.54, 1.72, 5.4];
  if (model === "baja-ev") return [6.28, 1.67, 5.85];
  if (model === "family-mpv") return [6.7, 2.12, 7.56];
  if (model === "luxury-van") return [6.38, 1.74, 7.48];
  if (model === "city-car") return [4.5, 1.68, 4.92];
  if (model === "angkot") return [-6.67, 1.91, 5.4];
  if (model === "cung-imperial") return [7.32, 2.15, 6.18];
  if (model === "cung-raptor") return [7.52, 2.25, 7.95];
  if (model === "truck") return [5.7, 1.72, 7.14];
  return [5.55, 2.59, 6.45];
}

function VehicleScene({
  model,
  color,
  stockColor,
  tuning,
  focus,
  damage,
  view,
  variant,
  onReady,
  onError,
}: {
  model: PreviewModel | null;
  color: string;
  stockColor?: string | undefined;
  tuning: VehicleTuning | undefined;
  focus: Focus;
  damage: Dent | null | undefined;
  view: View;
  variant: PreviewVariant;
  onReady: () => void;
  onError: () => void;
}) {
  const woodenBed = model !== null && isWoodenTruck(model, stockColor ?? color);
  const roadModel = model === "bus" || model === "helicopter" ? null : model;
  const setup = useWheelSetup(roadModel, tuning);
  const spec = roadModel ? visualDefinition(roadModel, setup?.bodyKit) : null;
  const sizeInMeters = spec?.size ?? null;
  const { camera, gl, invalidate, size } = useThree();
  // The workshop canvas extends behind the HUD. Frame the vehicle in the
  // free area between the navigation, the controls and the wheel catalog.
  const [windowRect, setWindowRect] = useState<{
    width: number;
    height: number;
    x: number;
    y: number;
  }>();
  useLayoutEffect(() => {
    if (variant !== "workshop") return;
    const area = gl.domElement.closest("[data-preview-variant]");
    if (!area) return;
    const measure = () => {
      const box = area.getBoundingClientRect();
      const canvas = gl.domElement.getBoundingClientRect();
      if (!box.width || !box.height || !canvas.width || !canvas.height) return;
      const sx = size.width / canvas.width,
        sy = size.height / canvas.height;
      setWindowRect({
        width: box.width * sx,
        height: box.height * sy,
        x: (box.left - canvas.left) * sx,
        y: (box.top - canvas.top) * sy,
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    measure();
    return () => observer.disconnect();
  }, [gl, variant, size.width, size.height]);
  const vehicle = useRef<Group>(null);
  const corners = useRef<Vector3[]>([]);
  const rendered = useRef(false);
  const framing = useRef({ focus, target: new Vector3(), eye: new Vector3(), moving: false });
  const aim = useRef(new Vector3());
  const customPlate = !!tuning?.plateText?.trim() && (tuning.plateRearOnly ? "rear" : "both");

  useLayoutEffect(() => {
    if (!damage || !spec || !vehicle.current) return;
    const restore = crumple(vehicle.current, spec, damage);
    invalidate();
    return () => {
      restore();
      invalidate();
    };
  }, [spec, color, stockColor, damage, setup, customPlate, invalidate]);

  useLayoutEffect(() => {
    if (!vehicle.current) {
      corners.current = [];
      return;
    }
    const { min, max } = new Box3().setFromObject(vehicle.current);
    corners.current = [min.x, max.x].flatMap((x) =>
      [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z))),
    );
  }, [model, woodenBed, setup?.lift, spec]);

  useLayoutEffect(() => {
    const bike = model !== null && hasMotorcycleBody(model);
    const [x, y, z] = cameraOffset(model);
    const targetY = woodenBed
      ? 1.14
      : (variant !== "studio" ||
            model === "cung-velocity" ||
            model === "baja-ev" ||
            model === "family-mpv" ||
            model === "luxury-van" ||
            model === "city-car" ||
            model === "angkot" ||
            model === "cung-raptor" ||
            model === "truck") &&
          sizeInMeters
        ? sizeInMeters[1] * 0.44
        : !roadModel
          ? 1.75
          : bike
            ? 0.7
            : 0.66;
    const yaw = Math.atan2(x, z) + view.yaw;
    const pitch = Math.atan2(y, Math.hypot(x, z)) + view.pitch;
    const towardCamera = new Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const up = new Vector3().crossVectors(towardCamera, right);
    // Leave room for the camera controls above the rim strip on short screens.
    const sceneHeight =
      windowRect && focus === "car" && windowRect.height < 300
        ? Math.max(1, windowRect.height - 18)
        : (windowRect?.height ?? size.height);
    if (windowRect && "setViewOffset" in camera) {
      camera.setViewOffset(
        windowRect.width,
        sceneHeight,
        -windowRect.x,
        -windowRect.y,
        size.width,
        size.height,
      );
    }
    const verticalLimit =
      (variant === "workshop" ? 0.94 : 0.9) * Math.tan((fieldOfView * Math.PI) / 360);
    const horizontalLimit = (verticalLimit * (windowRect?.width ?? size.width)) / sceneHeight;
    let distance = variant === "workshop" ? 0 : Math.hypot(x, y, z);
    // Keep the entire model visible at 1×, even as one end of it swings toward the camera.
    for (const corner of corners.current) {
      const depth = corner.dot(towardCamera) - targetY * towardCamera.y;
      const vertical = corner.dot(up) - targetY * up.y;
      distance = Math.max(
        distance,
        depth + Math.abs(vertical) / verticalLimit,
        depth + Math.abs(corner.dot(right)) / horizontalLimit,
      );
    }
    const frame = framing.current;
    const wheel =
      (focus === "rim" || focus === "rear-rim") &&
      spec?.wheels.find(([wx, , wz]) => wx >= 0 && (focus === "rear-rim" ? wz < 0 : wz > 0));
    const plate =
      roadModel && (focus === "front-plate" || focus === "rear-plate")
        ? plateMounts(roadModel, setup?.bodyKit)[focus === "front-plate" ? 0 : 1]
        : undefined;
    if (plate) {
      frame.target.set(...plate.position);
      frame.target.y += setup?.lift ?? 0;
      distance = Math.max(
        (plate.width * 1.28) / horizontalLimit,
        (plate.height * 2.35) / verticalLimit,
      );
    } else if (wheel && roadModel) {
      const radius = wheel[1];
      frame.target.set(...wheel);
      frame.target.y +=
        (radius * (setup?.wheelSizes?.[focus === "rear-rim" ? "rear" : "front"].wheelSize ?? 0)) /
        100;
      distance = (radius * 1.24) / Math.min(verticalLimit, horizontalLimit);
    } else {
      frame.target.set(0, targetY, 0);
    }
    frame.eye
      .copy(towardCamera)
      .multiplyScalar(distance / view.zoom)
      .add(frame.target);
    // Only animate a change of inspection angle. Pointer drag and zoom stay one-to-one.
    frame.moving = frame.focus !== focus && rendered.current && !reducedMotion();
    frame.focus = focus;
    if (!frame.moving) {
      aim.current.copy(frame.target);
      camera.position.copy(frame.eye);
      camera.lookAt(frame.target);
    }
    invalidate();
  }, [
    camera,
    focus,
    invalidate,
    model,
    roadModel,
    size.height,
    size.width,
    sizeInMeters,
    spec,
    setup?.bodyKit,
    setup?.lift,
    setup?.wheelSizes,
    windowRect,
    variant,
    view,
    woodenBed,
  ]);

  useFrame((_, dt) => {
    const frame = framing.current;
    if (frame.moving) {
      const t = 1 - Math.exp(-15 * Math.min(0.04, dt));
      const offset = camera.position.sub(aim.current);
      const current = Math.atan2(offset.x, offset.z);
      const end = frame.eye.clone().sub(frame.target);
      const delta = Math.atan2(end.x, end.z) - current;
      const angle = current + Math.atan2(Math.sin(delta), Math.cos(delta)) * t;
      const distance = Math.hypot(offset.x, offset.z) * (1 - t) + Math.hypot(end.x, end.z) * t;
      aim.current.lerp(frame.target, t);
      camera.position
        .set(Math.sin(angle) * distance, offset.y * (1 - t) + end.y * t, Math.cos(angle) * distance)
        .add(aim.current);
      if (camera.position.distanceToSquared(frame.eye) < 0.00001) {
        frame.moving = false;
        camera.position.copy(frame.eye);
        aim.current.copy(frame.target);
      } else invalidate();
      camera.lookAt(aim.current);
    }
    if (rendered.current) return;
    rendered.current = true;
    onReady();
  });

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onError);
    return () => canvas.removeEventListener("webglcontextlost", onError);
  }, [gl, onError]);

  return (
    <>
      <hemisphereLight args={["#eaf4ff", "#918ea0", 2.4]} />
      <directionalLight position={[4, 7, 5]} color="#fff6e8" intensity={2.45} />
      <directionalLight position={[-4, 4, -5]} color="#bdd7ff" intensity={1.45} />
      {variant !== "studio" && (
        <GarageVehicleStage
          serviceBay={variant === "workshop"}
          orbitYaw={view.yaw}
          footprint={sizeInMeters && [sizeInMeters[0], sizeInMeters[2]]}
        />
      )}
      {variant === "studio" && model && isGlbCar(model) && sizeInMeters && (
        <VehicleContactShadow footprint={[sizeInMeters[0], sizeInMeters[2]]} />
      )}
      {model && (
        <group key={model} ref={vehicle} position-y={setup?.lift ?? 0}>
          {model === "bus" ? (
            <BusModel />
          ) : model === "helicopter" ? (
            <Helicopter />
          ) : (
            <DisplayVehicle
              model={model}
              color={color}
              stockColor={stockColor}
              setup={setup}
              tuning={tuning}
            />
          )}
        </group>
      )}
    </>
  );
}

export function ShowroomVehiclePreview({
  model,
  name,
  color,
  stockColor,
  image,
  appearance,
  variant = "studio",
  damage,
  tuning,
  focus = "default",
  onLoadingChange,
}: {
  model: PreviewModel | null;
  name: string;
  color: string;
  stockColor?: string | undefined;
  image: string | undefined;
  appearance?: VehicleAppearance | undefined;
  variant?: PreviewVariant;
  damage?: Dent | null | undefined;
  tuning?: VehicleTuning | undefined;
  focus?: Focus;
  onLoadingChange?: ((loading: boolean, unavailable: boolean) => void) | undefined;
}) {
  const [x, y, z] = cameraOffset(model);
  const baseYaw = Math.atan2(x, z);
  // The generated front brake sits on +X. Inspect the unobstructed face.
  const rimSide = model && hasMotorcycleBody(model) && !hasIntegratedBikeWheels(model) ? -1 : 1;
  const basePitch = Math.atan2(y, Math.hypot(x, z));
  const bodyAngle = bodyAngles[focus];
  const initialView: View = {
    yaw:
      focus === "rear-rim"
        ? 1.82 - baseYaw
        : focus === "rim"
          ? rimSide * 1.32 - baseYaw
          : bodyAngle
            ? bodyAngle[0] - baseYaw
            : focus === "default" && damage
              ? Math.atan2(damage.x, damage.z) - baseYaw
              : variant === "workshop" && focus === "car"
                ? rimSide * 1.04 - baseYaw
                : 0,
    pitch:
      focus === "rim" || focus === "rear-rim"
        ? 0.11 - basePitch
        : bodyAngle
          ? bodyAngle[1] - basePitch
          : 0,
    zoom: 1,
  };
  // Body variants load a different GLB. Repainting or orbiting keeps the same one.
  const asset =
    model && isGlbCar(model)
      ? carPath(model, LOW_QUALITY, tuning?.bodyKit, stockColor ?? color)
      : model;
  const [preview, setPreview] = useState({
    asset,
    focus,
    damage,
    view: initialView,
    ready: false,
    unavailable: false,
  });
  const { ready, unavailable } = preview;
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const instructions = useId();

  // Repeated mobility snapshots must not recompile the dent or reset an orbit.
  // Keep the same angle after repair so the player can see what changed.
  if (
    preview.asset !== asset ||
    preview.focus !== focus ||
    preview.damage?.x !== damage?.x ||
    preview.damage?.z !== damage?.z ||
    preview.damage?.power !== damage?.power
  ) {
    setPreview({
      asset,
      focus,
      damage,
      ready: asset === preview.asset && ready,
      unavailable: asset === preview.asset && unavailable,
      view:
        (asset === preview.asset || (model && hasFullKit(model) && focus === "car")) &&
        focus === preview.focus &&
        !damage
          ? preview.view
          : initialView,
    });
  }

  const updateView = useCallback(
    (adjust: (view: View) => View) => {
      setPreview((current) => {
        const view = adjust(current.view);
        if (current.focus === "front-plate" || current.focus === "rear-plate") {
          // Orbit the selected bumper without passing through the cabin.
          const center = current.focus === "rear-plate" ? Math.PI - baseYaw : -baseYaw;
          view.yaw = Math.max(center - 1.05, Math.min(center + 1.05, view.yaw));
          view.pitch = Math.max(-0.07 - basePitch, Math.min(0.5 - basePitch, view.pitch));
        }
        if (current.focus === "rim" || current.focus === "rear-rim") {
          const angle = (view.yaw + baseYaw) * rimSide;
          view.yaw = rimSide * Math.max(0.42, Math.min(2.72, angle)) - baseYaw;
          view.pitch = Math.max(-0.07 - basePitch, Math.min(0.45 - basePitch, view.pitch));
        }
        return { ...current, view };
      });
    },
    [baseYaw, basePitch, rimSide],
  );
  const zoomBy = useCallback(
    (factor: number) => updateView((view) => ({ ...view, zoom: clampZoom(view.zoom * factor) })),
    [updateView],
  );
  const onReady = useCallback(() => {
    setPreview((current) => (current.asset === asset ? { ...current, ready: true } : current));
  }, [asset]);
  const onError = useCallback(() => {
    setPreview((current) =>
      current.asset === asset ? { ...current, unavailable: true } : current,
    );
  }, [asset]);
  // The garage can prepare the road model without creating a second WebGL context.
  const [show3D, setShow3D] = useState(variant !== "garage" || !MOBILE_TABLET);
  const loading = show3D && model !== null && !ready && !unavailable;
  useLayoutEffect(() => {
    if (loading) pointers.current.clear();
    onLoadingChange?.(loading, unavailable);
  }, [loading, unavailable, onLoadingChange]);
  const interactive = model !== null && ready && !unavailable;

  useEffect(() => {
    if (!interactive || !stage.current) return;
    const element = stage.current;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      zoomBy(Math.exp(-delta * 0.002));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [interactive, zoomBy]);

  function startPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || pointers.current.size === 2) return;
    event.stopPropagation();
    const element = event.currentTarget;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    element.setPointerCapture(event.pointerId);
    element.dataset["dragging"] = "true";
  }

  function movePointer(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    event.stopPropagation();
    const next = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, next);
    if (pointers.current.size === 2) {
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      if (!other) return;
      const previousDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
      const nextDistance = Math.hypot(next.x - other.x, next.y - other.y);
      if (previousDistance > 0 && nextDistance > 0) zoomBy(nextDistance / previousDistance);
      return;
    }
    updateView((view) =>
      orbit(view, (previous.x - next.x) * 0.012, (next.y - previous.y) * 0.009, variant),
    );
  }

  function endPointer(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    event.stopPropagation();
    if (!pointers.current.size) delete event.currentTarget.dataset["dragging"];
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case "ArrowLeft":
        updateView((view) => orbit(view, 0.25, 0, variant));
        break;
      case "ArrowRight":
        updateView((view) => orbit(view, -0.25, 0, variant));
        break;
      case "ArrowUp":
        updateView((view) => orbit(view, 0, 0.18, variant));
        break;
      case "ArrowDown":
        updateView((view) => orbit(view, 0, -0.18, variant));
        break;
      case "+":
      case "=":
        zoomBy(zoomStep);
        break;
      case "-":
        zoomBy(1 / zoomStep);
        break;
      case "Home":
        updateView(() => initialView);
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div className="showroom-shop-stage" data-preview-variant={variant}>
      {model &&
        !interactive &&
        (damage ? (
          <div className="workshop-preview-status" role="status">
            <Wrench size={28} aria-hidden />
            {unavailable ? "Pratinjau 3D tidak tersedia" : "Memuat tampilan kerusakan…"}
          </div>
        ) : image ? (
          <VehicleThumbnail vehicle={appearance} src={image} alt={name} width={640} height={360} />
        ) : (
          <CarFront className="showroom-shop-car-fallback" aria-hidden />
        ))}
      {!show3D && model && (
        <GameButton className="garasi-open-3d" onClick={() => setShow3D(true)}>
          <Box size={18} aria-hidden />
          Lihat 3D
        </GameButton>
      )}
      {show3D && !unavailable && (
        <div className="showroom-shop-canvas" aria-hidden="true">
          <OptionalAsset onError={onError}>
            <Canvas
              frameloop="demand"
              dpr={[1, 1.5]}
              camera={{ fov: fieldOfView, near: 0.1, far: 100 }}
              gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
            >
              {/* Catch GLB loading here before Canvas can suspend the whole game route. */}
              <Suspense key={asset} fallback={null}>
                <VehicleScene
                  model={model}
                  color={color}
                  stockColor={stockColor}
                  tuning={tuning}
                  focus={focus}
                  damage={preview.damage}
                  view={preview.view}
                  variant={variant}
                  onReady={onReady}
                  onError={onError}
                />
              </Suspense>
            </Canvas>
          </OptionalAsset>
        </div>
      )}
      {interactive && (
        <>
          <div
            ref={stage}
            className="showroom-shop-orbit"
            data-showroom-preview
            role="group"
            tabIndex={0}
            aria-label={`Pratinjau 3D ${name}`}
            aria-describedby={instructions}
            onPointerDown={startPointer}
            onPointerMove={movePointer}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            onLostPointerCapture={endPointer}
            onKeyDown={onKeyDown}
          >
            <span className="showroom-shop-orbit-hint" aria-hidden="true">
              <Move size={14} /> Geser untuk memutar
            </span>
          </div>
          <span id={instructions} className="sr-only">
            Geser atau gunakan tombol panah untuk memutar. Cubit, gulir, atau tekan plus dan minus
            untuk zoom. Tekan Home untuk mengatur ulang tampilan.
          </span>
          <div className="showroom-shop-orbit-tools" role="group" aria-label="Kontrol tampilan">
            <GameIconButton
              label="Perkecil"
              onClick={() => zoomBy(1 / zoomStep)}
              disabled={preview.view.zoom === minZoom}
            >
              <ZoomOut aria-hidden />
            </GameIconButton>
            <GameIconButton
              label="Perbesar"
              onClick={() => zoomBy(zoomStep)}
              disabled={preview.view.zoom === maxZoom}
            >
              <ZoomIn aria-hidden />
            </GameIconButton>
            <GameIconButton
              label="Atur ulang tampilan"
              onClick={() => updateView(() => initialView)}
            >
              <RotateCcw aria-hidden />
            </GameIconButton>
          </div>
        </>
      )}
    </div>
  );
}
