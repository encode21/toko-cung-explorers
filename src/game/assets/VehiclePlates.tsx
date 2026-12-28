/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import {
  BoxGeometry,
  CanvasTexture,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import { CAR_BLUEPRINTS, sculptedNose, type BlueprintModel } from "../vehicles/blueprints";
import { displayedPlate, STOCK_PLATE } from "../vehicles/license-plate";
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

const backing = new BoxGeometry(0.99, 0.98, 0.03, 6, 2);
const backingMaterial = new MeshStandardMaterial({ color: "#20242a", roughness: 0.43 });
const face = new PlaneGeometry(1, 1, 6, 2);
let factoryEV: ReturnType<typeof printedPlate> | undefined;

function printedPlate() {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 252;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const material = new MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: "#ffffff",
    emissiveIntensity: 0.18,
    alphaTest: 0.5,
    roughness: 0.62,
  });
  return { material, map };
}

function CustomPlates({
  design: { text, theme, electric, rearOnly },
  mounts,
  factory,
  warmup,
}: {
  design: NonNullable<ReturnType<typeof displayedPlate>>;
  mounts: ReturnType<typeof plateMounts>;
  factory: boolean;
  warmup: boolean;
}) {
  const invalidate = useThree((s) => s.invalidate);
  // Factory EV plates share the warmed artwork. Editable plates keep a private texture.
  const { material, map } = useMemo(() => {
    if (!factory) return printedPlate();
    if (!factoryEV) {
      factoryEV = printedPlate();
      drawPlate(factoryEV.map.image, "jakarta", STOCK_PLATE, true);
    }
    return factoryEV;
  }, [factory]);
  useLayoutEffect(() => {
    if (factory) return;
    drawPlate(map.image, theme, text, electric);
    map.needsUpdate = true;
    invalidate();
  }, [factory, map, theme, text, electric, invalidate]);
  useEffect(() => {
    if (factory) return;
    return () => {
      map.dispose();
      material.dispose();
    };
  }, [material, map, factory]);
  return mounts.map(({ position, rotation, width, height }, index) => {
    // Without a front plate, show the car's own front exactly as it was designed.
    if (rearOnly && !index) return null;
    return (
      <group
        key={index}
        name={index ? "plate-rear" : "plate-front"}
        position={position}
        rotation={rotation}
        scale={[width, height, 1]}
        dispose={null}
      >
        <mesh
          position-z={-0.016}
          geometry={backing}
          material={backingMaterial}
          frustumCulled={!warmup}
        />
        <mesh geometry={face} material={material} frustumCulled={!warmup} />
      </group>
    );
  });
}

export function VehiclePlates({
  model,
  tuning,
  blueprint,
  warmup = false,
}: {
  model: string;
  tuning?: VehicleTuning | null | undefined;
  blueprint?: BlueprintModel | undefined;
  warmup?: boolean;
}) {
  const design = displayedPlate(model, tuning);
  if (!design) return blueprint ? <StockPlates model={blueprint} /> : null;
  const mounts = plateMounts(model, tuning?.bodyKit);
  return mounts.length ? (
    <CustomPlates design={design} mounts={mounts} factory={!tuning?.plateText} warmup={warmup} />
  ) : null;
}
