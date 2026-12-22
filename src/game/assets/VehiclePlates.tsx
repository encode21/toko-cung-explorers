/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace } from "three";
import { CAR_BLUEPRINTS, sculptedNose, type BlueprintModel } from "../vehicles/blueprints";
import { displayedPlate } from "../vehicles/license-plate";
import { drawPlate } from "../vehicles/plate-art";
import { plateMounts } from "../vehicles/plate-mounts";
import type { VehicleTuning } from "../vehicles/tuning";

let plate: CanvasTexture | undefined;
function plateMap() {
  if (plate) return plate;
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 108;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#eeede6";
  ctx.fillRect(0, 0, 384, 108);
  ctx.strokeStyle = ctx.fillStyle = "#16202c";
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 372, 96);
  ctx.font = "bold 61px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("B 2026 TC", 192, 76);
  plate = new CanvasTexture(canvas);
  plate.colorSpace = SRGBColorSpace;
  return plate;
}

/** One shared plate texture, including for the demand-rendered garage preview. */
function StockPlates({ model }: { model: BlueprintModel }) {
  const half = CAR_BLUEPRINTS[model].length / 2;
  return (
    <>
      {[1, -1].map((side) => {
        const nose = side > 0 && sculptedNose(model);
        return (
          <mesh
            key={side}
            position={[0, nose ? 0.545 : 0.56, side * (half + (nose ? 0.101 : 0.05))]}
            rotation-y={side < 0 ? Math.PI : 0}
          >
            <planeGeometry args={[0.438, 0.124]} />
            <meshStandardMaterial map={plateMap()} roughness={0.65} />
          </mesh>
        );
      })}
    </>
  );
}

function CustomPlates({
  design: { text, theme, electric, rearOnly },
  mounts,
}: {
  design: NonNullable<ReturnType<typeof displayedPlate>>;
  mounts: ReturnType<typeof plateMounts>;
}) {
  const invalidate = useThree((s) => s.invalidate);
  // One texture per vehicle. Update in place even while a dent uses cloned materials.
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 252;
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, []);
  useLayoutEffect(() => {
    drawPlate(texture.image, theme, text, electric);
    texture.needsUpdate = true;
    invalidate();
  }, [texture, theme, text, electric, invalidate]);
  useEffect(() => () => texture.dispose(), [texture]);
  return mounts.map(({ position, rotation, width, height }, index) => {
    // Without a front plate, show the car's own front exactly as it was designed.
    if (rearOnly && !index) return null;
    return (
      <group
        key={index}
        name={index ? "plate-rear" : "plate-front"}
        position={position}
        rotation={rotation}
      >
        <mesh position-z={-0.016}>
          <boxGeometry args={[width * 0.99, height * 0.98, 0.03, 6, 2]} />
          <meshStandardMaterial color="#20242a" roughness={0.43} />
        </mesh>
        <mesh>
          <planeGeometry args={[width, height, 6, 2]} />
          <meshStandardMaterial
            map={texture}
            emissiveMap={texture}
            emissive="#ffffff"
            emissiveIntensity={0.18}
            alphaTest={0.5}
            roughness={0.62}
          />
        </mesh>
      </group>
    );
  });
}

export function VehiclePlates({
  model,
  tuning,
  blueprint,
}: {
  model: string;
  tuning?: VehicleTuning | null | undefined;
  blueprint?: BlueprintModel | undefined;
}) {
  const design = displayedPlate(model, tuning);
  if (!design) return blueprint ? <StockPlates model={blueprint} /> : null;
  const mounts = plateMounts(model, tuning?.bodyKit);
  return mounts.length ? <CustomPlates design={design} mounts={mounts} /> : null;
}
