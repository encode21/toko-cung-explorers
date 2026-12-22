/** @jsxImportSource @/game/jsx */
import { useLayoutEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWheelSetupState } from "../assets/cars/use-wheel-setup";
import type { VehicleAppearance } from "../vehicles/thumbnails";
import { DisplayVehicle } from "./DisplayVehicle";

type Finish = (image?: string) => void;

export function VehicleStill({ vehicle, finish }: { vehicle: VehicleAppearance; finish: Finish }) {
  const { model, color, stockColor, tuning } = vehicle;
  const { setup, status } = useWheelSetupState(model, tuning ?? undefined);
  const group = useRef<THREE.Group>(null);
  const {
    gl,
    scene,
    camera,
    size: { width, height },
  } = useThree();

  useLayoutEffect(() => {
    if (status === "error") return finish();
    if (status !== "ready") return;
    // The Suspense boundary has committed the model. Let wheel and body layout
    // effects finish before capturing the single frame, with no game camera or HUD.
    const frame = requestAnimationFrame(() => {
      try {
        if (!group.current || gl.getContext().isContextLost()) return finish();
        const box = new THREE.Box3().setFromObject(group.current);
        if (box.isEmpty()) return finish();
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const yaw = 0.9,
          pitch = 0.22;
        const sin = Math.sin(yaw),
          cos = Math.cos(yaw);
        const span = size.x * cos + size.z * sin;
        const rise = size.y * Math.cos(pitch) + (size.z * cos + size.x * sin) * Math.sin(pitch);
        camera.position.set(sin, Math.tan(pitch), cos).multiplyScalar(12).add(center);
        camera.lookAt(center);
        camera.zoom = 0.97 * Math.min(width / span, height / rise);
        camera.updateProjectionMatrix();
        gl.render(scene, camera);
        finish(gl.domElement.toDataURL("image/webp", 0.95));
      } catch {
        finish();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [camera, finish, gl, scene, status, setup, width, height]);

  return (
    <>
      <hemisphereLight args={["#eaf4ff", "#918ea0", 2.4]} />
      <directionalLight position={[4, 7, 5]} color="#fff6e8" intensity={2.45} />
      <directionalLight position={[-4, 4, -5]} color="#bdd7ff" intensity={1.45} />
      <group ref={group} position-y={setup?.lift ?? 0}>
        <DisplayVehicle
          model={model}
          color={color}
          stockColor={stockColor}
          setup={setup}
          tuning={tuning}
        />
      </group>
    </>
  );
}
