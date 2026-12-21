/** @jsxImportSource @/game/jsx */
import { useMemo, type RefObject } from "react";
import { DoubleSide, type Group } from "three";
import { StyledBatch } from "@/game/assets/StyledBatch";
import { ScreenParts, panelSize, sides } from "./partition-parts";
import { cutPanel, doorFrame, doorLeaf } from "./partition-doors";
import { fence } from "./partition-fences";
import { panel } from "./partition-panels";

function create(itemId: string) {
  const size = panelSize(itemId),
    p = new ScreenParts();
  const { id, opening, swing } = size;
  let cut: ReturnType<typeof cutPanel> | undefined;
  if (
    /^(poligon|bundar|persegi|trio|bulat)/.test(id) ||
    ["arab", "arabarch", "santoarch", "eskubah"].includes(id)
  )
    cut = cutPanel(p, size);
  else if (opening) doorFrame(p, size);
  else if (!fence(p, size)) panel(p, size);
  return { p, size, cut, leaf: swing ? doorLeaf(size) : null };
}

function Batch({ p }: { p: ScreenParts }) {
  return (
    <>
      {!!p.items.length && <StyledBatch items={p.items} />}
      {p.glass.map(({ x, y, w, h, color }, i) => (
        <mesh key={i} position={[x, y, 0]}>
          <planeGeometry args={[w, h]} />
          <meshStandardMaterial
            side={DoubleSide}
            transparent
            opacity={0.53}
            depthWrite={false}
            color={color}
            roughness={0.2}
          />
        </mesh>
      ))}
    </>
  );
}
export function Partition({
  itemId,
  hinges,
}: {
  itemId: string;
  hinges?: RefObject<Group | null>;
}) {
  const { p, size, cut, leaf } = useMemo(() => create(itemId), [itemId]);
  return (
    <>
      <Batch p={p} />
      {cut && (
        <mesh position={[0, 0, -0.1]}>
          <extrudeGeometry
            args={[cut.outline, { depth: 0.2, bevelEnabled: false, curveSegments: 14 }]}
          />
          <meshStandardMaterial color={cut.color} />
        </mesh>
      )}
      {leaf && (
        <group ref={hinges ?? null} name="HomeDoorHinges">
          {(size.swing === 2 ? sides : [-1]).map((s) => (
            <group key={s} position={[(s * size.opening) / 2, 0, 0]}>
              <group position={[(-s * size.opening) / (size.swing * 2), 0, 0]} scale={[-s, 1, 1]}>
                <Batch p={leaf} />
              </group>
            </group>
          ))}
        </group>
      )}
    </>
  );
}
