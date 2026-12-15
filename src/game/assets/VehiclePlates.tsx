/** @jsxImportSource @/game/jsx */
import { CanvasTexture, SRGBColorSpace } from "three";
import { CAR_BLUEPRINTS, sculptedNose, type BlueprintModel } from "../vehicles/blueprints";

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
export function VehiclePlates({ model }: { model: BlueprintModel }) {
  const half = CAR_BLUEPRINTS[model].length / 2;
  return (
    <>
      {(model === "baja-ev" ? [-1] : [1, -1]).map((side) => {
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
