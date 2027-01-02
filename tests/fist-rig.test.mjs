import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Object3D, Vector3 } from "three";
import { createBodyPose } from "../src/game/avatar/body-pose.ts";

/** Joints of a character file, without its meshes. */
function skeleton(name) {
  const file = readFileSync(new URL(`../public/assets/characters/${name}.glb`, import.meta.url));
  const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)));
  const nodes = json.nodes.map((n) => {
    const o = new Object3D();
    o.name = (n.name ?? "").replace(":", "");
    if (n.matrix) o.applyMatrix4(o.matrix.clone().fromArray(n.matrix));
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  json.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c])));
  const scene = new Object3D();
  for (const i of json.scenes[json.scene ?? 0].nodes) scene.add(nodes[i]);
  return scene;
}

test("both characters close real fists on a straight wrist", () => {
  for (const [name, wrist, elbow, finger] of [
    ["aether-awan-v1", /^mixamorig(Left|Right)Hand_/, "ForeArm_", "HandMiddle"],
    ["oguri-senja-v1", /^Wrist_[LR]_0/, "Elbow_", "Middle_0"],
  ]) {
    const scene = skeleton(name);
    const body = createBodyPose(scene);
    const arm = [1, 0.1, 1.5];
    const leg = [0, 0.1, 0.1];
    body.apply({
      ...{ curl: 0, twist: 0, bend: 0, nod: 0, look: 0, weight: 1, ground: 0, contact: 1 },
      ...{ legs: [leg, leg], arms: [arm, arm], fists: true },
    });
    scene.updateMatrixWorld(true);
    const hands = [];
    scene.traverse((o) => wrist.test(o.name) && hands.push(o));
    assert.equal(hands.length, 2);
    for (const hand of hands) {
      const at = (o) => o.getWorldPosition(new Vector3());
      const joint = (n) => {
        let found;
        hand.traverse((o) => (found ??= o.name.includes(finger + n) ? o : undefined));
        return at(found);
      };
      assert.ok(hand.parent.name.includes(elbow));
      const forearm = at(hand).sub(at(hand.parent)).normalize();
      const palm = joint(1).sub(at(hand));
      assert.ok(palm.clone().normalize().dot(forearm) > 0.99, name + ": wrist");
      const first = joint(2).sub(joint(1)).normalize(),
        second = joint(3).sub(joint(2)).normalize();
      assert.ok(Math.abs(first.dot(forearm)) < 0.2, name + ": knuckles");
      assert.ok(second.dot(forearm) < -0.9, name + ": fingers back on the palm");
    }
  }
});
