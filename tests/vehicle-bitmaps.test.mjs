import test from "node:test";
import assert from "node:assert/strict";
import { ImageBitmapLoader } from "three";
import { vehicleBitmaps } from "../src/game/assets/cars/vehicle-bitmaps.ts";

test("embedded vehicle textures share one bitmap and keep the original loader as fallback", async (t) => {
  const previous = globalThis.createImageBitmap;
  t.after(() => {
    if (previous) globalThis.createImageBitmap = previous;
    else delete globalThis.createImageBitmap;
  });
  const decode = t.mock.fn(async () => ({ width: 2, height: 2 }));
  globalThis.createImageBitmap = decode;
  const loader = new ImageBitmapLoader();
  const original = async () => "fallback";
  const parser = {
    options: { path: "/assets/characters/" },
    json: { images: [{ bufferView: 0, mimeType: "image/png" }, { uri: "external.png" }] },
    getDependency: async () => new ArrayBuffer(4),
    loadImageSource: original,
  };
  vehicleBitmaps(parser).beforeRoot();
  assert.equal(parser.loadImageSource, original);
  parser.options.path = "/assets/vehicles/garage/";
  vehicleBitmaps(parser).beforeRoot();
  const [a, b] = await Promise.all([
    parser.loadImageSource(0, loader),
    parser.loadImageSource(0, loader),
  ]);
  assert.equal(decode.mock.callCount(), 1);
  assert.notEqual(a, b);
  assert.equal(a.image, b.image);
  assert.equal(a.userData.mimeType, "image/png");
  assert.equal(await parser.loadImageSource(1, loader), "fallback");
  decode.mock.mockImplementation(() => Promise.reject(new Error("unsupported bitmap")));
  parser.json.images.push({ bufferView: 1, mimeType: "image/webp" });
  assert.equal(await parser.loadImageSource(2, loader), "fallback");
});
