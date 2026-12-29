/** @jsxImportSource @/game/jsx */
import { useNet } from "@/net/net-store";
import { BufferGeometry, Color, Float32BufferAttribute } from "three";

// Shared, single-draw trophies. The server sends only the highest earned tier.
const tints = ["#bd8769", "#91beec", "#e96635", "#ffcb48", "#4bdfff", "#ac69ff"];
function forge(tier: number) {
  const positions: number[] = [],
    colors: number[] = [];
  function facet(x: number, y: number, z: number, w: number, h: number, color: string) {
    const corners = [
      [x - w, y],
      [x, y + h],
      [x + w, y],
      [x, y - h],
      [x - w, y],
    ];
    for (let i = 0; i < 4; i++) {
      positions.push(...corners[i]!, z, ...corners[i + 1]!, z, x, y, z - 0.045);
      const shade = new Color(color).multiplyScalar([1.25, 0.8, 0.55, 1][i]!);
      for (let j = 0; j < 3; j++) colors.push(...shade.toArray());
    }
  }
  const tint = tints[tier - 1]!;
  facet(0, -0.22, 0, 0.114, 0.65, tint);
  facet(0, -0.18, -0.034, 0.044, 0.51, tier > 4 ? "#edffff" : tier === 4 ? "#fff2a3" : "#344365");
  facet(0, 0.44, 0, 0.061, 0.28, "#462535");
  facet(0, 0.64, -0.032, 0.068, 0.076, tint);
  facet(0, 0.26, -0.05, 0.27, 0.084, tint);
  facet(0, 0.26, -0.084, 0.089, 0.129, "#fff4ba");
  facet(0, 0.26, -0.11, 0.056, 0.083, tier === 4 ? "#ff3722" : "#2278c0");
  if (tier >= 3) for (const side of [-1, 1]) facet(side * 0.19, 0.21, -0.041, 0.05, 0.14, tint);
  if (tier >= 5)
    for (const side of [-1, 1]) {
      facet(side * 0.12, 0.03, -0.05, 0.046, 0.22, tint);
      if (tier === 6) facet(side * 0.24, 0.19, -0.053, 0.028, 0.18, "#ffca59");
    }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setAttribute("color", new Float32BufferAttribute(colors, 3));
}
const blades = tints.map((_, i) => forge(i + 1));
export function KalderaBlade({ id }: { id: string }) {
  const tier = useNet((s) => s.roster.find((p) => p.id === id)?.kalderaTier);
  if (!tier || !blades[tier - 1]) return null;
  return (
    <mesh
      name={"KalderaBlade-" + tier}
      position={[0, 0.96, -0.36]}
      rotation-z={-0.77}
      geometry={blades[tier - 1]!}
    >
      <meshBasicMaterial vertexColors toneMapped={false} side={2} />
    </mesh>
  );
}
