/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { frontAxle, steeringGrips } from "../vehicles/motorcycle-fit";
import { Quaternion, CanvasTexture, LinearFilter, SRGBColorSpace, type Group } from "three";
import { RIDE_REDLINE } from "../audio/ride-engine-params";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import type { MotorcycleModel } from "../vehicles/motorcycles";
import { rideTelemetry, useVehicleInput } from "../vehicles/runtime";
import { useDriverHands } from "./cars/use-driver-hands";

function bikeDisplay() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 104;
  const ctx = canvas.getContext("2d")!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  let lastSpeed = -1,
    lastGear = "",
    lastBars = -1;
  function update() {
    const { speed, gear, rpm } = rideTelemetry;
    const kmh = Math.round(Math.abs(speed) * 3.6);
    const bars = Math.round(rpm * 20);
    if (kmh === lastSpeed && gear === lastGear && bars === lastBars) return;
    lastSpeed = kmh;
    lastGear = gear;
    lastBars = bars;
    ctx.clearRect(0, 0, 256, 104);
    ctx.fillStyle = "#071621";
    ctx.beginPath();
    ctx.roundRect(0, 0, 256, 104, 16);
    ctx.fill();
    for (let i = 0; i < 20; i++) {
      const red = (i + 1) / 20 >= RIDE_REDLINE;
      ctx.fillStyle = i < bars ? (red ? "#ff6345" : "#65ffde") : red ? "#a53128" : "#31495c";
      ctx.fillRect(9 + i * 12, 10, 9, 13);
    }
    ctx.fillStyle = "#fff";
    ctx.textAlign = "right";
    ctx.font = "bold 76px sans-serif";
    ctx.fillText(String(kmh), 146, 91);
    ctx.font = "bold 21px sans-serif";
    ctx.fillText("km/j", 191, 88);
    ctx.fillStyle = gear === "N" ? "#6cffb8" : "#ffcc67";
    ctx.font = "bold 60px sans-serif";
    ctx.fillText(gear, 243, 86);
    texture.needsUpdate = true;
  }
  return { texture, update };
}

export function RiderCockpit({
  model,
  steering,
  jacket,
}: {
  model: MotorcycleModel;
  steering: { steer: number };
  jacket: string | undefined;
}) {
  const seat = VEHICLE_DEFINITIONS[model].seats[0]!;
  const hands = useDriverHands(0, jacket);
  const twist = useRef(0);
  const cluster = useRef<Group>(null);
  const [, hy, hz] = frontAxle(model);
  const fork = useMemo(() => new Quaternion(), []);
  const display = useMemo(bikeDisplay, []);
  useEffect(() => () => display.texture.dispose(), [display]);
  useFrame((_, dt) => {
    const gas = Math.max(0, useVehicleInput.getState().throttle);
    twist.current += (gas - twist.current) * (1 - Math.exp(-14 * dt));
    const grips = steeringGrips(model, steering.steer, fork);
    hands.holdBars(grips, twist.current, fork);
    if (cluster.current) {
      if (model === "motorcycle" || model === "sport-bike") cluster.current.quaternion.copy(fork);
      else cluster.current.quaternion.identity();
    }
    display.update();
  });

  // Match each instrument pod. The Vespa dial faces the rider behind the headlamp.
  const [y, z, pitch, width, height]: [number, number, number, number, number] =
    model === "cung-eclipse"
      ? [1.018, 0.687, -0.59, 0.162, 0.064]
      : model === "sport-bike"
        ? [1.376, 0.168, -0.77, 0.13, 0.059]
        : model === "motorcycle"
          ? [1.294, 0.252, -0.7, 0.122, 0.05]
          : [seat.cushion[1] + 0.468, 0.332, -Math.PI / 2, 0.147, 0.107];
  return (
    <>
      <primitive object={hands.root} dispose={null} />
      <group position={[0, hy, hz]} ref={cluster}>
        <mesh position={[0, y - hy, z - hz]} rotation={[pitch, Math.PI, 0, "YXZ"]}>
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial
            map={display.texture}
            toneMapped={false}
            transparent
            depthWrite={false}
          />
        </mesh>
      </group>
    </>
  );
}
