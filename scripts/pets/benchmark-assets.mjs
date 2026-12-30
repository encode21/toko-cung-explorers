// Exercise each real age/LOD combination in Chrome, with an articulated pose and a round trip.
import {
  Box3,
  Color,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { worldPetRig } from "@rig";
import { mountType } from "@/game/pets/ride";
import { lineup } from "./benchmark-lineup.mjs";

function sheet(cols, rows, size) {
  const canvas = document.createElement("canvas");
  canvas.width = cols * size;
  canvas.height = rows * size;
  const ctx = canvas.getContext("2d");
  return {
    capture(image, x, y) {
      ctx.drawImage(image, x * size, y * size, size, size);
    },
    encode() {
      return canvas.toDataURL("image/webp", 0.95);
    },
  };
}
window.scan = async ({ baseline, only }) => {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setSize(312, 312);
  const gl = renderer.getContext();
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  scene.background = new Color(0xe0ecf6);
  const key = new DirectionalLight(0xfff6df, 1.62);
  key.position.set(-3, 5, 4);
  scene.add(key, new HemisphereLight(0xe5f4ff, 0xe8c4bc, 1.94));
  const rides = lineup.filter(mountType);
  const ages = sheet(lineup.length, 4, 160),
    mountedSheet = sheet(rides.length, 2, 256);
  const results = [];
  performance.setResourceTimingBufferSize(1000);
  for (const [column, kind] of lineup.entries()) {
    if (only && !only.includes(kind)) continue;
    for (const variant of [0, 1, 2, 3, ...(rides.includes(kind) ? ["ride"] : [])]) {
      const mounted = variant === "ride";
      const stage = mounted ? 3 : variant;
      const flying = mounted && mountType(kind) === "air";
      const rig = worldPetRig(kind, stage, 1, mounted);
      const { root } = rig;
      scene.add(root);
      const pose = {
        distance: 3,
        speed: flying ? 12 : mounted ? 4.6 : 1.2,
        happy: Infinity,
        sit: 0,
        roll: 0,
      };
      const result = { kind, stage, mounted, lods: [] };
      const levels = baseline ? [0] : [0, 1, 2, 0];
      for (const [i, lod] of levels.entries()) {
        pose.distance = [3, 15, 32][lod];
        rig.animate(0, 0, pose, flying);
        await rig.ready;
        for (let n = 0; n < (i ? 3 : 42); n++) rig.animate(n / 60, 1 / 60, pose, flying);
        if (!baseline && (!root.userData.hybrid || root.userData.lod !== lod))
          throw Error(
            "Unexpected rig " + JSON.stringify({ kind, variant, lod, actual: root.userData.lod }),
          );
        for (const side of mounted && i === 0 ? [0, 1] : [0]) {
          root.rotation.set(0.15, side ? 1.93 : -0.59, 0);
          root.updateMatrixWorld(true);
          const box = new Box3().setFromObject(root, true);
          const { x, y } = box.getSize(new Vector3());
          if (!(x > 0 && y > 0 && x < 30 && y < 30))
            throw Error("Invalid bounds " + kind + " " + variant + " " + lod);
          box.getCenter(camera.position);
          camera.position.z += 30;
          camera.zoom = 1.75 / Math.max(x, y);
          camera.updateProjectionMatrix();
          renderer.render(scene, camera);
          const { calls, triangles } = renderer.info.render;
          if (!calls || !triangles || gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
            throw Error("WebGL render failed for " + kind + " " + variant + " " + lod);
          if (!side) result.lods.push([lod, calls, triangles]);
          if (!i) {
            if (mounted) mountedSheet.capture(renderer.domElement, rides.indexOf(kind), side);
            else ages.capture(renderer.domElement, column, stage);
          }
        }
      }
      results.push(result);
      root.removeFromParent();
      rig.dispose();
    }
  }
  const files = new Set(
    performance
      .getEntriesByType("resource")
      .map((e) => new URL(e.name).pathname)
      .filter((p) => p.endsWith(".glb")),
  );
  if (!baseline && files.size !== (only?.length ?? lineup.length) * 4 * 3)
    throw Error("Unexpected GLB count: " + files.size);
  renderer.dispose();
  return { results, files: files.size, ages: ages.encode(), mounted: mountedSheet.encode() };
};
