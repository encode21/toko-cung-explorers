/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as T from "three";
import { emitSurfaceSplash } from "@/game/swimming/splash-pool";
import { haulMotion } from "./haul";
import { bitePhase, NET_FLIGHT_MS, NET_WINDUP_MS } from "./voyage";

const REACH = 4.6,
  RADIUS = 2.1,
  FLOATS = 12;
const UP = new T.Vector3(0, 1, 0);
const { lerp, smoothstep, clamp } = T.MathUtils;

// Alternate half a mesh at each row. Each knot connects to both its neighbours
// on the preceding row, so the weave stays intact as the canopy opens and folds.
function weave() {
  const rows = 10,
    knots = FLOATS * 2;
  const points = [0, 0, 0],
    indices: number[] = [];
  for (let row = 1; row <= rows; row++) {
    const r = row / rows;
    for (let i = 0; i < knots; i++) {
      const angle = ((i + 0.5 * (row % 2)) * 2 * Math.PI) / knots;
      const vertex = points.length / 3;
      points.push(r * Math.cos(angle), -(r ** 1.5), r * Math.sin(angle));
      if (row === 1) indices.push(vertex, 0);
      else {
        const prev = 1 + (row - 2) * knots;
        const adjacent = (i + (row % 2 ? 1 : -1) + knots) % knots;
        indices.push(vertex, prev + i, vertex, prev + adjacent);
      }
    }
  }
  return { positions: new Float32Array(points), index: new Uint16Array(indices) };
}

type CastNetProps = {
  /** Server time, the clock `biteAt` belongs to. */
  now: () => number;
  origin: [number, number, number];
  hand?: T.Vector3;
  fan?: number;
  local?: boolean;
  netOut: boolean;
  biteAt: number | null;
  reducedMotion: boolean;
};

/** Boat-local metres, Y=0 at sea level. Keep mounted until the last haul is in. */
export function CastNet({
  now,
  origin,
  hand,
  netOut,
  biteAt,
  reducedMotion,
  fan = 0,
  local = false,
}: CastNetProps) {
  const group = useRef<T.Group>(null),
    canopy = useRef<T.Group>(null);
  const mesh = useRef<T.LineSegments<T.BufferGeometry, T.LineBasicMaterial>>(null);
  const hem = useRef<T.Group>(null),
    floats = useRef<T.InstancedMesh>(null);
  const cord = useRef<T.Mesh>(null);
  const net = useMemo(weave, []);
  const scratch = useMemo(() => new T.Vector3(), []);
  // Rejoining an active cast should show the deployed net immediately.
  const phase = useRef({
    out: netOut,
    start: -Infinity,
    flight: 1,
    landed: true,
    bit: false,
    pull: 0,
  });

  useLayoutEffect(() => {
    const buoys = floats.current!;
    const pose = new T.Object3D(),
      color = new T.Color();
    for (let i = 0; i < FLOATS; i++) {
      const angle = (i * 2 * Math.PI) / FLOATS;
      pose.position.set(Math.cos(angle), 0, Math.sin(angle));
      pose.rotation.y = -angle;
      pose.scale.set(0.043, 0.043, 0.073);
      pose.updateMatrix();
      buoys.setMatrixAt(i, pose.matrix);
      buoys.setColorAt(i, color.set(i % 2 ? "#fff5d6" : "#ff7318"));
    }
    buoys.instanceMatrix.needsUpdate = true;
    if (buoys.instanceColor) buoys.instanceColor.needsUpdate = true;
  }, []);

  useFrame(({ clock }, delta) => {
    const root = group.current!,
      head = canopy.current!,
      rope = cord.current!;
    const p = phase.current;
    const time = clock.elapsedTime;
    if (p.out !== netOut) {
      p.out = netOut;
      p.start = time;
      if (netOut) {
        p.flight = 0;
        p.pull = 0;
      }
      p.landed = false;
      p.bit = false;
    }
    const elapsed = reducedMotion ? Infinity : time - p.start;
    const inFlightMs = elapsed * 1000 - NET_WINDUP_MS;
    root.visible = netOut ? inFlightMs >= 0 : p.flight > 0 && elapsed < 1.15;
    if (!root.visible) return;

    // The weighted rim fans out in flight. Pulling the centre first closes
    // the mouth before the bundle leaves the water, even on an early haul.
    if (netOut) p.flight = clamp(inFlightMs / NET_FLIGHT_MS, 0, 1);
    const t = p.flight;
    if (local && netOut && !reducedMotion)
      p.pull = T.MathUtils.damp(p.pull, haulMotion.progress, 14, delta);
    const gather = lerp(p.pull * 0.68, 1, netOut ? 0 : smoothstep(elapsed, 0, 0.48));
    const reel = lerp(p.pull * 0.34, 1, netOut ? 0 : smoothstep(elapsed, 0.3, 1.15));
    const spread = smoothstep(t, 0, 0.9);
    const bite = netOut && bitePhase(biteAt, now()) === "biting";
    const wave = reducedMotion ? 0 : Math.sin(time * (bite ? 16 : 2.6));
    const lift = 4.42 * t * (1 - t);
    const depth = (0.2 + 0.48 * lift + 0.65 * gather + (bite ? wave * 0.1 : 0)) * (1 - reel);
    const radius = lerp(0.09, RADIUS, spread) * (1 - 0.87 * gather) * (1 - reel);
    const [x, y, z] = origin;
    const surface = 0.055 + wave * 0.018;
    const height = lerp(y - 0.2, surface, t) + lift + depth;
    head.position.set(x + REACH * t * (1 - reel), lerp(height, y, reel), z + fan * t * (1 - reel));
    head.rotation.set(0, -2.2 * (1 - t) ** 2, -0.32 * lift, "ZYX");
    mesh.current!.scale.set(radius, depth, radius);
    mesh.current!.material.color.set(bite ? "#ffdf87" : "#d0f6ec");
    hem.current!.position.y = -depth;
    hem.current!.scale.setScalar(radius);

    if (hand) rope.position.copy(hand);
    else rope.position.fromArray(origin);
    scratch.copy(head.position).sub(rope.position);
    rope.position.addScaledVector(scratch, 0.5);
    rope.scale.y = scratch.length();
    rope.quaternion.setFromUnitVectors(UP, scratch.normalize());

    if (!netOut || reducedMotion || t < 1) return;
    if (!p.landed || (bite && !p.bit)) {
      root.localToWorld(scratch.set(head.position.x, 0, head.position.z));
      emitSurfaceSplash(
        scratch.x,
        scratch.y,
        scratch.z,
        bite ? 1.1 : 1.5,
        bite ? "plunge" : "ripple",
      );
      p.landed = true;
      p.bit = bite;
    }
  });

  return (
    <group ref={group} name="CastNet" visible={false}>
      <mesh ref={cord}>
        <cylinderGeometry args={[0.019, 0.019, 1, 6]} />
        <meshBasicMaterial color="#ffcd73" />
      </mesh>
      <group ref={canopy}>
        <lineSegments ref={mesh}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[net.positions, 3]} />
            <bufferAttribute attach="index" args={[net.index, 1]} />
          </bufferGeometry>
          <lineBasicMaterial transparent opacity={0.78} depthWrite={false} />
        </lineSegments>
        <group ref={hem}>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[1, 0.012, 5, 64]} />
            <meshBasicMaterial color="#ffcf76" />
          </mesh>
          <instancedMesh ref={floats} args={[undefined, undefined, FLOATS]}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshBasicMaterial toneMapped={false} />
          </instancedMesh>
        </group>
      </group>
    </group>
  );
}
