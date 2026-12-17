import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ShaderLib, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  COMPANION_URL,
  createCompanionRig,
  GUEST_HIP_Y,
  GUEST_SCALE_Y,
} from "../src/game/club/companion-rig.ts";
import { MIKA_FOOTWEAR } from "../src/game/club/companion-appearance.ts";
import { companionPose, PERFORMERS } from "../src/game/club/performers.ts";
import { canDrink, LOUNGE_SEATS, VENUE_FLOOR } from "../src/game/club/venue-layout.ts";
import { EXPLORER_BUILDS } from "../src/identity/explorer.ts";

const bytes = await readFile(new URL(`../public${COMPANION_URL}`, import.meta.url));
// Decode the real geometry in Node without needing a DOM image decoder.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => ({
  name: "GeometryOnly",
  loadTexture: async () => new Texture(),
}));
const { scene } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
const guest = scene.getObjectByName("Guest");
const original = guest.geometry.getAttribute("position");
const style = PERFORMERS.find((p) => p.id === "mika");
const colors = { hair: "#593412", skin: "#e4b99e", top: "#184da5" };

test("every build keeps both feet clear of the floor during a toast without shortening dangling legs", () => {
  const source = original.array.slice();
  const heights = new Set();
  for (const seat of LOUNGE_SEATS) {
    const { y, seatHeight } = companionPose(seat);
    const floor = seat.position[1] - VENUE_FLOOR;
    assert.ok(Math.abs(y - floor - seatHeight) < 1e-6, seat.id);
    assert.ok(canDrink({ sitting: true, sittingBenchId: seat.id, playerPos: seat.position }));
    if (heights.has(seatHeight)) continue;
    heights.add(seatHeight);
    const rig = createCompanionRig(scene, style, seatHeight);
    const { mesh } = rig;
    try {
      if (seat.style === "stool")
        assert.deepEqual(mesh.geometry.getAttribute("position").array, source, seat.id);
      mesh.position.y = y - GUEST_HIP_Y * GUEST_SCALE_Y;
      mesh.scale.y = GUEST_SCALE_Y;
      const point = new Vector3();
      for (const { id: build } of EXPLORER_BUILDS) {
        rig.applyAppearance({ build, ...colors });
        for (const toast of [0, 1]) {
          rig.animate(1, toast);
          mesh.updateMatrixWorld(true);
          const soles = [Infinity, Infinity];
          for (let i = 0; i < original.count; i++) {
            if (original.getY(i) >= 0.18) continue;
            mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
            const side = original.getX(i) < 0 ? 0 : 1;
            soles[side] = Math.min(soles[side], point.y - floor);
          }
          for (const gap of soles) {
            const pose = `${seat.id} ${build} toast=${toast}`;
            assert.ok(Number.isFinite(gap) && gap >= 0, pose + " foot clips the floor");
            if (seat.style !== "stool") assert.ok(gap < 0.01, pose + " foot floats");
          }
        }
      }
    } finally {
      rig.dispose();
    }
  }
  assert.deepEqual(original.array, source, "fitting must preserve the cached model");
});

function palette(rig) {
  const shader = { ...ShaderLib.basic, uniforms: {} };
  rig.mesh.material.onBeforeCompile(shader);
  return () =>
    ["guestHair", "guestSkin", "guestTop"].map((key) => shader.uniforms[key].value.toArray());
}

test("companion shape keys and dye are independent per instance and reset to the original look", () => {
  const actor = createCompanionRig(scene, style, 0.39);
  const other = createCompanionRig(scene, style, 0.39);
  const { mesh } = actor;
  try {
    const actorColors = palette(actor);
    const otherColors = palette(other);
    const defaults = otherColors();
    const untouched = guest.morphTargetInfluences.slice();
    const keys = mesh.morphTargetDictionary;
    const widths = new Set();
    const p = new Vector3();
    actor.animate(1, 0);
    mesh.updateMatrixWorld(true);
    for (const { id: build } of EXPLORER_BUILDS) {
      actor.applyAppearance({ build, ...colors });
      if (build !== "regular") assert.ok(Object.hasOwn(keys, build), build);
      for (const [key, index] of Object.entries(keys))
        assert.equal(mesh.morphTargetInfluences[index], Number(key === build), key);
      assert.deepEqual(other.mesh.morphTargetInfluences, untouched);
      assert.deepEqual(guest.morphTargetInfluences, untouched);
      assert.deepEqual(otherColors(), defaults);
      actorColors().forEach((color, i) => assert.notDeepEqual(color, defaults[i]));
      let width = 0;
      for (let i = 0; i < original.count; i++) {
        if (original.getY(i) <= 0.48 || original.getY(i) >= 0.87) continue;
        mesh.getVertexPosition(i, p);
        width = Math.max(width, Math.abs(p.x));
      }
      assert.ok(Number.isFinite(width) && width > 0);
      widths.add(Math.round(width * 1000));
    }
    assert.equal(widths.size, EXPLORER_BUILDS.length, "each shape changes the posed torso");
    actor.applyAppearance();
    assert.deepEqual(mesh.morphTargetInfluences, untouched);
    assert.deepEqual(actorColors(), defaults);
  } finally {
    actor.dispose();
    other.dispose();
  }
});

test("Mika's shoes, sandals and heels stay paired and grounded through seat and build changes", () => {
  const heights = new Set(LOUNGE_SEATS.map((seat) => companionPose(seat).seatHeight));
  const source = original.array.slice();
  const point = new Vector3();
  for (const height of heights) {
    for (const { value } of MIKA_FOOTWEAR) {
      const rig = createCompanionRig(scene, style, height, value);
      const { mesh } = rig;
      const pair = mesh.getObjectByName("MikaFootwear");
      let released = 0;
      try {
        if (value === "none") {
          assert.equal(pair, undefined);
          continue;
        }
        assert.ok(pair?.isMesh, value);
        pair.geometry.addEventListener("dispose", () => released++);
        pair.material.addEventListener("dispose", () => released++);
        mesh.position.y = height - GUEST_HIP_Y * GUEST_SCALE_Y;
        mesh.scale.set(1.38, GUEST_SCALE_Y, 1.18);
        const positions = pair.geometry.getAttribute("position");
        assert.ok(pair.geometry.index.count / 3 < 2500, "single lightweight pair");
        let rest;
        for (const { id: build } of EXPLORER_BUILDS) {
          rig.applyAppearance({ build, ...colors });
          for (const toast of [0, 1]) {
            rig.animate(1, toast);
            mesh.updateMatrixWorld(true);
            const label = [value, height, build, toast].join(" ");
            rest ??= pair.matrixWorld.clone();
            assert.ok(rest.equals(pair.matrixWorld), label);
            const soles = [Infinity, Infinity],
              toes = [-Infinity, -Infinity];
            for (let i = 0; i < positions.count; i++) {
              point.fromBufferAttribute(positions, i).applyMatrix4(pair.matrixWorld);
              assert.ok(Number.isFinite(point.lengthSq()) && Math.abs(point.x) > 0.1, label);
              const side = point.x < 0 ? 0 : 1;
              soles[side] = Math.min(soles[side], point.y);
              toes[side] = Math.max(toes[side], point.z);
            }
            for (let i = 0; i < original.count; i++) {
              if (original.getY(i) >= 0.17) continue;
              mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
              const side = point.x < 0 ? 0 : 1;
              assert.ok(point.y >= soles[side] && point.z < toes[side], label + " exposed foot");
            }
            for (const y of soles) {
              if (height > 0.5) assert.ok(y > 0.2 && y < height - 0.4, label + " dangling sole");
              else assert.ok(Math.abs(y - 0.005) < 1e-5, label + " sole contact");
            }
          }
        }
      } finally {
        rig.dispose();
        if (pair) assert.equal(released, 2);
      }
    }
  }
  assert.deepEqual(original.array, source);
});

test("Mika's choice leaves the shared player and other companions alone", () => {
  for (const other of PERFORMERS.filter((p) => p.service === "cheers" && p.id !== "mika")) {
    const rig = createCompanionRig(scene, other, 0.89, "heels");
    try {
      assert.equal(rig.mesh.getObjectByName("MikaFootwear"), undefined);
      assert.deepEqual(rig.mesh.geometry.getAttribute("position").array, original.array);
    } finally {
      rig.dispose();
    }
  }
});
