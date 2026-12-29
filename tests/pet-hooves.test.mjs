import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Vector3 } from "three";
import { mechaRig } from "../src/game/pets/mecha.ts";
import { pegasusRig } from "../src/game/pets/pegasus.ts";

for (const [name, build, suffix] of [
  ["Pegasus", pegasusRig, "Hoof"],
  ["Naga Mecha", mechaRig, "Paw"],
]) {
  test(name + " plants each foot without sliding or striking the other leg", () => {
    for (const [speed, mounted] of [
      [1.5, false],
      [3, false],
      [6.4, true],
      [8, true],
    ]) {
      const rig = build(3, 3, mounted, 1);
      try {
        const legs = ["FrontLeft", "RearLeft", "FrontRight", "RearRight"].map((side) => ({
          foot: rig.root.getObjectByName(side + suffix),
          box: new Box3(),
          last: new Vector3(),
          planted: false,
          contacts: 0,
          high: 0,
        }));
        const position = new Vector3();
        const pose = { speed, sit: 0, roll: 0, happy: Infinity };
        for (let frame = 0; frame < 180; frame++) {
          rig.root.position.z = (speed * frame) / 60;
          rig.animate(frame / 60, 1 / 60, pose);
          if (frame < 60) continue;
          rig.root.updateMatrixWorld();
          for (const leg of legs) {
            const y = leg.box.setFromObject(leg.foot, true).min.y;
            const planted = Math.abs(y) < 0.001;
            assert.ok(y > -0.002, leg.foot.name + " under the ground");
            leg.high = Math.max(leg.high, y);
            leg.foot.getWorldPosition(position);
            if (leg.planted && planted) {
              assert.ok(
                position.distanceTo(leg.last) < 0.006,
                leg.foot.name + " slipped during stance",
              );
              leg.contacts++;
            }
            leg.planted = planted;
            leg.last.copy(position);
          }
          for (const start of [0, 2]) {
            assert.ok(
              !legs[start].box.intersectsBox(legs[start + 1].box),
              "hind foot hit front foot",
            );
          }
        }
        for (const leg of legs) {
          assert.ok(
            leg.contacts >= 10 && leg.high > 0.065,
            leg.foot.name + " needs stance and recovery",
          );
        }
      } finally {
        rig.dispose();
      }
    }
  });
}
