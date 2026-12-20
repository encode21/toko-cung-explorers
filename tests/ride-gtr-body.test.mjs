import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Group, Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { r34Gauges } from "../src/game/assets/cars/r34-gauges.ts";
import { COLUMNS, attachSteeringWheel } from "../src/game/assets/cars/steering-wheel.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { R34_PARTS, sameTuning, STOCK_TUNING } from "../src/game/vehicles/tuning.ts";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const name of ["textureSlots", "EXT_texture_webp"]) {
  loader.register(() => ({ name, loadTexture: async () => new Texture() }));
}

function checkBumperFit(root) {
  // The ridge below SKYLINE only tapers by a few millimetres in the donor.
  // Raising the entire outer panel to meet the lights used to add a 21 mm step.
  const panel = root.getObjectByName("r34-kit-bumper-panel");
  const { position, normal } = panel.geometry.attributes;
  const points = [];
  const p = new Vector3();
  for (let i = 0; i < position.count; i++) {
    if (normal.getY(i) < 0.7) continue;
    p.fromBufferAttribute(position, i).applyMatrix4(panel.matrixWorld);
    if (p.z < -2.35 && p.y > 0.765 && p.y < 0.855) points.push(p.clone());
  }
  const ridge = [-0.71, -0.42, 0, 0.42, 0.71].map((x) =>
    Math.max(...points.filter((p) => Math.abs(p.x - x) < 0.046).map((p) => p.y)),
  );
  assert(Math.max(...ridge) - Math.min(...ridge) < 0.005, "warped V-Spec ridge: " + ridge);

  // Sample the sloping joint on both rear quarters from outside the car.
  for (const side of [-1, 1]) {
    const ray = new Raycaster(new Vector3(), new Vector3(-side, 0, 0), 0, 0.31);
    for (const z of [-2.25, -2.21, -2.15, -2.08, -1.99, -1.93]) {
      ray.ray.origin.set(1.2 * side, 0.822 - 0.132 * (z + 2.31), z);
      assert(
        ray.intersectObjects([panel, root.getObjectByName("gt-body-paint")]).length,
        "open quarter seam at " + side + ", " + z,
      );
    }
  }
}

test("the GT-R workshop preserves the legacy stock state and five independent flags", () => {
  assert(sameTuning(STOCK_TUNING, { ...STOCK_TUNING, bodyKit: 0 }));
  assert.deepEqual(Object.fromEntries(R34_PARTS.map((p) => [p.id, p.bit])), {
    hood: 1,
    spoiler: 2,
    skirts: 4,
    lip: 8,
    bumper: 16,
  });
  for (const { bit } of R34_PARTS) {
    assert(!sameTuning(STOCK_TUNING, { ...STOCK_TUNING, bodyKit: bit }));
  }
});

for (const lite of [false, true]) {
  const path = carPath("sport", lite);
  test(
    path + " fits the right-hand cabin and keeps badges, instruments and kits on the correct clone",
    async () => {
      const bytes = await readFile(new URL("../public" + path, import.meta.url));
      const { scene } = await loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        "",
      );
      const build = (bodyKit, color = "#1847b8") =>
        makeCar(scene, "sport", color, undefined, "#1847b8", { bodyKit });
      const stock = build(0);
      const { root, doors } = stock;
      root.updateMatrixWorld(true);
      for (const name of ["gt-body-glass", "gt-door-0-glass", "gt-door-1-glass"]) {
        const pane = root.getObjectByName(name).material;
        const source = scene.getObjectByName(name).material;
        assert(pane.transparent && !pane.depthWrite);
        assert(pane.opacity > 0.2 && pane.opacity <= 0.35 && pane.opacity < source.opacity);
        assert(pane.color.equals(source.color));
      }
      const cover = "gt-body-cover";
      assert.equal(
        root.getObjectByName(cover).material.opacity,
        scene.getObjectByName(cover).material.opacity,
      );
      const [driver, passenger] = VEHICLE_DEFINITIONS.sport.seats;
      assert.equal(driver.door[0], -1.72);
      assert(driver.cushion[0] < 0 && passenger.cushion[0] > 0);
      assert(Math.abs(driver.cushion[0] - COLUMNS.sport.hub[0]) < 0.002);
      for (const [i, seat] of [driver, passenger].entries()) {
        assert(doors[i].position.distanceTo(new Vector3(...seat.hinge)) < 0.005);
        assert(doors[i].children.some((part) => part.name.includes("r34-")));
      }
      for (const name of [
        "r34-cabin",
        "r34-steering",
        "r34-seats",
        "r34-instruments",
        "r34-skyline",
      ]) {
        assert(root.getObjectByName(name)?.children.length, name);
      }
      const centre = (name) =>
        new Box3().setFromObject(root.getObjectByName(name)).getCenter(new Vector3());
      const nissan = centre("gt-body-nissan");
      assert(Math.abs(nissan.x) < 0.002 && nissan.z < -2.47);
      assert(centre("gt-body-gtr").x < -0.25);
      assert(centre("r34-skyline").y < nissan.y);

      // Probe the visible surface so a second shell baked into the shared
      // body cannot hide behind a correctly named kit group.
      const surface = (car, x, y, z) =>
        new Raycaster(
          new Vector3(x, y, z),
          new Vector3(0, 0, -Math.sign(z)),
          0,
          0.95,
        ).intersectObject(car)[0]?.object.name;
      assert.equal(surface(root, 0.63, 0.249, 3), "r34-stock-lip-carbon");
      assert.equal(surface(root, 0.53, 0.76, -3), "r34-stock-bumper-paint");
      const factoryPaint = root.getObjectByName("gt-body-paint").material;
      assert(root.getObjectByName("r34-stock-hood-paint").material === factoryPaint);
      const custom = build(8 | 16, "#b61010");
      custom.root.updateMatrixWorld(true);
      const paint = custom.root.getObjectByName("gt-body-paint").material;
      assert.equal(paint.color.getHexString(), "b61010");
      assert.equal(factoryPaint.color.getHexString(), "1847b8");
      assert(custom.root.getObjectByName("r34-stock-hood-paint").material === paint);
      assert(custom.root.getObjectByName("r34-kit-bumper-panel").material === paint);
      checkBumperFit(custom.root);
      assert.deepEqual(
        custom.root.getObjectByName("r34-kit-lip").children.map((mesh) => mesh.name),
        ["r34-kit-lip-carbon"],
      );
      assert.equal(surface(custom.root, 0.63, 0.249, 3), "r34-kit-lip-carbon");
      for (const x of [-0.76, -0.53, 0, 0.53, 0.76]) {
        assert.equal(surface(custom.root, x, 0.76, -3), "r34-kit-bumper-panel");
      }
      for (const part of ["reverse", "fog", "vspec", "diffuser", "tow"]) {
        assert(custom.root.getObjectByName("r34-kit-bumper-" + part), part);
      }
      custom.dispose();

      // The donor roof texture originally had zero alpha. The lining must
      // stay between the two seats and the painted exterior in both LODs.
      for (const { cushion } of [driver, passenger]) {
        const ray = new Raycaster(new Vector3(cushion[0], 1.35, -0.1), new Vector3(0, 1, 0));
        const hits = ray.intersectObject(root);
        const lining = hits.find((h) => h.object.material.name === "r34-Headliner");
        const shell = hits.find((h) => h.object.material.name === "paint");
        assert(lining && shell && lining.distance < shell.distance);
        assert.equal(lining.object.material.alphaTest, 0);
        assert(!lining.object.material.transparent);
      }

      const wheel = new Group();
      const detach = attachSteeringWheel(root, wheel, COLUMNS.sport);
      assert.equal(wheel.children.length, root.getObjectByName("r34-steering").children.length);
      const gauges = r34Gauges(root);
      const tach = root.getObjectByName("r34-tach-pivot");
      const digits = root.getObjectByName("r34-kmh");
      assert.equal(digits.count, 6); // 0
      gauges.update(120 / 3.6, 0.5);
      assert.equal(digits.count, 2 + 5 + 6); // 120
      assert(tach.rotation.z > 1 && tach.rotation.z < 1.6);
      gauges.update(-10, 1);
      assert.equal(digits.count, 5 + 6); // 36 in reverse
      assert(tach.rotation.z > Math.PI);
      gauges.dispose();
      detach();
      assert.equal(tach.rotation.z, 0);
      assert(!root.getObjectByName("r34-kmh"));
      assert(!scene.getObjectByName("r34-kmh"));
      for (let mask = 0; mask < 32; mask++) {
        const edited = build(mask);
        for (const { id, bit } of R34_PARTS) {
          const enabled = Boolean(mask & bit);
          assert.equal(!!edited.root.getObjectByName("r34-kit-" + id), enabled, id);
          if (id !== "skirts")
            assert.equal(!!edited.root.getObjectByName("r34-stock-" + id), !enabled, id);
          assert(!root.getObjectByName("r34-kit-" + id));
          assert(scene.getObjectByName("r34-kit-" + id));
        }
        assert.equal(edited.wheels.length, 4);
        assert(edited.root.getObjectByName("gt-body-gtr"));
        assert(edited.root.getObjectByName("gt-body-nissan"));
        assert.equal(!!edited.root.getObjectByName("r34-skyline"), !(mask & 16));
        assert.equal(!!edited.root.getObjectByName("r34-stock-bumper-signal"), !(mask & 16));
        assert.equal(!!edited.root.getObjectByName("r34-stock-bumper-alloy"), !(mask & 16));
        assert.equal(!!edited.root.getObjectByName("r34-kit-bumper-exhaust"), !!(mask & 16));
        assert.equal(!!edited.root.getObjectByName("r34-stock-lip-carbon"), !(mask & 8));
        assert.equal(!!edited.root.getObjectByName("r34-stock-hood-paint"), !(mask & 1));
        edited.dispose();
      }
      stock.dispose();
    },
  );
}
