import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import { Box3, Group, Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, LITE_CAR_ASSETS, makeCar } from "../src/game/assets/cars/car.ts";
import { makeCalipers, makeRims, tunedWheelParts } from "../src/game/assets/cars/rims.ts";
import { vehicleParts } from "../src/game/assets/vehicles.ts";
import {
  RIMS,
  rimPath,
  brakePath,
  sameTuning,
  STOCK_TUNING,
  supportsTuning,
} from "../src/game/vehicles/tuning.ts";

const gold = "#efbd58";
const lime = "#a6df29";
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// No browser image decoder in Node. Stub both embedded WebP and core textures.
loader.register(() => ({ name: "EXT_texture_webp", loadTexture: async () => new Texture() }));
async function load(path) {
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  return scene;
}

function finish(group, name) {
  let result;
  group.traverse((node) => {
    const m = node.material;
    if (m && (name === "paint" ? (m.userData.workshopPaint ?? m.name === name) : m.name === name))
      result = m;
  });
  return result;
}

// Casting only: stuck-on badges stand a few millimetres proud of it.
const bounds = (node) => {
  node.updateWorldMatrix(true, true);
  const box = new Box3();
  node.traverse((part) => {
    if (part.isMesh && !part.name.endsWith("emblem"))
      box.union(
        new Box3()
          .setFromBufferAttribute(part.geometry.attributes.position)
          .applyMatrix4(part.matrixWorld),
      );
  });
  return box;
};
const options = RIMS.filter(({ id }) => id !== "stock");
test("every catalog rim is centered, fits the shared axle and can be repainted", async () => {
  assert.equal(new Set(RIMS.map(({ id }) => id)).size, RIMS.length);
  for (const { id } of options) {
    const source = await load(rimPath(id));
    const image = await readFile(new URL("../public" + rimPath(id, "webp"), import.meta.url));
    assert.equal(image.toString("ascii", 8, 12), "WEBP", id);
    const box = bounds(source);
    assert(box.getCenter(new Vector3()).length() < 0.0001, id);
    assert(box.getSize(new Vector3()).distanceTo(new Vector3(0.34, 1, 1)) < 0.0001, id);
    assert(finish(source, "paint"), id);
  }
});

test("Love has five open heart spokes and keeps its machined faces when painted", async () => {
  const source = await load(rimPath("love"));
  const rims = makeRims(source, gold, new Texture());
  const wheel = rims.mount(new Group(), 1, 0.34, false);
  wheel.updateMatrixWorld(true);
  const face = (angle, radius) => {
    const origin = new Vector3(1, radius * Math.cos(angle), radius * Math.sin(angle));
    return new Raycaster(origin, new Vector3(-1, 0, 0)).intersectObject(wheel)[0]?.object.material;
  };
  for (let i = 0; i < 5; i++) {
    const angle = (i * 2 * Math.PI) / 5;
    assert.equal(face(angle, 0.148)?.name, "chrome");
    assert.equal(face(angle, 0.29), undefined, "opening inside the heart");
    assert.equal(face(angle + Math.PI / 5, 0.29), undefined, "gap between hearts");
  }
  assert.equal(finish(wheel, "paint").color.getHexString(), gold.slice(1));
  for (const name of ["chrome", "cap", "titanium"])
    assert(finish(wheel, name).color.equals(finish(source, name).color));
  rims.dispose();
});

test("original rim finishes survive paint, reset and reuse on a second car", async () => {
  const maps = {
    "work-vs-xx": ["map", "normalMap", "metalnessMap", "roughnessMap"],
    "e30-m5": ["map", "normalMap", "metalnessMap", "roughnessMap", "aoMap"],
    "mst-fission-718": ["map"],
    "mst-faster-gt-715": ["map"],
    "mst-demon-716": ["map"],
    "n40-ck11": ["normalMap"],
    "bbs-rims": ["map", "normalMap", "metalnessMap", "roughnessMap"],
    "advan-gt": ["map", "normalMap", "metalnessMap", "roughnessMap"],
    "advan-oni-2": ["map"],
    "enkei-rs05rr": ["map"],
    "enkei-rpf1": ["map"],
    "hrs-original": ["map"],
    "melber-kreuzspeiche": ["map"],
    "volk-ce28": ["map"],
    "rays-57cr": [],
    "spoon-sw388": ["map", "metalnessMap", "roughnessMap"],
    "veilside-andrew": ["map", "normalMap"],
    "work-meister-l1": ["map"],
    "hsr-rfg-arb": ["normalMap"],
    "work-crag-s1j": ["map", "metalnessMap", "roughnessMap"],
  };
  const finishes = (group) => {
    const list = [];
    group.traverse(({ material }) => {
      if (material?.userData.workshopPaint !== undefined) list.push(material);
    });
    return list;
  };
  for (const [id, slots] of Object.entries(maps)) {
    assert(
      options.some((rim) => rim.id === id),
      id,
    );
    const source = await load(rimPath(id));
    const original = finishes(source);
    const colors = original.map((m) => m.color.clone());
    assert(
      original.some((m) => m.userData.workshopPaint),
      id,
    );
    assert(
      original.some((m) => !m.userData.workshopPaint),
      id,
    );
    for (const slot of slots)
      assert(
        original.some((m) => m[slot]),
        id + " " + slot,
      );
    if (id === "mst-fission-718") assert(original.some((m) => m.clearcoat === 1));
    const tinted = makeRims(source, gold, new Texture());
    const restored = makeRims(source, undefined, new Texture());
    const custom = finishes(tinted.mount(new Group(), 0.6, 0.3));
    const stock = finishes(restored.mount(new Group(), 0.6, 0.3));
    for (const [i, m] of original.entries()) {
      const paint = m.userData.workshopPaint;
      assert.equal(stock[i].vertexColors, m.vertexColors, id);
      if (paint) assert.equal(custom[i].vertexColors, false, id);
      assert(m.color.equals(colors[i]) && stock[i].color.equals(colors[i]), id);
      assert.equal(
        custom[i].color.getHexString(),
        paint ? gold.slice(1) : colors[i].getHexString(),
      );
      for (const key of [...slots, "roughness", "metalness", "emissiveIntensity", "clearcoat"]) {
        assert.equal(stock[i][key], m[key], id + " stock " + key);
        assert.equal(custom[i][key], paint && key === "map" ? null : m[key], id + " tinted " + key);
      }
    }
    tinted.dispose();
    restored.dispose();
  }
});

test("the Enkei RPF1 black center cap stays exposed with original and custom paint", async () => {
  const source = await load(rimPath("enkei-rpf1"));
  for (const color of [undefined, gold]) {
    const rims = makeRims(source, color, new Texture());
    const rim = rims.mount(new Group(), 1, 0.34, false);
    rim.updateMatrixWorld(true);
    // Hit the visible face, so adding a decal on top of the black cap also fails.
    for (const y of [-0.018, 0, 0.018]) {
      for (const z of [-0.03, 0, 0.03]) {
        const ray = new Raycaster(new Vector3(1, y, z), new Vector3(-1, 0, 0));
        const [hit] = ray.intersectObject(rim);
        assert(hit, "center cap covers the hub");
        const { material } = hit.object;
        assert.equal(material.userData.workshopPaint, false);
        assert.equal(material.color.getHex(), 0);
        assert.equal(material.emissive.getHex(), 0);
      }
    }
    rims.dispose();
  }
});

const cars = Object.entries(CAR_ASSETS).filter(([model]) => supportsTuning(model));
cars.push(...Object.entries(LITE_CAR_ASSETS));
for (const [index, [model, path]] of cars.entries()) {
  test(path + " fits rims without moving tyres or contaminating cached models", async () => {
    const scene = await load(path);
    const source = await load(rimPath(options[index % options.length].id));
    const setup = { model, color: gold, caliper: lime, lift: 0.08, source };
    const custom = makeCar(scene, model, "#551115", undefined, undefined, setup);
    const stock = makeCar(scene, model, "#551115");
    const tinted = makeCar(scene, model, "#551115", undefined, undefined, {
      ...setup,
      source: undefined,
      lift: -0.01,
    });
    // Both the garage and the driving renderer translate the chassis by lift.
    custom.root.position.y += setup.lift;
    custom.root.updateMatrixWorld(true);
    stock.root.updateMatrixWorld(true);
    assert.equal(custom.wheels.length, 4);
    for (const [i, wheel] of custom.wheels.entries()) {
      const original = stock.wheels[i];
      const name = wheel.name + "-rim";
      assert(!wheel.getObjectByName(name));
      assert(scene.getObjectByName(name));
      assert(!original.getObjectByName("workshop-rim"));
      const kit = wheel.getObjectByName("workshop-rim");
      const factory = original.getObjectByName(name);
      assert.equal(Math.cos(kit.rotation.y), Math.sign(wheel.position.x));
      assert.equal(custom.calipers[i].position.y, wheel.position.y);
      for (const car of [custom, tinted]) {
        const brake = finish(car.calipers[i], "caliper");
        assert.equal("#" + brake.color.getHexString(), lime);
        assert.equal(brake.map, finish(stock.calipers[i], "caliper").map);
        assert.equal(brake.vertexColors, false);
        assert.notEqual(brake, finish(stock.calipers[i], "caliper"));
      }
      assert.notEqual("#" + finish(stock.calipers[i], "caliper").color.getHexString(), lime);
      const before = bounds(factory),
        after = bounds(kit);
      for (const corner of ["min", "max"]) {
        assert(before[corner].distanceTo(after[corner]) < 0.005);
      }
      const tyre = wheel.name + "-rubber";
      assert(
        Math.abs(
          bounds(wheel.getObjectByName(tyre)).min.y - bounds(original.getObjectByName(tyre)).min.y,
        ) < 1e-6,
      );
      const paint = finish(kit, "paint");
      assert.equal("#" + paint.color.getHexString(), gold);
      assert.equal(paint.side, finish(source, "paint").side);
      assert.notEqual(paint, finish(source, "paint"));
      const chrome = finish(source, "chrome");
      if (chrome) assert(finish(kit, "chrome").color.equals(chrome.color));
      const recolored = tinted.wheels[i].getObjectByName(name).material;
      assert.equal("#" + recolored.color.getHexString(), gold);
      assert.equal(recolored.map, null);
      assert.equal(recolored.vertexColors, false);
      assert(!factory.material.color.equals(recolored.color));
    }
    custom.dispose();
    stock.dispose();
    tinted.dispose();
  });
}

test("recessed rims move both brake parts inboard without changing the tyre or steering pivot", async () => {
  const model = "sport";
  const scene = await load(CAR_ASSETS[model]);
  const brakes = await load(brakePath("brembo"));
  const setup = { model, brakes, lift: 0 };
  const base = makeCar(scene, model, gold, undefined, undefined, setup);
  for (const id of ["advan-oni-2", "veilside-andrew", "work-meister-l1", "work-crag-s1j"]) {
    const source = await load(rimPath(id));
    const car = makeCar(scene, model, gold, undefined, undefined, { ...setup, source });
    for (const [i, wheel] of car.wheels.entries()) {
      const side = Math.sign(wheel.position.x);
      const rotor = wheel.getObjectByName("rotor");
      const housing = car.calipers[i].getObjectByName("caliper");
      const shift = side * (base.wheels[i].getObjectByName("rotor").position.x - rotor.position.x);
      assert(shift > 0, id);
      const width = wheel.getObjectByName("workshop-rim").scale.x * 0.34;
      assert(Math.abs(shift - width * source.userData.brakeInset) < 1e-6, id);
      const delta = base.calipers[i].getObjectByName("caliper").position.x - housing.position.x;
      assert(Math.abs(side * delta - shift) < 1e-6, id);
      assert(car.calipers[i].position.equals(base.calipers[i].position), id);
      const tyre = wheel.name + "-rubber";
      assert(
        bounds(wheel.getObjectByName(tyre)).equals(bounds(base.wheels[i].getObjectByName(tyre))),
        id,
      );
    }
    car.dispose();
  }
  base.dispose();
});

test("stock brakes match legacy saves while an aftermarket kit changes the tuning", () => {
  assert(sameTuning(STOCK_TUNING, { ...STOCK_TUNING, brakeKit: "stock" }));
  assert(!sameTuning(STOCK_TUNING, { ...STOCK_TUNING, brakeKit: "sport" }));
});

for (const id of ["sport", "brembo"]) {
  test(
    id + " installs one moving rotor and a separately painted caliper on each axle",
    async () => {
      const brakes = await load(brakePath(id));
      const source = await load(rimPath(id === "sport" ? "bbs-rims" : "advan-gt"));
      const factoryColor = finish(brakes, "paint").color.clone();
      for (const [model, path] of cars) {
        const car = await load(path);
        for (const rim of [undefined, source]) {
          const setup = { model, brakes, source: rim, caliper: lime, lift: 0.04 };
          const tuned = makeCar(car, model, "#234569", undefined, undefined, setup);
          for (const [i, wheel] of tuned.wheels.entries()) {
            const pivot = tuned.calipers[i];
            const disc = wheel.getObjectByName("rotor");
            const housing = pivot.getObjectByName("caliper");
            assert.equal(disc.parent, wheel);
            assert.equal(housing.parent, pivot);
            assert(!wheel.getObjectByName(wheel.name + "-chrome"));
            assert(!wheel.getObjectByName(wheel.name + "-disc"));
            assert.equal(finish(housing, "paint").color.getHexString(), lime.slice(1));
            assert.equal(finish(housing, "paint").map, finish(brakes, "paint").map);
            if (id === "brembo")
              assert(
                finish(housing, "BremboLogo").color.equals(finish(brakes, "BremboLogo").color),
              );
            assert.equal(pivot.position.y, wheel.position.y);
            const before = housing.getWorldPosition(new Vector3());
            wheel.rotation.x = Math.PI / 2;
            assert(before.equals(housing.getWorldPosition(new Vector3())));
            if (!rim && ["city-car", "sport", "sedan"].includes(model)) {
              const name = wheel.name + "-rim";
              assert(
                wheel.getObjectByName(name).geometry.index.count <
                  car.getObjectByName(name).geometry.index.count,
              );
            }
          }
          tuned.dispose();
        }
      }
      assert(finish(brakes, "paint").color.equals(factoryColor));
    },
  );
}

test("the workshop tints a rim loaded by a separate copy of THREE", () => {
  const other = createRequire(import.meta.url)("three");
  const source = new other.Group();
  const material = new other.MeshStandardMaterial({ name: "paint" });
  source.add(new other.Mesh(new other.BoxGeometry(), material));
  const rims = makeRims(source, "#bc8749", new Texture());
  const wheel = rims.mount(new Group(), 0.6, 0.3);
  assert.equal(finish(wheel, "paint").color.getHexString(), "bc8749");
  assert.equal(material.color.getHexString(), "ffffff");
  rims.dispose();
});

test("generated calipers stay on the axle and behind the spokes when tyres spin", () => {
  const brakes = makeCalipers(lime, new Texture());
  for (const x of [-1, 1]) {
    const pivot = new Group();
    pivot.position.set(x, 0.4, 1.2);
    const caliper = brakes.mount(pivot, 0.55);
    assert.equal("#" + finish(caliper, "caliper").color.getHexString(), lime);
    assert(caliper.position.equals(pivot.position));
    const box = bounds(caliper);
    assert((x < 0 ? -box.min.x : box.max.x) < 1.04);
    pivot.rotation.x = Math.PI;
    assert.equal(caliper.rotation.x, 0);
  }
  brakes.dispose();
});

test("generated vehicles retain their tyre and tread parts with either finish", () => {
  for (const model of ["family-mpv", "luxury-van", "baja-ev", "cung-imperial", "pickup"]) {
    const items = vehicleParts(model, "#575f69", false, true);
    const rubber = items.filter((part) => part.wheel !== undefined && part.finish === "rubber");
    assert.equal(new Set(rubber.map((part) => part.wheel)).size, 4);
    const tinted = tunedWheelParts(items, { model, color: gold, lift: 0 });
    const shape = model === "cung-imperial" ? "ring" : "rim";
    assert.equal(tinted.filter((part) => part.shape === shape && part.color === gold).length, 4);
    assert(rubber.every((part) => tinted.includes(part)));
    const bbk = tunedWheelParts(items, { model, caliper: lime });
    assert.equal(
      bbk.filter((p) => p.shape === "cylinder" && p.s[1] === 0.015 && p.s[0] > 0.3).length,
      4,
    );
    assert.deepEqual(
      tunedWheelParts(items, { model, source: {}, color: gold, lift: 0.08 }),
      rubber,
    );
    assert(!items.some((part) => part.color === gold));
  }
});
