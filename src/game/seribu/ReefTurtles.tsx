/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { DoubleSide, MeshLambertMaterial, Object3D } from "three";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { LOW_QUALITY } from "../engine/quality";
import { reducedMotion } from "../vehicles/visual";
import {
  TURTLE_ROUTES,
  poseTurtle,
  posePaddle,
  turtleGeometry,
  turtlePaddleGeometry,
} from "./reef-turtle";

const shell = turtleGeometry();
const paddle = turtlePaddleGeometry();
const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
const range = LOW_QUALITY ? 29 : 42;
const body = new Object3D();
const fin = new Object3D();

export function ReefTurtles() {
  const [bodies, attachBody] = useOwnedInstancedMesh();
  const [fins, attachFins] = useOwnedInstancedMesh();
  useFrame(({ camera, clock }) => {
    const turtles = bodies.current;
    const paddles = fins.current;
    if (!turtles || !paddles) return;
    const time = reducedMotion() ? 0 : clock.elapsedTime;
    let n = 0;
    for (let i = 0; i < TURTLE_ROUTES.length; i++) {
      poseTurtle(i, time, body);
      if (camera.position.distanceToSquared(body.position) > range * range) continue;
      turtles.setMatrixAt(n, body.matrix);
      posePaddle(i, -1, time, body, fin);
      paddles.setMatrixAt(n * 2, fin.matrix);
      posePaddle(i, 1, time, body, fin);
      paddles.setMatrixAt(n * 2 + 1, fin.matrix);
      n++;
    }
    turtles.count = n;
    paddles.count = 2 * n;
    if (n) {
      turtles.instanceMatrix.needsUpdate = true;
      paddles.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group name="Penyu Seribu" dispose={null}>
      <instancedMesh
        ref={attachBody}
        args={[shell, material, TURTLE_ROUTES.length]}
        frustumCulled={false}
        raycast={() => {}}
      />
      <instancedMesh
        ref={attachFins}
        args={[paddle, material, 2 * TURTLE_ROUTES.length]}
        frustumCulled={false}
        raycast={() => {}}
      />
    </group>
  );
}
