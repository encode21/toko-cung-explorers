import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MALE_URL, createMaleRig } from "../src/game/club/male-rig.ts";
import { EXPLORER_BUILDS } from "../src/identity/explorer.ts";
import { LOUNGE_SEATS } from "../src/game/club/venue-layout.ts";

const bytes = await readFile(new URL("../public" + MALE_URL, import.meta.url));
const loader = new GLTFLoader().register(() => ({
  name: "TestTexture",
  loadTexture: async () => new Texture(),
}));
const { scene } = await loader.parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  "",
);
const plain = { build: "regular", hair: null, skin: null, top: null };

test("male player changes shape with his clothes and keeps separate skin, hair and shirt colors", () => {
  const rig = createMaleRig(scene);
  try {
    for (const { id } of EXPLORER_BUILDS) {
      rig.applyAppearance({ build: id, hair: "#b7413a", skin: "#eac09a", top: "#3f86c9" });
      for (const name of ["Top", "Bottom", "Skin"]) {
        const obj = rig.model.getObjectByName(name);
        const expected = ["slim", "heavy", "muscular"].map((k) => Number(k === id));
        assert.deepEqual(obj.morphTargetInfluences, expected);
        assert.deepEqual(scene.getObjectByName(name).morphTargetInfluences, [0, 0, 0]);
      }
      for (const name of ["Top", "Hair", "Skin"]) {
        assert.notEqual(
          rig.model.getObjectByName(name).material.color.getHex(),
          scene.getObjectByName(name).material.color.getHex(),
        );
      }
    }
    rig.applyAppearance(plain);
    for (const name of ["Top", "Hair", "Skin"])
      assert.equal(
        rig.model.getObjectByName(name).material.color.getHex(),
        scene.getObjectByName(name).material.color.getHex(),
      );
  } finally {
    rig.dispose();
  }
});
test("male feet meet each low seat floor, stay fixed during sips and the straw reaches the lips", () => {
  const rig = createMaleRig(scene),
    root = rig.model;
  const shoes = root.getObjectByName("Shoes"),
    head = root.getObjectByName("Head"),
    glass = root.getObjectByName("DrinkCup");
  const lips = head.worldToLocal(new Vector3(0, 1.493, 0.11)),
    point = new Vector3();
  const heights = new Set([null, ...LOUNGE_SEATS.map((s) => s.seatHeight)]);
  try {
    for (const { id } of EXPLORER_BUILDS) {
      rig.applyAppearance({ ...plain, build: id });
      for (const height of heights) {
        let rest;
        for (const sip of [0, 1]) {
          rig.animate(1, 0, height, height ?? 0, sip);
          root.updateMatrixWorld(true);
          assert.equal(glass.visible, !!sip);
          const soles = [Infinity, Infinity];
          for (let i = 0; i < shoes.geometry.attributes.position.count; i++) {
            shoes.getVertexPosition(i, point);
            const side = point.x > 0 ? 1 : 0;
            soles[side] = Math.min(soles[side], point.y);
          }
          for (const y of soles)
            assert.ok(y >= 0 && (height > 0.6 ? y > 0.2 : y < 0.005), [id, height, y].join(","));
          if (!sip) rest = soles;
          else {
            assert.deepEqual(soles, rest);
            const tip = glass.localToWorld(new Vector3(-0.096, 0.269, -0.03));
            assert.ok(tip.distanceTo(head.localToWorld(lips.clone())) < 0.005);
          }
        }
      }
    }
  } finally {
    rig.dispose();
  }
});
