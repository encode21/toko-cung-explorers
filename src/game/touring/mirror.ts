import * as T from "three";

export const LAKE_Y = 274.4;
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

  camera.getWorldDirection(ahead).add(eye.position);
  ahead.y = 2 * level - ahead.y;
  eye.position.y = 2 * level - eye.position.y;
  eye.up.set(0, 1, 0).transformDirection(camera.matrixWorld);
  eye.up.y *= -1;
  eye.lookAt(ahead);
  eye.far = camera.far;
  eye.updateMatrixWorld();
  eye.projectionMatrix.copy(camera.projectionMatrix);
  matrix.value.copy(toUv).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);

  // Move the near plane onto the water so the lake bed cannot cover the reflection (Lengyel).
  water.normal.set(0, 1, 0);
  water.constant = -level;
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
