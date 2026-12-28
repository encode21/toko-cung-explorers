/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  DoubleSide,
  Frustum,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Object3D,
  Quaternion,
  Sphere,
  Vector3,
} from "three";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { LOW_QUALITY } from "../engine/quality";
import { reducedMotion } from "../vehicles/visual";
import {
  REEFS,
  reefFishGeometry,
  reefFishPose,
  reefGeometry,
  type ReefPiece,
  type SeabedKind,
} from "./reef-model";
import { grassGeometry, shellGeometry, starfishGeometry } from "./reef-floor";
import { ReefTurtles } from "./ReefTurtles";
import { SERIBU_SEA, seribuFloorY } from "./model";
import { caustics, surfShader, tideTime } from "../swimming/shoreline";

const geometry = {
  staghorn: reefGeometry(),
  plate: reefGeometry("plate"),
  sponge: reefGeometry("sponge"),
  fan: reefGeometry("fan"),
  rock: reefGeometry("rock"),
  grass: grassGeometry(),
  star: starfishGeometry(),
  shell: shellGeometry(),
};
const fish = reefFishGeometry();
const stone = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
const scales = stone.clone(),
  blades = stone.clone();
const wave = { value: 0 };
stone.onBeforeCompile = (shader) => {
  shader.uniforms["tideTime"] = tideTime;
  shader.uniforms["seaLevel"] = { value: SERIBU_SEA };
  shader.vertexShader =
    "varying vec3 reefPoint;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      reefPoint=(instanceMatrix*vec4(position,1.)).xyz;`,
    );
  shader.fragmentShader =
    "varying vec3 reefPoint; uniform float seaLevel;\n" +
    surfShader +
    caustics +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      if(cameraPosition.y<seaLevel){
        vec2 p=reefPoint.xz+vec2(.23,.13)*reefPoint.y;
        float mottling=tideNoise((p+vec2(.36,.91)*reefPoint.y)*14.);
        diffuseColor.rgb*=mix(vec3(1.),causticLight(p),.75)*(.89+.28*mottling);
      }`,
    );
};
scales.onBeforeCompile = (shader) => {
  shader.uniforms["reefTime"] = wave;
  shader.vertexShader =
    "uniform float reefTime;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
     float tail = smoothstep(.035, .26, -position.x);
     transformed.z += .047 * tail * sin(reefTime * 9. + instanceMatrix[3].z * 4. + position.x * 8.);`,
    );
};
blades.onBeforeCompile = (shader) => {
  shader.uniforms["reefTime"] = wave;
  shader.vertexShader =
    "uniform float reefTime;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
     float drift = reefTime*1.45 + dot(instanceMatrix[3].xz,vec2(.87,.62));
     transformed.xz += .39 * position.y*position.y * vec2(sin(drift),.53*cos(drift*.8));`,
    );
};

const transform = new Object3D();
const shoal = ["#ffb128", "#57d9ff", "#fff462", "#ff7c89"].map((c) => new Color(c));
const colours = ["#ffdace", "#fff9ef", "#9acdfd", "#ffc4ef", "#a0ffe0"].map((c) => new Color(c));
const count = LOW_QUALITY ? 5 : 7;
const range = LOW_QUALITY ? 22 : 30;
const kinds = Object.keys(geometry) as SeabedKind[];
const up = new Vector3(0, 1, 0),
  normal = new Vector3();

// Match the incline of the sand under small shells. Large corals keep growing vertically.
function prepare(p: ReefPiece) {
  const { x, y, z, scale, yaw, kind } = p;
  transform.position.set(x, y, z);
  transform.rotation.set(0, yaw, 0);
  if (kind === "star" || kind === "shell") {
    normal
      .set(
        seribuFloorY(x - 0.2, z) - seribuFloorY(x + 0.2, z),
        0.4,
        seribuFloorY(x, z - 0.2) - seribuFloorY(x, z + 0.2),
      )
      .normalize();
    transform.quaternion.premultiply(new Quaternion().setFromUnitVectors(up, normal));
    transform.position.y += 0.008;
  }
  transform.scale.setScalar(scale);
  if (kind === "rock" && scale > 2) transform.scale.y *= 1.32;
  transform.updateMatrix();
  const far = kind === "shell" || kind === "star" ? 13 : kind === "grass" ? 16 : range;
  return {
    kind,
    matrix: transform.matrix.clone(),
    radius: scale * (far === range ? 1.75 : 0.75),
    distance: far * far,
    tint: colours[Math.floor(p.tint * colours.length)]!,
  };
}
const beds = REEFS.map((site) => ({
  ...site,
  pieces: [...site.patches, ...site.floor].map(prepare),
}));
function makeBed() {
  const layers = {} as Record<SeabedKind, InstancedMesh>;
  for (const kind of kinds) {
    const capacity = beds.reduce(
      (n, site) => n + site.pieces.filter((p) => p.kind === kind).length,
      0,
    );
    const layer = new InstancedMesh(geometry[kind], kind === "grass" ? blades : stone, capacity);
    layer.name = kind;
    layer.frustumCulled = false;
    layer.raycast = () => {};
    layer.count = 0;
    layers[kind] = layer;
  }
  return layers;
}

function uploadVisible(mesh: InstancedMesh) {
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, mesh.count * attr.itemSize);
    attr.needsUpdate = true;
  }
}

const sphere = new Sphere(),
  frustum = new Frustum(),
  projection = new Matrix4();
function Seabed() {
  const layers = useMemo(makeBed, []);
  const last = useMemo(
    () => ({ eye: new Vector3(Infinity, 0, 0), rotation: new Quaternion(), fov: 0 }),
    [],
  );
  useEffect(
    () => () => {
      for (const k of kinds) layers[k].dispose();
    },
    [layers],
  );
  useFrame(({ camera }) => {
    // A little padding covers small camera movements without uploading static data every frame.
    const fov = camera.projectionMatrix.elements[0]!;
    if (
      last.eye.distanceToSquared(camera.position) < 0.09 &&
      1 - Math.abs(camera.quaternion.dot(last.rotation)) < 0.000032 &&
      last.fov === fov
    )
      return;
    last.eye.copy(camera.position);
    last.rotation.copy(camera.quaternion);
    last.fov = fov;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const k of kinds) layers[k].count = 0;
    for (const site of beds) {
      if ((site.x - last.eye.x) ** 2 + (site.z - last.eye.z) ** 2 > (range + 8) ** 2) continue;
      for (const p of site.pieces) {
        sphere.center.setFromMatrixPosition(p.matrix);
        sphere.radius = p.radius + 0.9;
        if (
          last.eye.distanceToSquared(sphere.center) > p.distance ||
          !frustum.intersectsSphere(sphere)
        )
          continue;
        const mesh = layers[p.kind];
        mesh.setColorAt(mesh.count, p.tint);
        mesh.setMatrixAt(mesh.count++, p.matrix);
      }
    }
    for (const k of kinds) {
      const mesh = layers[k];
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      uploadVisible(mesh);
    }
  });
  return (
    <>
      {kinds.map((k) => (
        <primitive key={k} object={layers[k]} />
      ))}
    </>
  );
}

export function Reefs() {
  const [schools, attachSchools] = useOwnedInstancedMesh();
  useFrame(({ camera, clock }) => {
    const shoals = schools.current;
    if (!shoals) return;
    const time = reducedMotion() ? 0 : clock.elapsedTime;
    wave.value = time;
    let k = 0;
    for (let i = 0; i < REEFS.length; i++) {
      const site = REEFS[i]!;
      if ((site.x - camera.position.x) ** 2 + (site.z - camera.position.z) ** 2 > range ** 2)
        continue;
      for (let j = 0; j < count; j++) {
        const p = reefFishPose(site, j, time);
        transform.position.set(p.x, p.y, p.z);
        transform.rotation.set(0, p.yaw, 0.085 * Math.sin(time + site.phase + j));
        transform.scale.setScalar(1.06 + 0.23 * Math.cos(j * 4));
        transform.scale.y *= 0.78 + 0.28 * Math.cos(site.phase);
        transform.updateMatrix();
        shoals.setColorAt(k, shoal[i % shoal.length]!);
        shoals.setMatrixAt(k++, transform.matrix);
      }
    }
    shoals.count = k;
    if (k) uploadVisible(shoals);
  });
  return (
    <group name="Terumbu Seribu" dispose={null}>
      <Seabed />
      <ReefTurtles />
      <instancedMesh
        name="Ikan karang"
        ref={attachSchools}
        args={[fish, scales, count * REEFS.length]}
        frustumCulled={false}
        raycast={() => {}}
      />
    </group>
  );
}
