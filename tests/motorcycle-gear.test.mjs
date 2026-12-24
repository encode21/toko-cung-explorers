import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Box3, Group, Vector3 } from "three";
import { attachRiderGear } from "../src/game/garasi/rider-gear-fit.ts";
import { disposeGear, gearModel } from "../src/game/garasi/racing-gear.ts";
import { helmetFinish, motocross } from "../src/game/garasi/racing-livery.ts";

const config = JSON.parse(
  execFileSync(
    "php",
    [
      "-r",
      "function env($key,$default=null){return $default;} echo json_encode(require $argv[1]);",
      "config/world-garasi.php",
    ],
    {
      cwd:
        process.env.WORLD_QA_BACKEND ?? fileURLToPath(new URL("../../toko-cung", import.meta.url)),
    },
  ),
);

test("racing gear keeps existing purchases and prices, with a thumbnail for each server offer", () => {
  assert.deepEqual(Object.fromEntries(config.helmets.map((h) => [h.id, h.price])), {
    "hijau-ojol": 15000,
    "retro-krem": 20000,
    "merah-sporty": 35000,
    "hitam-kaca": 40000,
  });
  assert.deepEqual(Object.fromEntries(config.jackets.map((j) => [j.id, j.price])), {
    "hijau-ojol": 25000,
    "hitam-hijau": 30000,
    "oranye-kilat": 30000,
    "biru-kurir": 35000,
  });
  assert.ok(config.helmets.every((h) => h.shape === "full"));
  assert.deepEqual(
    new Set(config.helmets.map((h) => helmetFinish(h).mark)),
    new Set(["KYK", "AGB", "Arang"]),
  );
  assert.equal(config.jackets.filter(motocross).length, 2);
  for (const kind of ["helmet", "jacket"])
    for (const item of config[kind + "s"]) {
      const thumb = readFileSync(
        new URL(
          "../public/assets/vehicles/gear/" + kind + "-" + item.id + ".webp",
          import.meta.url,
        ),
      );
      assert.equal(thumb.toString("ascii", 8, 12), "WEBP");
      const object = gearModel(kind, item);
      const size = new Box3().setFromObject(object).getSize(new Vector3());
      assert.ok(
        size.toArray().every((axis) => axis > 0.2 && axis < 1.1),
        item.name,
      );
      disposeGear(object);
    }
});

function joint(parent, name) {
  const node = new Group();
  node.name = name;
  parent.add(node);
  return node;
}

for (const explorer of [true, false]) {
  test(
    (explorer ? "Explorer" : "Base") +
      " gear follows moving joints and restores the previous outfit",
    () => {
      const scene = new Group(),
        body = joint(scene, explorer ? "Body" : "Chest"),
        head = joint(body, "Head");
      const hat = joint(head, "Socket_headwear"),
        hair = joint(head, "Socket_hair");
      const previous = joint(body, "outerwear");
      previous.userData.wardrobeSlot = "top";
      hair.visible = false;
      const arms = ["Left", "Right"].map((side) => {
        const upper = joint(body, side + (explorer ? "Arm" : "UpperArm"));
        return { side, upper, lower: joint(upper, side + (explorer ? "Elbow" : "LowerArm")) };
      });
      const before = scene.children.length;
      const cleanup = attachRiderGear(
        scene,
        JSON.stringify({
          helmet: config.helmets[2],
          jacket: config.jackets[2],
        }),
        explorer,
      );
      assert.equal(hat.visible, false);
      assert.equal(previous.visible, false);
      assert.equal(head.getObjectByName("RiderHelmet").parent, head);
      assert.equal(body.getObjectByName("RiderJacket").parent, body);
      for (const { side, upper, lower } of arms) {
        assert.equal(upper.getObjectByName("RiderSleeve" + side).parent, upper);
        assert.equal(lower.getObjectByName("RiderCuff" + side).parent, lower);
      }
      cleanup();
      assert.equal(scene.children.length, before);
      assert.equal(hat.visible, true);
      assert.equal(hair.visible, false);
      assert.equal(previous.visible, true);
      scene.traverse((node) => assert.ok(!node.name.startsWith("Rider")));
      const reset = attachRiderGear(
        scene,
        JSON.stringify({ helmet: { color: "#f1f1ec", shape: "half" } }),
        explorer,
      );
      assert.ok(head.getObjectByName("RiderHelmet"));
      assert.ok(previous.visible);
      reset();
      assert.ok(hat.visible);
    },
  );
}
