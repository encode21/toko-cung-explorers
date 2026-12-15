/** @jsxImportSource @/game/jsx */
import { EntryRing } from "@/game/home/EntryRing";
import { WORKSHOPS } from "@/game/world/expansion-plan";
import { RangeCull } from "@/game/world/RangeCull";

export function ServiceBays() {
  return WORKSHOPS.map(({ id, position: [x, , z], label }) => (
    <RangeCull key={id} x={x} z={z} range={90}>
      <EntryRing position={[x, 0, z]} label={label + " · Servis"} />
      <group position={[x, 0.105, z]} rotation-y={id === "bengkel-jaya" ? 0 : Math.PI / 2}>
        {[-1, 1].map((s) => (
          <mesh key={s} position-x={s * 1.7}>
            <boxGeometry args={[0.13, 0.025, 5.7]} />
            <meshBasicMaterial color="#ffce55" />
          </mesh>
        ))}
      </group>
    </RangeCull>
  ));
}
