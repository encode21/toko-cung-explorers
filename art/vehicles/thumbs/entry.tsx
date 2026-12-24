import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { createRoot } from "react-dom/client";
import { Box3, Mesh, Vector3, type Group, type OrthographicCamera } from "three";
import { carReflections } from "@/game/assets/cars/car";
import { useWheelSetupState } from "@/game/assets/cars/use-wheel-setup";
import { Hardtop } from "@/game/bromo/Hardtop";
import { DisplayVehicle } from "@/game/garasi/DisplayVehicle";
import { GearObject } from "@/game/garasi/GearObject";
import type { VehicleKind } from "@/game/vehicles/definitions";
import type { VehicleTuning } from "@/game/vehicles/tuning";

export type Shot = {
  kind: "vehicle" | "jeep" | "helmet" | "glb";
  id: string;
  color: string;
  tuning?: VehicleTuning;
  size: [number, number];
  yaw?: number;
  pitch?: number;
  fill?: number;
};
declare global {
  interface Window {
    show: (shot: Shot) => Promise<string>;
  }
}

function Vehicle({ shot, ready }: { shot: Shot; ready: () => void }) {
  const model = shot.id as VehicleKind;
  const { setup, status } = useWheelSetupState(model, shot.tuning);
  useEffect(() => {
    if (status === "ready") ready();
  }, [status, ready]);
  if (status !== "ready") return null;
  return (
    <DisplayVehicle
      model={model}
      color={shot.color}
      stockColor={shot.color}
      setup={setup}
      tuning={shot.tuning}
    />
  );
}

function Ready({ ready, children }: { ready: () => void; children: ReactNode }) {
  useEffect(ready, [ready]);
  return children;
}

function Glb({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return <primitive object={scene} />;
}

/** Same camera and lights as VehicleStill, at the size and angle of the catalogue artwork. */
function Studio({ shot, done }: { shot: Shot; done: (image: string) => void }) {
  const group = useRef<Group>(null);
  const [loaded, setLoaded] = useState(false);
  const [ready] = useState(() => () => setLoaded(true));
  const { gl, scene, camera, size } = useThree();
  useLayoutEffect(() => {
    // Cars bring their own reflections. Bare rims and brakes need some to show their metal.
    if (shot.kind === "glb") scene.environment = carReflections();
    if (!loaded) return;
    const timer = setTimeout(() => {
      const box = new Box3().setFromObject(group.current!, true);
      const centre = box.getCenter(new Vector3());
      const { yaw = 0.9, pitch = 0.22, fill = 0.94 } = shot;
      camera.position
        .set(Math.sin(yaw), Math.tan(pitch), Math.cos(yaw))
        .multiplyScalar(12)
        .add(centre);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      // Fit the projected corners of the real shape, not its box.
      const view = new Box3();
      const point = new Vector3();
      group.current!.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const { position } = part.geometry.attributes;
        for (let i = 0; i < position.count; i += 7)
          view.expandByPoint(
            point
              .fromBufferAttribute(position, i)
              .applyMatrix4(part.matrixWorld)
              .applyMatrix4(camera.matrixWorldInverse),
          );
      });
      const extent = view.getSize(new Vector3());
      const middle = view.getCenter(new Vector3());
      const lens = camera as OrthographicCamera;
      lens.translateX(middle.x);
      lens.translateY(middle.y);
      lens.zoom = fill * Math.min(size.width / extent.x, size.height / extent.y);
      lens.updateProjectionMatrix();
      gl.render(scene, lens);
      done(gl.domElement.toDataURL("image/png"));
    }, 250);
    return () => clearTimeout(timer);
  }, [loaded, camera, done, gl, scene, shot, size]);
  return (
    <>
      <hemisphereLight args={["#eaf4ff", "#918ea0", 2.4]} />
      <directionalLight position={[4, 7, 5]} color="#fff6e8" intensity={2.45} />
      <directionalLight position={[-4, 4, -5]} color="#bdd7ff" intensity={1.45} />
      <group ref={group}>
        {shot.kind === "vehicle" ? (
          <Vehicle shot={shot} ready={ready} />
        ) : (
          <Ready ready={ready}>
            {shot.kind === "jeep" ? (
              <Hardtop id="thumb" color={shot.color} lightsEnabled={false} />
            ) : shot.kind === "helmet" ? (
              <GearObject kind="helmet" item={{ id: shot.id, color: shot.color }} />
            ) : (
              <Glb url={shot.id} />
            )}
          </Ready>
        )}
      </group>
    </>
  );
}

const root = createRoot(document.getElementById("root")!);
let key = 0;
window.show = (shot) =>
  new Promise((done) =>
    root.render(
      <div style={{ width: shot.size[0] * 2, height: shot.size[1] * 2 }}>
        <Canvas
          key={++key}
          orthographic
          dpr={1}
          gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
        >
          <Studio shot={shot} done={done} />
        </Canvas>
      </div>,
    ),
  );
