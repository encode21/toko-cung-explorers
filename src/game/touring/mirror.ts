import * as T from "three";
import { LAKE_Y, outlineDistance, shoreX, shoreZ } from "./patenggang";
import { islands } from "./regions";
import { paths } from "./model";

export { LAKE_Y };

// One texel per terrain vertex. The 9x9 streamed tiles wrap in world space,
// so moving one cell only replaces the newly visible strip of shoreline.
export function shoreField(lake: boolean) {
  const size = 24 * 9;
  const pixels = new Uint8Array(size * size);
  const map = new T.DataTexture(pixels, size, size, T.RedFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const index = (v: number) => (((v / 4) % size) + size) % size;
  const level = lake ? LAKE_Y : 28;
  const shores = lake ? [{ x: shoreX, z: shoreZ, shape: paths.island }] : islands;
  return {
    map,
    lake,
    level,
    update(land: T.BufferGeometry, basin: Uint8Array) {
      const p = land.getAttribute("position");
      // Only tiles near an island need the shallow shelf and breaking foam.
      const mid = (p.count - 1) / 2;
      const site = shores.find(
        ({ x, z, shape }) =>
          Math.hypot(p.getX(mid) - x - shape[0]![0]!, p.getZ(mid) - z - shape[0]![1]!) < 166,
      );
      for (let i = 0; i < p.count; i++) {
        let depth = lake && !basin[i] ? -1 : level - p.getY(i);
        if (site && depth > 0) {
          const d = outlineDistance(p.getX(i) - site.x, p.getZ(i) - site.z, site.shape);
          depth = Math.min(depth, (d - 1.7) * 0.32);
        }
        pixels[index(p.getX(i)) + size * index(p.getZ(i))] = T.MathUtils.clamp(
          64 + depth * 40,
          0,
          255,
        );
      }
      map.needsUpdate = true;
    },
  };
}

/** The lake and fountain stream in disjoint cells and share one display-colour reflection. */
export const lakeMirror = {
  mesh: null as T.Mesh | null,
  reach: Infinity,
  map: { value: null as T.FramebufferTexture | null },
  matrix: { value: new T.Matrix4() },
  amount: { value: 0 },
};

const eye = new T.PerspectiveCamera();
const frustum = new T.Frustum();
const view = new T.Matrix4();
const planeCenter = new T.Vector3();
const ahead = new T.Vector3();
const water = new T.Plane();
const clip = new T.Vector4();
const corner = new T.Vector4();
const toUv = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** The view from below the water plane, or nothing while the surface is out of sight. */
export function mirrorCamera(camera: T.PerspectiveCamera) {
  const { mesh, matrix } = lakeMirror;
  if (!mesh?.parent || !mesh.visible) return;
  camera.updateMatrixWorld();
  eye.position.setFromMatrixPosition(camera.matrixWorld);
  const level = mesh.getWorldPosition(planeCenter).y;
  if (
    eye.position.y < level + 0.2 ||
    eye.position.distanceToSquared(planeCenter) > lakeMirror.reach ** 2
  )
    return;
  view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  if (!frustum.setFromProjectionMatrix(view).intersectsObject(mesh)) return;
  return reflectCamera(camera, level, matrix.value);
}

/**
 * The camera mirrored in the plane y = level. `at` receives world to reflection coordinates.
 * Anything lower than `skip` above the plane is left out.
 */
export function reflectCamera(
  camera: T.PerspectiveCamera,
  level: number,
  at: T.Matrix4,
  far = camera.far,
  skip = 0,
) {
  eye.position.setFromMatrixPosition(camera.matrixWorld);
  camera.getWorldDirection(ahead).add(eye.position);
  ahead.y = 2 * level - ahead.y;
  eye.position.y = 2 * level - eye.position.y;
  eye.up.set(0, 1, 0).transformDirection(camera.matrixWorld);
  eye.up.y *= -1;
  eye.lookAt(ahead);
  eye.near = camera.near;
  eye.far = far;
  eye.fov = camera.fov;
  eye.aspect = camera.aspect;
  eye.zoom = camera.zoom;
  eye.updateMatrixWorld();
  eye.updateProjectionMatrix();
  at.copy(toUv).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);

  // Move the near plane onto the water so the lake bed cannot cover the reflection (Lengyel).
  water.normal.set(0, 1, 0);
  water.constant = -level - skip;
  water.applyMatrix4(eye.matrixWorldInverse);
  clip.set(water.normal.x, water.normal.y, water.normal.z, water.constant);
  const p = eye.projectionMatrix.elements;
  corner.set(
    (Math.sign(clip.x) + p[8]!) / p[0]!,
    (Math.sign(clip.y) + p[9]!) / p[5]!,
    -1,
    (1 + p[10]!) / p[14]!,
  );
  clip.multiplyScalar(2 / clip.dot(corner));
  p[2] = clip.x;
  p[6] = clip.y;
  p[10] = clip.z + 1;
  p[14] = clip.w;
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  return eye;
}
