import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { act, createRoot, extend } from "@react-three/fiber";
import { Mesh } from "three";
import { setHeightData, terrain } from "../src/game/bromo/model.ts";
import { updateSceneLighting } from "../src/game/time/lighting.ts";
import { SkyEnvironment } from "../src/game/world/SkyEnvironment.tsx";

test("the Bromo sunrise shares the opaque sky pass behind the Batok ridge", async () => {
  setHeightData(
    (await readFile(new URL("../public/assets/bromo/height.bin", import.meta.url))).buffer,
  );
  const x = -7300,
    z = -6500,
    y = terrain(x, z) + 3;
  extend({ Mesh });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const root = createRoot({ width: 800, height: 600 });
  try {
    // Exercise the real scene and uniforms without a browser or WebGL context.
    await root.configure({
      frameloop: "never",
      gl: { render() {}, setSize() {}, setPixelRatio() {} },
      camera: { far: 28500, position: [x, y, z] },
    });
    let state;
    await act(async () => {
      state = root.render(createElement(SkyEnvironment)).getState();
    });
    const sky = state.scene.getObjectByName("TimeOfDaySky");
    assert.ok(sky.isMesh && !sky.frustumCulled);
    assert.equal(sky.children.length, 0, "no foreground sprites or transparent spheres");
    assert.ok(sky.renderOrder < 0 && !sky.material.transparent && !sky.material.depthWrite);
    assert.match(sky.material.vertexShader, /gl_Position\s*=\s*clip\.xyww/, "far depth");
    const { sunDirection, visibility, discCos } = sky.material.uniforms;
    const radius = Math.acos(discCos.value.x);
    function clearance(minutes) {
      updateSceneLighting(minutes);
      state.advance(minutes);
      assert.equal(visibility.value.x, 1);
      const dir = sunDirection.value;
      let ridge = -Infinity;
      for (let d = 5; d <= 2000; d += 5) {
        const h = terrain(x + d * dir.x, z + d * dir.z);
        ridge = Math.max(ridge, Math.atan2(h - y, d * Math.hypot(dir.x, dir.z)));
      }
      return Math.asin(dir.y) - ridge;
    }
    assert.ok(clearance(390) < -radius, "06:30 behind the mountain");
    assert.ok(Math.abs(clearance(407)) < radius, "06:47 crossing the ridge");
    assert.ok(clearance(420) > radius, "07:00 above the ridge");
    updateSceneLighting(1380);
    state.advance(1380);
    assert.deepEqual(visibility.value.toArray(), [0, 0.75], "only the moon at night");
  } finally {
    await act(async () => root.unmount());
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});
