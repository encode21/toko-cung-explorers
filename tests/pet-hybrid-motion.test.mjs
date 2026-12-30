import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mock, test } from "node:test";
import { Box3, Group, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  worldPetRig as reference,
  positionRider as referenceSeat,
} from "../src/game/pets/companion.ts";
import { worldPetRig, positionRider } from "../src/game/pets/hybrid.ts";
import { converted } from "../src/game/pets/pet-files.ts";
import { initialPetSeat } from "../src/game/pets/pet-seat.ts";
import { mountType } from "../src/game/pets/ride.ts";
import { catCoats } from "../src/game/pets/catCoats.ts";
import { dogCoats } from "../src/game/pets/dogCoats.ts";

// Replace transport only. The runtime loader must configure the decoder and
// interpret the same scene, drivers, skins and quantized buffers as the game.
mock.method(GLTFLoader.prototype, "loadAsync", async function (url) {
  const bytes = await readFile(new URL("../public" + url, import.meta.url));
  return this.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
});

function samePose(a, b, label) {
  assert.ok(a.position.distanceTo(b.position) < 1e-5, label + " position");
  assert.ok(a.quaternion.angleTo(b.quaternion) < 1e-5, label + " rotation");
  assert.ok(a.scale.distanceTo(b.scale) < 1e-5, label + " scale");
}

// Locate the vertex groups by the original joint labels, even after merging.
// Compare the rendered contact planes, not just the invisible driver pivots.
function paws(rig, distance, kind) {
  const names = ["FrontLeft", "FrontRight", "RearLeft", "RearRight"].map(
    (side) => side + (kind === "pegasus" ? "Hoof" : "Paw"),
  );
  const groups = names.map(() => []);
  const point = new Vector3();
  rig.root.traverseVisible((part) => {
    if (!part.isSkinnedMesh) return;
    const joints = part.skeleton.bones.map((bone) =>
      names.findIndex((name) => bone.name === name || bone.name.startsWith(name + "_")),
    );
    if (!joints.some((i) => i >= 0)) return;
    const { skinIndex, skinWeight } = part.geometry.attributes;
    for (let i = 0; i < skinIndex.count; i++) {
      for (let j = 0; j < 4; j++) {
        const limb = joints[skinIndex.getComponent(i, j)];
        if (limb >= 0 && skinWeight.getComponent(i, j) > 0.5) groups[limb].push([part, i]);
      }
    }
  });
  const box = new Box3();
  return (control, waist) => {
    for (const [index, points] of groups.entries()) {
      const name = names[index];
      assert.ok(points.length, name + " is missing from the rendered skin");
      const referencePaw = control.root.getObjectByName(name);
      samePose(rig.root.getObjectByName(name), referencePaw, name + " joint");
      const floor = box.setFromObject(referencePaw, true).min.y;
      box.makeEmpty();
      for (const [part, i] of points)
        box.expandByPoint(part.getVertexPosition(i, point).applyMatrix4(part.matrixWorld));
      // A planted contact stays within 8 mm, even at the coarsest LOD.
      // An airborne silhouette can move by up to one pixel in a 390px-high
      // landscape view (56 degree vertical field of view).
      const limit = Math.abs(floor) < 0.02 ? 0.008 : distance * 0.0025;
      assert.ok(
        Math.abs(box.min.y - floor) < limit,
        name + " contact " + box.min.y + " vs " + floor,
      );
      if (index === 0 && waist)
        assert.ok(box.containsPoint(waist), "the gripping hand must hold the rider");
    }
  };
}

async function compareMotion(t, kind, stage, mounted, accessory) {
  const actual = worldPetRig(kind, stage, accessory, mounted);
  const control = reference(kind, stage, accessory, mounted);
  t.after(() => {
    actual.dispose();
    control.dispose();
  });
  assert.equal(actual.root.userData.hybrid, true, kind + " must use the GLB renderer");
  const seat = new Group(),
    expectedSeat = new Group(),
    waist = new Vector3();
  const canFly = mounted && mountType(kind) === "air";
  const carry = mounted && kind === "gorila";
  if (mounted) {
    control.animate(0, 0, { speed: 0, sit: 0, roll: 0, happy: Infinity });
    referenceSeat(expectedSeat, control);
    positionRider(seat, actual);
    samePose(seat, expectedSeat, kind + " pre-load rider");
  }
  const dt = 1 / 60;
  let time = 0,
    beatCount = 0;
  // Switch meshes in motion, including the middle of a jump or fast flight.
  const sequence = [
    [3, 0, 5],
    [14, 1.2, 21],
    [40, 3.6, 17],
    [14, 7.4, 19],
    [3, 9, 22],
    [14, 7.4, 17, true],
    [40, 13, 20, true],
    [3, 9, 17, true],
    [14, 4, 16],
    [3, 0, 26],
  ];
  if (!mounted) sequence.push([40, 0, 9, false, 1], [14, 0, 12, false, 0, true]);
  for (const [distance, speed, count, air = false, sit = 0, roll = false] of sequence) {
    const lod = distance === 3 ? 0 : distance === 14 ? 1 : 2;
    let checkPaws;
    for (let frame = 0; frame < count; frame++) {
      const pose = {
        speed,
        distance,
        sit,
        roll: roll ? frame / (count - 1) : 0,
        happy: Infinity,
        heading: 0.4 * Math.sin(time),
        jumping: carry && air,
      };
      const flight = { climb: air ? Math.sin(time) : 0, glide: speed > 10 ? 1 : 0, beat: false };
      const expectedFlight = { ...flight };
      const flying = canFly && air;
      control.animate(time, dt, { ...pose, flight: expectedFlight }, flying);
      actual.animate(time, dt, { ...pose, flight }, flying);
      time += dt;
      if (!frame) await actual.ready;
      const label =
        kind + " stage " + stage + " LOD" + lod + " frame " + frame + " at " + speed + " m/s";
      assert.equal(actual.root.userData.lod, lod, label);
      assert.equal(!!actual.grip, carry, label + " grip availability");
      assert.equal(flight.beat, expectedFlight.beat, label + " downstroke");
      if (flight.beat) beatCount++;
      samePose(actual.root, control.root, label + " root");
      samePose(actual.body, control.body, label + " body");
      if (mounted) {
        positionRider(seat, actual);
        referenceSeat(expectedSeat, control);
        samePose(seat, expectedSeat, label + " rider");
        if (carry) {
          samePose(actual.grip, control.grip, label + " grip");
          waist.set(0, 0.61, 0).applyQuaternion(seat.quaternion).add(seat.position);
          assert.ok(
            actual.grip.getWorldPosition(new Vector3()).distanceTo(waist) < 1e-5,
            label + " waist",
          );
        }
      }
      if (!frame) {
        const skins = actual.root.getObjectsByProperty("isSkinnedMesh", true);
        assert.ok(
          skins.some((mesh) => mesh.visible && mesh.geometry.index?.count > 0),
          label + " active mesh",
        );
        if (kind === "gorila" || kind === "naga_mecha" || kind === "pegasus")
          checkPaws = paws(actual, distance, kind);
      }
      if (checkPaws) {
        actual.root.updateMatrixWorld(true);
        control.root.updateMatrixWorld(true);
        checkPaws(control, carry ? waist : null);
      }
    }
  }
  if (canFly) assert.ok(beatCount > 0, "flapping must still drive flight audio");
}

for (const kind of converted) {
  for (const stage of [0, 1, 2, 3]) {
    test(
      kind + " stage " + stage + " retains follow, chase, rest and trick motion through GLB swaps",
      (t) => compareMotion(t, kind, stage, false, 1 + (stage % 2)),
    );
  }
  if (mountType(kind)) {
    test(kind + " keeps the rider attached through locomotion and repeated GLB swaps", (t) =>
      compareMotion(t, kind, 3, true, 1),
    );
  }
}

test("cold rider presets use the same scales and supports as the six reference mounts", (t) => {
  for (const kind of ["gorila", "naga_merah", "naga_mecha", "pegasus", "feniks", "raptor"]) {
    const control = reference(kind, 3, 1, true);
    t.after(() => control.dispose());
    control.animate(0, 0, { speed: 0, roll: 0, sit: 0, happy: Infinity }, false);
    const initial = new Group(),
      target = new Group();
    positionRider(initial, { root: control.root, ...initialPetSeat(kind, true) });
    referenceSeat(target, control);
    samePose(initial, target, kind + " before controller load");
  }
});

// Mesh simplification reorders vertices. Match each visible GLB sample to
// the original moving part and bind-space point, before any skin deformation.
function swatch({ position, color }, i) {
  const xyz = (j) => Math.round(position.getComponent(i, j) * 131072);
  const rgb = (j) => Math.round(65535 * Math.max(0, Math.min(1, color.getComponent(i, j))));
  return [xyz(0), xyz(1), xyz(2), rgb(0), rgb(1), rgb(2)].join(",");
}

function checkCoat(rig, control, label) {
  const nodes = [],
    drivers = [],
    paint = new Map();
  control.root.traverse((node) => nodes.push(node));
  rig.root.traverse((node) => drivers.push(node));
  let samples = 0;
  rig.root.traverseVisible((part) => {
    if (!part.isSkinnedMesh) return;
    const { skinIndex, _paint, position } = part.geometry.attributes;
    if (!_paint) return;
    // Flexible surfaces carry the GLB colours onto private moving geometry.
    const surface = part.userData.flex ? drivers[part.userData.slot] : part;
    const attributes = { position, color: surface.geometry.attributes.color };
    assert.ok(
      surface.layers.isEnabled(0) && surface.material.vertexColors,
      label + " painted material",
    );
    for (let i = 0; i < _paint.count; i += 7) {
      if (!_paint.getX(i)) continue;
      const id = part.skeleton.bones[skinIndex.getX(i)].userData.driver;
      let expected = paint.get(id);
      if (!expected) {
        const source = nodes[id].geometry.attributes;
        expected = new Set();
        for (let j = 0; j < source.position.count; j++) expected.add(swatch(source, j));
        paint.set(id, expected);
      }
      assert.ok(
        expected.has(swatch(attributes, i)),
        label + " GLB vertex " + i + " on driver " + id,
      );
      samples++;
    }
  });
  assert.ok(samples > 10, label + " must expose actual GLB pigment samples");
}

for (const [kind, coats] of Object.entries({ ...dogCoats, kucing: catCoats })) {
  if (!converted.includes(kind)) continue;
  test(kind + " applies each purchased coat to its own GLB instance", async (t) => {
    t.mock.method(globalThis, "fetch", async (url) => {
      const path = new URL(url, "http://localhost").pathname;
      assert.match(path, /^\/assets\/pets\/[a-z_]+\/coats\/\d+\.bin$/);
      return new Response(await readFile(new URL("../public" + path, import.meta.url)));
    });
    const original = worldPetRig(kind, 3, 1, false, 0);
    const first = reference(kind, 3, 1, false, 0);
    t.after(() => {
      original.dispose();
      first.dispose();
    });
    for (const [lod, distance] of [
      [1, 14],
      [2, 40],
      [0, 3],
    ]) {
      original.animate(0, 0, { distance, speed: 0, sit: 0, roll: 0, happy: Infinity });
      await original.ready;
      assert.equal(original.root.userData.lod, lod, coats[0].name);
      checkCoat(original, first, coats[0].name + " LOD" + lod);
    }
    for (const [index, coat] of coats.entries()) {
      if (!index) continue;
      const active = worldPetRig(kind, 3, 1, false, index);
      const control = reference(kind, 3, 1, false, index);
      try {
        for (const [lod, distance] of [3, 14, 40].entries()) {
          active.animate(0, 0, { distance, speed: 0, sit: 0, roll: 0, happy: Infinity });
          await active.ready;
          assert.equal(active.root.userData.lod, lod, coat.name);
          checkCoat(active, control, coat.name + " LOD" + lod);
        }
      } finally {
        active.dispose();
        control.dispose();
      }
    }
    // Recolouring the last pet must never mutate its neighbour or the cached template.
    checkCoat(original, first, coats[0].name);
  });
}

test("merged Mecha sails retain both outer faces when the wing is mirrored", async (t) => {
  const rig = worldPetRig("naga_mecha", 3, 1, true);
  t.after(() => rig.dispose());
  for (const distance of [2, 14, 32]) {
    rig.animate(1, 1 / 60, { distance, speed: 12, roll: 0, sit: 0, happy: Infinity }, true);
    await rig.ready;
    rig.root.updateMatrixWorld(true);
    const sides = [];
    for (const part of rig.root.getObjectsByProperty("isSkinnedMesh", true)) {
      if (part.userData.slot === undefined) continue;
      const { position, skinIndex, normal } = part.geometry.attributes;
      const faces = part.geometry.index.array;
      for (const [id, bone] of part.skeleton.bones.entries()) {
        if (!bone.name.startsWith("WingHub")) continue;
        let sum = 0;
        const a = new Vector3(),
          b = new Vector3(),
          c = new Vector3(),
          n = new Vector3();
        for (let i = 0; i < faces.length; i += 3) {
          const j = faces[i];
          if (skinIndex.getX(j) !== id && skinIndex.getY(j) !== id) continue;
          a.fromBufferAttribute(position, j);
          b.fromBufferAttribute(position, faces[i + 1]).sub(a);
          c.fromBufferAttribute(position, faces[i + 2]).sub(a);
          sum += b.cross(c).dot(n.fromBufferAttribute(normal, j));
        }
        assert.ok(sum * bone.matrixWorld.determinant() > 0, "winding at " + distance + "m");
        sides.push(Math.sign(sum));
      }
    }
    assert.deepEqual(sides.sort(), [-1, 1]);
  }
});
