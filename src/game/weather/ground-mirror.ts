import * as T from "three";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { displayTarget } from "../engine/display-target";
import { reflectCamera } from "../touring/mirror";

let target: T.WebGLRenderTarget | undefined;
/** One picture is shared: only a single surface reflects at a time. */
export const groundMirror = {
  map: { value: null as T.Texture | null },
  at: { value: new T.Matrix4() },
};
export function freeGroundMirror() {
  target?.dispose();
  target = undefined;
  groundMirror.map.value = null;
}

/**
 * Surfaces that carry the water themselves. Where the road climbs past the level of the picture it
 * would show its own asphalt instead of the sky.
 */
export const underWater = new Set<T.Object3D>();

const size = new T.Vector2();
/**
 * Draws the world below the plane y = level. Call from the surface's `onBeforeRender`, so nothing
 * is drawn while the water is out of view. Only on the High tier while the game runs smoothly.
 */
export function drawGroundMirror(
  gl: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
  surface: T.Object3D,
  level: number,
) {
  const { tier, sharp } = useRenderBudget.getState();
  if (tier !== "HIGH" || !sharp || camera.matrixWorld.elements[13]! < level + 0.1) return false;
  const eye = reflectCamera(
    camera as T.PerspectiveCamera,
    level,
    groundMirror.at.value,
    140,
    // Road paint lies just above the puddles and would show its underside.
    0.05,
  );
  gl.getDrawingBufferSize(size);
  const scale = Math.min(0.5, 960 / size.x);
  target ??= displayTarget({});
  target.setSize(Math.round(size.x * scale), Math.round(size.y * scale));

  const current = gl.getRenderTarget();
  const { autoUpdate } = gl.shadowMap;
  const { matrixWorldAutoUpdate } = scene;
  gl.shadowMap.autoUpdate = false;
  scene.matrixWorldAutoUpdate = false;
  surface.visible = false;
  for (const o of underWater) o.visible = false;
  // Other water in view must not read the picture while it is being drawn.
  groundMirror.map.value = null;
  gl.setRenderTarget(target);
  gl.clear();
  gl.render(scene, eye);
  gl.setRenderTarget(current);
  surface.visible = true;
  for (const o of underWater) o.visible = true;
  groundMirror.map.value = target.texture;
  scene.matrixWorldAutoUpdate = matrixWorldAutoUpdate;
  gl.shadowMap.autoUpdate = autoUpdate;
  return true;
}
