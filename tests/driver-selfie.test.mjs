import assert from "node:assert/strict";
import test from "node:test";
import { photoCameraPose } from "../src/game/photo/photo-camera.ts";

test("a driver's selfie is taken from the middle of the car, clear of the wheel", () => {
  const at = (driving, side) => {
    const position = { x: 0, y: 0, z: 0 };
    photoCameraPose(
      { x: 0, y: 0.83, z: 0 },
      0,
      "selfie",
      0,
      0,
      position,
      { x: 0, y: 0, z: 0 },
      side,
      true,
      driving,
    );
    return position;
  };
  for (const side of [-1, 1]) {
    const driver = at(true, side);
    assert.ok(-side * driver.x > 0.5, "over the middle of the car");
    assert.ok(driver.z < 0.5 && driver.z > 0.2, "in front of the face, short of the dashboard");
    assert.ok(at(false, side).z > 0.7, "passengers keep their own framing");
  }
});
