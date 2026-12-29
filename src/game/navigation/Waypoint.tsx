/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import { useDriveGuide } from "./drive-guide";
import { mapDestination } from "./map-destinations";
import { HANDOVER_RADIUS } from "@/game/delivery/dropoff";
import { useDeliveryWaypoint } from "@/game/delivery/guide";
import { useClub } from "@/game/club/store";
import { useGame } from "@/state/game-store";

/** Penanda arah yang dipasang NPC/AI lewat action SHOW_WAYPOINT. */
export function Waypoint() {
  const waypoint = useGame((s) =>
    s.guidanceMuted && s.waypoint?.startsWith("prolog-") ? null : s.waypoint,
  );
  useDeliveryWaypoint(waypoint === "delivery-target");
  const ref = useRef<THREE.Group>(null);
  const underground = useClub((s) => s.inside && !s.outdoor);
  const zone = underground ? undefined : mapDestination(waypoint);

  useFrame((state, delta) => {
    const g = ref.current;
    if (!g) return;
    const [x, , z] = useGame.getState().playerPos;
    const { door, points } = useDriveGuide.getState();
    const stop = waypoint === "delivery-target" && door ? points.at(-1) : undefined;
    g.position.x = stop?.x ?? zone?.position[0] ?? 0;
    g.position.z = stop?.z ?? zone?.position[2] ?? 0;
    const near =
      waypoint === "delivery-target" &&
      Math.hypot(x - g.position.x, z - g.position.z) <= HANDOVER_RADIUS;
    // Scale the marker only. Changing the light count would recompile the scene.
    if (zone) g.children[0]!.scale.setScalar(near ? 0.35 : 1);
    g.rotation.y += delta * 1.6;
    g.position.y = 3 + Math.sin(state.clock.elapsedTime * 2.2) * 0.18;
  });

  // The light stays mounted (intensity 0 without a waypoint): a changing light count
  // recompiles every shader and freezes the frame when a destination is picked.
  return (
    <group ref={ref} position={[zone?.position[0] ?? 0, 3, zone?.position[2] ?? 0]}>
      {zone && (
        <mesh rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.45, 0.9, 4]} />
          <meshStandardMaterial color="#f2a33c" emissive="#f2a33c" emissiveIntensity={1.2} />
        </mesh>
      )}
      <pointLight color="#f2a33c" intensity={zone ? 6 : 0} distance={7} />
    </group>
  );
}
