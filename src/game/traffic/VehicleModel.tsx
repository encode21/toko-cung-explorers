/** @jsxImportSource @/game/jsx */
import { ASPHALT_Y } from "../world/semanggi-mesh";
import { groundContacts } from "../world/contact-shadows";
import { avatarSurfaceY } from "../avatar/grounding";
import { emitSplash, tireWaterContact } from "../swimming/splash-pool";
import { Text } from "@react-three/drei";
import { trafficDriverParts } from "../assets/vehicle-driver";
import { isGlbCar } from "../assets/cars/car";
import { PATROL_WAGON } from "./patrol-car";
import { trafficVehicles } from "./traffic-runtime";
import { RoadBeams, VehicleLights } from "./VehicleLights";
import { steerFork } from "../vehicles/motorcycle-fit";
import { hasMotorcycleBody, isMotorcycle } from "../vehicles/motorcycles";
import { useCallback, useEffect, useLayoutEffect, useId, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, Object3D, Quaternion, Vector3 } from "three";
import { LegacyCabin } from "../assets/cars/LegacyCabin";
import { DISSOLVE, DissolvingVehicle, DistantVehicle, TabletDetail } from "../world/TabletDetail";
import { VehicleBatch } from "../assets/cars/VehicleBatch";
import { dissolvingPaint, PendingBody } from "../assets/StyledBatch";
import type { AnimateCar } from "../assets/cars/GlbCar";
import { OptionalAsset } from "../engine/OptionalAsset";
import type { WheelSetup } from "../assets/cars/rims";
import { wheelSizeAt } from "../assets/cars/wheel-sizing";
import { usePendingCar } from "../assets/cars/vehicle-warmup";
import { useArrivalAsset } from "../engine/arrival-assets";
import { useWheelSetupState } from "../assets/cars/use-wheel-setup";
import { LOW_QUALITY } from "@/game/engine/quality";
import { vehicleParts, type VehicleKind, type VehiclePart } from "../assets/vehicles";
import { visualDefinition } from "../vehicles/definitions";
import { VehiclePlates } from "../assets/VehiclePlates";
import { CAR_BLUEPRINTS, carBlueprint } from "../vehicles/blueprints";
import { doorAngle, npcSeats, slideDoor, type RideSeat, type RideVehicle } from "../vehicles/model";
import { mobilityNow } from "../mobility/store";
import { RiderCockpit } from "../assets/RiderCockpit";
import { bindCabin } from "../player/cabin-camera";
import { renderedVehicleMotion, renderedVehicles } from "../vehicles/runtime";
import { useWorkshop } from "../vehicles/workshop";
import { reducedMotion, rideVisual } from "../vehicles/visual";
import { plantWheels, stepSuspension, suspension } from "../vehicles/bike-feel";
import { playCue, playVehicleDoor } from "../audio/sound-palette";
import { rideSpeedLimit } from "../vehicles/performance";
import { exhaustTipsFor } from "../vehicles/exhaust-tips";
import { ShiftFlame } from "../vehicles/ShiftFlame";
import { crumple } from "../vehicles/crumple";
import { useDents } from "../vehicles/damage";
import { useRenderBudget } from "../engine/AdaptiveQuality";

const isPane = (part: VehiclePart) => part.finish === "window" || part.finish === "autoGlass";

// Build the procedural body only if the downloaded one is unavailable.
function CarFallback({
  kind,
  color,
  animate,
  setup,
  cabin,
  pending,
  patrol,
}: {
  pending: boolean;
  patrol: boolean;
  cabin: boolean;
  kind: VehicleKind;
  color: string;
  animate: AnimateCar;
  setup: WheelSetup | undefined;
}) {
  const parts = useMemo(
    () =>
      vehicleParts(kind, color).filter(
        (p) => (!pending || !p.detail) && (!cabin || (!isPane(p) && !p.simpleCockpit)),
      ),
    [kind, color, cabin, pending],
  );
  return (
    <>
      {cabin && <LegacyCabin model={kind} />}
      {/* The fallback sedan cannot use the patrol wagon’s fixed doors and axles. */}
      {pending ? (
        <PendingBody items={parts} />
      ) : (
        <VehicleBatch items={parts} animate={patrol ? undefined : animate} setup={setup} />
      )}
      {patrol && (
        <mesh position={[0, 1.82, 0]}>
          <boxGeometry args={[1.32, 0.14, 0.29]} />
          <meshBasicMaterial color="#1668ff" />
        </mesh>
      )}
    </>
  );
}

/** Runs on every show and hide, including when Suspense hides an already mounted model. */
function Presence({ set }: { set: (shown: boolean) => void }) {
  useLayoutEffect(() => {
    set(true);
    return () => set(false);
  }, [set]);
  return null;
}

/** The simple body holds the place of a download, then dissolves over the finished car. */
function ArrivingBody({
  kind,
  color,
  arrived,
  onGone,
}: {
  kind: VehicleKind;
  color: string;
  arrived: boolean;
  onGone: () => void;
}) {
  const parts = useMemo(() => vehicleParts(kind, color).filter((p) => !p.detail), [kind, color]);
  const material = useMemo(dissolvingPaint, []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame((_, dt) => {
    // A slow first frame of the finished car must not skip the dissolve.
    material.opacity = arrived ? material.opacity - Math.min(dt, 0.05) / DISSOLVE : 1;
    if (material.opacity <= 0) onGone();
  });
  return <PendingBody items={parts} material={material} />;
}

/** +Z forward. Moving parts stay in the same instanced batches as the body. */
export function VehicleModel({
  color = "#b86552",
  van = false,
  kind,
  rider = false,
  emptyBed = false,
  cargoOpen = false,
  cabin = false,
  lightsEnabled = true,
  vehicle,
  streamDetails = false,
  motionKey,
  trafficId,
  patrol = false,
}: {
  color?: string;
  van?: boolean;
  kind?: VehicleKind;
  rider?: boolean;
  emptyBed?: boolean;
  cargoOpen?: boolean;
  cabin?: boolean;
  lightsEnabled?: boolean;
  vehicle?: RideVehicle;
  streamDetails?: boolean;
  motionKey?: string;
  trafficId?: string;
  patrol?: boolean;
}) {
  useEffect(
    () => () => {
      if (motionKey) renderedVehicleMotion.delete(motionKey);
    },
    [motionKey],
  );
  const type = kind ?? (van ? "van" : "car");
  const npcTraffic = !!trafficId && !vehicle && !patrol;
  const waiting = usePendingCar(vehicle, npcTraffic ? type : undefined);
  const { setup, status } = useWheelSetupState(type, waiting ? undefined : vehicle?.tuning);
  useArrivalAsset((waiting && !npcTraffic) || status === "loading");
  const d = patrol ? PATROL_WAGON : visualDefinition(type, setup?.bodyKit);
  // The car can switch between patrol and pursuit without a React render.
  const signal = useMemo(() => {
    if (!patrol) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    return {
      get pursuing() {
        return !!trafficId && !!trafficVehicles.get(trafficId)?.pursuing;
      },
      get still() {
        return reduced.matches;
      },
    };
  }, [patrol, trafficId]);
  const blueprint = carBlueprint(type);
  const wheelSpeedLimit = vehicle ? rideSpeedLimit(type) * 1.15 : 0;
  const shadowId = useId();
  const shadow = useMemo(
    () => ({ x: 0, y: 0, z: 0, width: d.size[0] * 1.28, length: d.size[2] * 1.08, yaw: 0 }),
    [d],
  );
  // The first visible frame registers it, so a waiting vehicle leaves no shadow at the origin.
  useEffect(
    () => () => {
      groundContacts.delete(shadowId);
    },
    [shadowId, shadow],
  );
  const root = useRef<Group>(null),
    shell = useRef<Group>(null);
  const [near, setNear] = useState(false);
  const rideId = vehicle?.id;
  useLayoutEffect(
    () => (cabin && rideId && shell.current ? bindCabin(rideId, shell.current) : undefined),
    [rideId, cabin],
  );
  // Keep the same silhouette and factory finish at every traffic distance.
  // Owned cars use their saved paint. The Mikrotrans and patrol wagon have fixed doors.
  const trafficCar =
    !vehicle && (type === "family-mpv" || type === "city-car") ? CAR_BLUEPRINTS[type] : null;
  const glbCar =
    type === "angkot"
      ? !vehicle
      : isGlbCar(type) &&
        (patrol ||
          trafficCar !== null ||
          // Traffic uses a GLB even when there is no player ride.
          (!vehicle && (type === "sedan" || type === "sport" || type === "baja-ev")) ||
          type === "cung-raptor" ||
          type === "cung-imperial" ||
          type === "cung-m4-csl" ||
          type === "cung-supra" ||
          type === "cung-nsx" ||
          type === "cung-eclipse-gsx" ||
          type === "cung-rx7" ||
          type === "cung-taycan" ||
          type === "cung-mini" ||
          type === "cung-velocity" ||
          !!vehicle ||
          (type === "truck" && (near || cargoOpen || !LOW_QUALITY)));
  const parts = useMemo(() => {
    if (glbCar) return rider && near && type !== "angkot" ? trafficDriverParts(d, false) : [];
    return vehicleParts(type, color, rider, emptyBed).filter(
      (p) => (near || !p.detail) && (!cabin || (!isPane(p) && !p.simpleCockpit)),
    );
  }, [type, color, rider, emptyBed, near, glbCar, d, cabin]);
  const id = vehicle ? `ride-${vehicle.id}` : trafficId;
  const three = useThree((s) => s.get);
  const dent = useDents((s) => (id ? s[id] : undefined));
  // Suspense can replace the fallback after a saved dent was already applied.
  // Rebind the materials once the model is mounted, even if the hit hasn't changed.
  const [loadedBody, setLoadedBody] = useState<Group | null>(null);
  const customPlate =
    !!vehicle?.tuning?.plateText && (vehicle.tuning.plateRearOnly ? "rear" : "both");
  useLayoutEffect(() => {
    if (dent && shell.current && (!isMotorcycle(type) || vehicle?.personal))
      return crumple(shell.current, d, dent, (panels) => {
        const { gl, camera, scene } = three();
        return gl.compileAsync(panels, camera, scene);
      });
    return undefined;
  }, [dent, d, type, parts, vehicle?.personal, setup, loadedBody, customPlate, three]);
  const fork = useMemo(() => (hasMotorcycleBody(type) ? new Quaternion() : null), [type]);
  const state = useMemo(
    () => ({
      vehicle: undefined as RideVehicle | undefined,
      wheelTravel: 0,
      springs: suspension(),
      npcSpeed: 0,
      wheelOffsets: undefined as readonly number[] | undefined,
      steer: 0,
      now: 0,
      check: 0,
      splashAt: 0,
      rotation: new Quaternion(),
      wheelWorld: new Vector3(),
      initialized: false,
      position: new Vector3(),
      previous: new Vector3(),
      q: new Quaternion(),
      pivot: new Vector3(),
      axisX: new Vector3(1, 0, 0),
      axisY: new Vector3(0, 1, 0),
      hingeAxis: new Vector3(),
      yaw: 0,
      sounds: new Set<string>(),
    }),
    [],
  );
  useFrame(({ camera, clock }, dt) => {
    if (!root.current || !shell.current) return;
    // Contact shadows are drawn outside the car group, even when its visual is hidden.
    let hidden = false;
    root.current.traverseAncestors((o) => {
      hidden ||= !o.visible;
    });
    if (hidden) {
      groundContacts.delete(shadowId);
      state.initialized = false;
      return;
    }
    if (!groundContacts.has(shadowId)) groundContacts.set(shadowId, [shadow]);
    root.current.getWorldPosition(state.position);
    root.current.getWorldQuaternion(state.rotation);
    state.wheelWorld.set(0, 0, 1).applyQuaternion(state.rotation);
    Object.assign(shadow, {
      x: state.position.x,
      y: Math.max(avatarSurfaceY(state.position), state.position.y + ASPHALT_Y),
      z: state.position.z,
      yaw: Math.atan2(state.wheelWorld.x, state.wheelWorld.z),
    });
    // A new network snapshot must not rebuild the wheel batches or the static body.
    state.vehicle = vehicle;
    state.now = mobilityNow();
    if (clock.elapsedTime > state.check) {
      state.check = clock.elapsedTime + 0.5;
      setNear(
        state.position.distanceToSquared(camera.position) <
          (useRenderBudget.getState().tier === "LOW" ? 20 : 32) ** 2,
      );
    }
    const distance = state.initialized ? state.position.distanceTo(state.previous) : 0;
    const speed = distance / Math.max(dt, 0.001);
    if (distance > 0.001) {
      const yaw = Math.atan2(
        state.position.x - state.previous.x,
        state.position.z - state.previous.z,
      );
      state.steer = Math.max(
        -0.35,
        Math.min(0.35, Math.atan2(Math.sin(yaw - state.yaw), Math.cos(yaw - state.yaw)) * 3),
      );
      state.yaw = yaw;
    } else state.steer *= Math.exp(-8 * dt);
    const service = vehicle && useWorkshop.getState().service;
    const direction =
      vehicle && service?.id === vehicle.id
        ? service.phase === "exit"
          ? -1
          : 1
        : vehicle
          ? Math.sign(renderedVehicles.get(vehicle.id)?.speed ?? 1)
          : 1;
    // Allow full NOS travel at low frame rates, but ignore portal jumps.
    const stepLimit = Math.max(1, wheelSpeedLimit * Math.min(dt, 0.1));
    const npc = npcTraffic ? trafficVehicles.get(trafficId!) : undefined;
    // Locked wheels slide without turning.
    if (!npc?.skid) state.wheelTravel += (distance < stepLimit ? distance : 0) * direction;
    if (speed > 0.3 && clock.elapsedTime > state.splashAt) {
      state.splashAt = clock.elapsedTime + 0.28;
      root.current.getWorldQuaternion(state.rotation);
      for (const wheel of d.wheels) {
        state.wheelWorld
          .set(wheel[0], 0, wheel[2])
          .applyQuaternion(state.rotation)
          .add(state.position);
        const w = state.wheelWorld;
        if (tireWaterContact(w.x, w.y, w.z)) emitSplash(w.x, w.z, Math.min(1.3, speed * 0.15));
      }
    }
    state.previous.copy(state.position);
    state.initialized = true;
    const motion = vehicle ? renderedVehicleMotion.get(vehicle.id) : undefined;
    state.wheelOffsets = motion?.wheelOffsets;
    if (motion) state.steer = motion.steer;
    if (fork && hasMotorcycleBody(type)) steerFork(type, state.steer, fork);
    const v =
      motion ??
      rideVisual(
        { x: 0, y: 0, z: 0, yaw: 0, speed },
        clock.elapsedTime,
        isMotorcycle(type),
        state.steer,
        reducedMotion(),
      );
    if (motionKey) renderedVehicleMotion.set(motionKey, { ...v, steer: state.steer });
    // Traffic physics uses the road datum. The wagon's GLB tyres start at local y = 0.
    shell.current.position.y = v.lift + (setup?.lift ?? 0) + (patrol ? ASPHALT_Y : 0);
    shell.current.rotation.z = v.roll;
    if (npc && near && !reducedMotion()) {
      stepSuspension(state.springs, { speed: state.npcSpeed }, { speed: npc.speed, rise: 0 }, dt);
      shell.current.rotation.x = state.springs.dive;
      shell.current.position.y += state.springs.heave;
      state.wheelOffsets = plantWheels(d.wheels, state.springs);
    }
    state.npcSpeed = npc?.speed ?? 0;
    for (const seat of vehicle?.occupants ?? []) {
      const t = seat.transition;
      if (!t || t.phase === "seated") continue;
      const key = seat.connectionId + ":" + t.startedAt;
      const age = state.now - (t.visualStartedAt ?? t.startedAt),
        closing = key + ":close";
      if (
        !isMotorcycle(type) &&
        age > t.durationMs * (t.phase === "entering" ? 0.936 : 0.885) &&
        age < t.durationMs &&
        !state.sounds.has(closing)
      ) {
        state.sounds.add(closing);
        playVehicleDoor(
          false,
          Math.max(0, 1 - state.position.distanceTo(camera.position) / 22) * 0.7,
        );
      }
      // Start the latch as the hand reaches the panel, not at the start of the approach.
      if (!isMotorcycle(type) && age < t.durationMs * (t.phase === "entering" ? 0.09 : 0.03))
        continue;
      if (state.sounds.has(key)) continue;
      state.sounds.add(key);
      if (state.sounds.size > 32) state.sounds.delete(state.sounds.values().next().value!);
      if (age < 800) {
        const level = Math.max(0, 1 - state.position.distanceTo(camera.position) / 22);
        if (isMotorcycle(type)) playCue("vehicle-seat", level);
        else playVehicleDoor(true, level);
      }
    }
  }, -0.5);
  const animate = useCallback(
    (raw: unknown, o: Object3D) => {
      const p = raw as VehiclePart;
      if (p.wheel === undefined && p.door === undefined && !p.fork) return false;
      o.position.set(...p.p);
      o.scale.set(...p.s);
      o.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
      if (p.wheel !== undefined || p.fork) {
        const wheel = p.wheel ?? d.wheels.length - 1;
        state.pivot.set(...d.wheels[wheel]!);
        o.position.sub(state.pivot);
        if (!p.fork) {
          // Spin in the wheel's local frame before steering the whole front end.
          const size = wheelSizeAt(setup?.wheelSizes, state.pivot.z);
          const radius = state.pivot.y * (1 + size.wheelSize / 100);
          state.q.setFromAxisAngle(state.axisX, state.wheelTravel / radius);
          o.position.applyQuaternion(state.q);
          o.quaternion.premultiply(state.q);
        }
        if (state.pivot.z > 0) {
          const rotation = fork ?? state.q.setFromAxisAngle(state.axisY, -state.steer);
          o.position.applyQuaternion(rotation);
          o.quaternion.premultiply(rotation);
        }
        o.position.add(state.pivot);
        o.position.y += state.wheelOffsets?.[wheel] ?? 0;
      } else {
        const seat = d.seats[p.door!]!,
          side = seat.hinge![0] > 0 ? 1 : -1;
        const usingDoor = (s: RideSeat) =>
          (d.seats[s.seat]?.doorSeat ?? s.seat) === p.door &&
          s.transition &&
          s.transition.phase !== "seated";
        const npc = state.vehicle && npcSeats.get(state.vehicle.id);
        const occupant =
          state.vehicle?.occupants.find(usingDoor) ?? (npc && usingDoor(npc) ? npc : undefined);
        if (seat.slide) {
          slideDoor(o.position, seat.slide, occupant, state.now);
          return true;
        }
        state.pivot.set(...seat.hinge!);
        state.q.setFromAxisAngle(
          seat.hingeAxis ? state.hingeAxis.set(...seat.hingeAxis).normalize() : state.axisY,
          -side * doorAngle(occupant, state.now),
        );
        o.position.sub(state.pivot).applyQuaternion(state.q).add(state.pivot);
        o.quaternion.premultiply(state.q);
      }
      return true;
    },
    [d, state, setup?.wheelSizes, fork],
  );
  const tips = exhaustTipsFor(type, setup?.bodyKit);
  const fallback = glbCar && (
    <CarFallback
      pending={waiting}
      patrol={patrol}
      cabin={cabin}
      kind={type}
      color={trafficCar?.color ?? color}
      animate={animate}
      setup={setup}
    />
  );
  // First person keeps its own temporary cabin, and the patrol wagon its light bar.
  const dissolves = glbCar && !cabin && !patrol;
  const [arrived, setArrived] = useState(false);
  const [loading, setLoading] = useState(false);
  const [standIn, setStandIn] = useState(false);
  if ((waiting || loading) && dissolves && !standIn) setStandIn(true);
  const removeStandIn = useCallback(() => setStandIn(false), []);
  const glossy = !!vehicle && !LOW_QUALITY;
  const cityTraffic = npcTraffic && glbCar && type !== "angkot";
  const parkedBike = streamDetails && isMotorcycle(type) && !vehicle?.occupants.length;
  const body = (
    <group ref={shell}>
      {cabin &&
        !glbCar &&
        (isMotorcycle(type) ? (
          <RiderCockpit
            steering={state}
            model={type}
            jacket={vehicle?.occupants.find((o) => o.seat === 0)?.style?.jacket?.color}
          />
        ) : (
          <LegacyCabin model={type} />
        ))}
      {vehicle && tips && <ShiftFlame id={vehicle.id} tips={tips} />}
      {parts.length > 0 && (
        <VehicleBatch
          items={parts}
          animate={animate}
          glossy={glossy}
          setup={glbCar ? undefined : setup}
        />
      )}
      {standIn && dissolves && (
        <ArrivingBody
          kind={type}
          color={trafficCar?.color ?? color}
          arrived={arrived}
          onGone={removeStandIn}
        />
      )}
      {waiting ? (
        !dissolves && fallback
      ) : (
        <OptionalAsset
          key={patrol ? "patrol" : `${type}:${setup?.bodyKit ?? 0}`}
          fallback={
            <>
              {dissolves && <Presence set={setArrived} />}
              {fallback}
            </>
          }
          loading={dissolves ? <Presence set={setLoading} /> : fallback}
        >
          {dissolves && <Presence set={setArrived} />}
          <group ref={dent ? setLoadedBody : null}>
            <VehicleLights
              enabled={lightsEnabled}
              distant={streamDetails && !near}
              npcTraffic={npcTraffic}
              patrol={signal}
              cabin={cabin}
              cargoOpen={cargoOpen}
              occupants={type === "angkot" && rider && near}
              carMotion={glbCar || setup?.source || hasMotorcycleBody(type) ? animate : undefined}
              kind={type}
              color={trafficCar?.color ?? color}
              stockColor={vehicle?.stockColor}
              setup={setup}
              glossy={glossy}
              rideId={vehicle?.id}
            />
            {near && vehicle && (
              <VehiclePlates
                model={type}
                tuning={vehicle.tuning}
                blueprint={glbCar ? undefined : blueprint}
              />
            )}
          </group>
        </OptionalAsset>
      )}
      {near && !vehicle && blueprint && !glbCar && (
        <VehiclePlates model={type} blueprint={blueprint} />
      )}
      {near &&
        type === "van" &&
        [-1, 1].map((side) => (
          <Text
            key={side}
            position={[side * (d.size[0] / 2 + 0.02), 0.92, -0.6]}
            rotation-y={(side * Math.PI) / 2}
            fontSize={0.14}
            color="#fff4df"
          >
            TOKO CUNG
          </Text>
        ))}
    </group>
  );
  return (
    <group ref={root} name={`vehicle-${type}`} userData={{ trafficDriver: rider }}>
      {lightsEnabled && !waiting && <RoadBeams kind={type} headlights={d.headlights} />}
      {LOW_QUALITY && cityTraffic ? (
        <DissolvingVehicle distance={19} model={type} color={trafficCar?.color ?? color}>
          {body}
        </DissolvingVehicle>
      ) : LOW_QUALITY && parkedBike ? (
        <TabletDetail
          phones
          distance={36}
          busyDistance={13}
          far={<DistantVehicle model={type} color={trafficCar?.color ?? color} />}
        >
          {body}
        </TabletDetail>
      ) : (
        body
      )}
    </group>
  );
}
