/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, LinearFilter, SRGBColorSpace } from "three";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "../../vehicles/definitions";
import { CabinSteering } from "./CabinSteering";
import { rideTelemetry } from "../../vehicles/runtime";

// These older procedural cars normally show a single thick ring through tinted glass.
// Swap just that ring for a close-up wheel and instrument pod while in the driver's seat.
export function LegacyCabin({ model }: { model: VehicleKind }) {
  const seat = VEHICLE_DEFINITIONS[model].seats[0]!;
  const [, y, z] = seat.grips[0];
  const panel = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearFilter;
    texture.generateMipmaps = false;
    let lastSpeed = -1,
      lastRpm = -1,
      lastGear = "";
    return {
      texture,
      update() {
        const speed = Math.round(Math.abs(rideTelemetry.speed) * 3.6);
        const rpm = Math.round(rideTelemetry.rpm * 24);
        if (speed === lastSpeed && rpm === lastRpm && rideTelemetry.gear === lastGear) return;
        lastSpeed = speed;
        lastRpm = rpm;
        lastGear = rideTelemetry.gear;
        ctx.fillStyle = "#0b1520";
        ctx.fillRect(0, 0, 384, 128);
        for (let i = 0; i < 24; i++) {
          ctx.fillStyle = i >= rpm ? "#293e50" : i >= 20 ? "#ff6354" : "#4eead4";
          ctx.fillRect(26 + 14 * i, 15, 10, 12);
        }
        ctx.textAlign = "center";
        ctx.fillStyle = "#f8ffff";
        ctx.font = "bold 80px sans-serif";
        ctx.fillText(String(speed), 147, 106);
        ctx.fillStyle = "#95b1cd";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText("km/j", 242, 102);
        ctx.fillStyle = "#61f4d8";
        ctx.font = "bold 52px sans-serif";
        ctx.fillText(rideTelemetry.gear, 305, 96);
        texture.needsUpdate = true;
      },
    };
  }, []);
  useEffect(() => () => panel.texture.dispose(), [panel]);
  useFrame(() => panel.update());
  const compact = model === "jeepney";
  return (
    <group position={[seat.cushion[0], y, z]}>
      <group position={[0, compact ? 0.116 : 0.034, compact ? 0.108 : 0.192]} rotation-x={0.29}>
        <mesh position-z={0.08}>
          <boxGeometry args={[0.36, 0.14, 0.16]} />
          <meshStandardMaterial color="#1b2532" />
        </mesh>
        <mesh rotation-y={Math.PI} position-z={-0.002}>
          <planeGeometry args={[0.328, 0.108]} />
          <meshBasicMaterial map={panel.texture} toneMapped={false} />
        </mesh>
      </group>
      <group rotation-x={0.32} position={[0, compact ? 0.046 : 0, compact ? -0.05 : 0]}>
        <CabinSteering>
          <mesh>
            <torusGeometry args={[0.215, 0.023, 12, 64]} />
            <meshStandardMaterial color="#222833" roughness={0.68} />
          </mesh>
          <mesh position-y={0.215} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.024, 0.024, 0.02, 20]} />
            <meshBasicMaterial color="#ffb52e" />
          </mesh>
          {[0, Math.PI / 2, Math.PI].map((angle) => (
            <group key={angle} rotation-z={angle}>
              <mesh position-x={-0.115}>
                <boxGeometry args={[0.19, 0.048, 0.025]} />
                <meshStandardMaterial color="#444d59" />
              </mesh>
            </group>
          ))}
          <mesh rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.087, 0.08, 0.058, 32]} />
            <meshStandardMaterial color="#262d36" />
          </mesh>
        </CabinSteering>
      </group>
    </group>
  );
}
