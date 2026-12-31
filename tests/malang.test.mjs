import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { lakeMirror, mirrorCamera, LAKE_Y } from "../src/game/touring/mirror.ts";
import { pavingTile } from "../src/game/touring/malang-ground.ts";
import { parkLetters } from "../src/game/touring/malang-lettering.ts";
import { buildings, market, tiledRoof } from "../src/game/touring/malang-architecture.ts";

test("the shared reflection follows the fountain plane and releases the distant lake", (t) => {
  const group = new T.Group();
  group.position.set(-6680, 370, 2148);
  const surface = new T.Mesh(new T.CircleGeometry(4.02, 64));
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.64;
  group.add(surface);
  const camera = new T.PerspectiveCamera(58, 844 / 390, 0.1, 460);
  const center = surface.getWorldPosition(new T.Vector3());
  const previous = { mesh: lakeMirror.mesh, reach: lakeMirror.reach };
  t.after(() => {
    Object.assign(lakeMirror, previous);
    surface.geometry.dispose();
    surface.material.dispose();
  });
  lakeMirror.mesh = surface;
  lakeMirror.reach = 32;
  camera.position.set(-6677, 372.8, 2157);
  camera.lookAt(center);
  const eye = mirrorCamera(camera);
  assert.ok(eye);
  assert.ok(Math.abs(eye.position.y - (2 * center.y - camera.position.y)) < 1e-6);
  // Reflecting the camera up vector reverses screen X. The projective UV accounts for that.
  for (const dx of [-2, 0, 2]) {
    const point = center.clone().add(new T.Vector3(dx, 0, 1));
    const ndc = point.clone().project(camera);
    const uv = point.applyMatrix4(lakeMirror.matrix.value);
    assert.ok(Math.abs(uv.x - (1 - ndc.x) / 2) < 1e-6);
    assert.ok(Math.abs(uv.y - (ndc.y + 1) / 2) < 1e-6);
  }
  assert.ok(
    center
      .clone()
      .add(new T.Vector3(0, -1, 0))
      .project(eye).z < -1,
  );
  assert.ok(
    center
      .clone()
      .add(new T.Vector3(0, 1, 0))
      .project(eye).z > -1,
  );
  camera.lookAt(-6677, 373, 2167);
  assert.equal(mirrorCamera(camera), undefined);
  camera.position.y = 370;
  camera.lookAt(center);
  assert.equal(mirrorCamera(camera), undefined);
  camera.position.set(-6680, 372, 2181);
  camera.lookAt(center);
  assert.equal(mirrorCamera(camera), undefined);
  group.remove(surface);
  assert.equal(mirrorCamera(camera), undefined);

  new T.Scene().add(surface);
  surface.position.set(-2020, LAKE_Y, 8354);
  lakeMirror.reach = Infinity;
  camera.position.set(-2020, LAKE_Y + 4, 8404);
  camera.lookAt(surface.position);
  assert.ok(Math.abs(mirrorCamera(camera).position.y - (LAKE_Y - 4)) < 1e-6);
});

test("the entrance leaves both the central walk and two lamp posts clear", () => {
  const letters = parkLetters();
  const position = letters.getAttribute("position");
  let left = 0,
    right = 0;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    assert.ok(Math.abs(x) >= 3.1 && Math.abs(x) <= 10.9);
    assert.ok(position.getY(i) >= -0.02 && position.getY(i) <= 1.11);
    if (x < 0) left++;
    else right++;
  }
  assert.ok(left && right);
  letters.dispose();
});

test("paver mortar is lower, rougher and darker than the stone after streaming back in", () => {
  const tile = pavingTile(),
    next = pavingTile();
  const { data, width, height } = tile.image;
  assert.deepEqual(data, next.image.data);
  const mean = (x, channel) => {
    let sum = 0;
    for (let y = 0; y < height; y++) {
      const u = x + (Math.floor(y / 32) % 2) * 32;
      sum += data[(y * width + u) * 4 + channel];
    }
    return sum / height;
  };
  assert.ok(mean(0, 0) < mean(16, 0));
  assert.ok(mean(0, 1) > mean(16, 1));
  assert.ok(mean(0, 2) < mean(16, 2));
  tile.dispose();
  next.dispose();
});

test("the arcades, covered pumps and kedai leave the through road and vendor approach open", () => {
  const { awning, glass, towers } = market();
  const { masonry, columns, hoses, canopy, hose } = buildings();
  const { ridges, geometry, tiles } = tiledRoof();
  for (const batch of [awning, glass, towers, masonry, columns, hoses, canopy, ridges]) {
    for (const {
      p: [x, y, z],
      s: [w, h, d],
    } of batch.items) {
      assert.ok(Math.abs(z - 2180) > d / 2 + 7.4);
      if (y - h / 2 < 372 && Math.abs(x + 6680) < w / 2 + 1)
        assert.ok(z + d / 2 < 2188 || z - d / 2 > 2206);
    }
  }
  geometry.computeBoundingBox();
  assert.ok(geometry.boundingBox.min.y >= 4);
  for (const item of [geometry, tiles, hose]) item.dispose();
});
