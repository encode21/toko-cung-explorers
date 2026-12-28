/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Color, DoubleSide, MeshLambertMaterial, Object3D } from "three";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { LOW_QUALITY } from "../engine/quality";
import { reducedMotion } from "../vehicles/visual";
import { REEFS, reefFishGeometry, reefFishPose, reefGeometry } from "./reef-model";

const coral = reefGeometry(),
  fish = reefFishGeometry();
const stone = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
const scales = stone.clone();
const wave = { value: 0 };
scales.onBeforeCompile = (shader) => {
  shader.uniforms["reefTime"] = wave;
  shader.vertexShader =
    "uniform float reefTime;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
     float tail = smoothstep(.035, .26, -position.x);
     transformed.z += .047 * tail * sin(reefTime + instanceMatrix[3].z * 4. + position.x * 8.);`,
    );
};

const transform = new Object3D();
const shoal = ["#ffb128", "#57d9ff", "#fff462", "#ff7c89"].map((c) => new Color(c));
const colours = ["#ffdfed", "#fffcff", "#d0d7ff", "#ffbaff"].map((c) => new Color(c));
const count = LOW_QUALITY ? 5 : 7;
const range = LOW_QUALITY ? 29 : 42;
const patches = REEFS.reduce((n, site) => n + site.patches.length, 0);

export function Reefs() {
  const [gardens, attachGardens] = useOwnedInstancedMesh();
  const [schools, attachSchools] = useOwnedInstancedMesh();
  useFrame(({ camera, clock }) => {
    const bed = gardens.current,
      shoals = schools.current;
    if (!bed || !shoals) return;
    const time = reducedMotion() ? 0 : clock.elapsedTime;
    wave.value = time * 9;
    let n = 0,
      k = 0;
    for (let i = 0; i < REEFS.length; i++) {
      const site = REEFS[i]!;
      if ((site.x - camera.position.x) ** 2 + (site.z - camera.position.z) ** 2 > range ** 2)
        continue;
      for (const [j, p] of site.patches.entries()) {
        transform.position.set(p.x, p.y, p.z);
        transform.rotation.set(0, p.yaw, 0);
        transform.scale.setScalar(p.scale);
        transform.updateMatrix();
        bed.setColorAt(n, colours[(i + j) % colours.length]!);
        bed.setMatrixAt(n++, transform.matrix);
      }
      for (let j = 0; j < count; j++) {
        const p = reefFishPose(site, j, time);
        transform.position.set(p.x, p.y, p.z);
        transform.rotation.set(0, p.yaw, 0);
        transform.scale.setScalar(1.13 + 0.2 * Math.cos(j * 4));
        transform.updateMatrix();
        shoals.setColorAt(k, shoal[i % shoal.length]!);
        shoals.setMatrixAt(k++, transform.matrix);
      }
    }
    bed.count = n;
    shoals.count = k;
    for (const batch of [bed, shoals]) {
      if (!batch.count) continue;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  });
  return (
    <group name="Terumbu Seribu" dispose={null}>
      <instancedMesh
        ref={attachGardens}
        args={[coral, stone, patches]}
        frustumCulled={false}
        raycast={() => {}}
      />
      <instancedMesh
        ref={attachSchools}
        args={[fish, scales, count * REEFS.length]}
        frustumCulled={false}
        raycast={() => {}}
      />
    </group>
  );
}
