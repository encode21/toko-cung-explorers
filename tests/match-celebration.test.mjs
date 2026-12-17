import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { newMatch } from "../relay/sports.mjs";
import { celebrationCamera, celebrationPose, winningTeam } from "../src/game/venues/celebration.ts";

test("winners cheer, opponents applaud, then both teams bow without moving the server players", () => {
  const m = newMatch("basketball", 0, 3);
  for (const score of [
    [12, 10],
    [9, 11],
    [10, 10],
  ]) {
    m.score = score;
    const snapshot = structuredClone(m);
    for (const p of m.players) {
      const won = score[p.team] > score[1 - p.team];
      const cheer = celebrationPose(m, p, 0.6);
      assert.equal(cheer.lift > 0 && cheer.raise > 0, won);
      assert.equal(cheer.clap > 0, !won);
      const bow = celebrationPose(m, p, 2.9);
      assert.equal(bow.bow, 1);
      assert.ok(bow.yaw * bow.x < 0);
      assert.equal(celebrationPose(m, p, 4).bow, 0);
    }
    assert.deepEqual(m, snapshot);
  }
  assert.equal(winningTeam(m.score), null);
});

for (const venue of ["basketball", "gbk", "tennis", "republic"]) {
  test(venue + " frames winning side first and both teams for the salute", () => {
    const m = newMatch(venue, 0, 2);
    for (const aspect of [16 / 9, 844 / 390, 4 / 3]) {
      const camera = new PerspectiveCamera(58, aspect, 0.1, 300);
      for (const score of [
        [1, 0],
        [0, 1],
      ]) {
        m.score = score;
        for (const seconds of [0.6, 2.9]) {
          const view = celebrationCamera(m, seconds, aspect);
          camera.position.set(view.x, view.y, view.z);
          camera.lookAt(view.focusX, 1.02, view.focusZ);
          camera.updateMatrixWorld();
          for (const p of m.players) {
            if (seconds < 1 && p.team !== winningTeam(score)) continue;
            const pose = celebrationPose(m, p, seconds);
            for (const y of [0, 1.92]) {
              const ndc = new Vector3(pose.x, y + pose.lift, pose.z).project(camera);
              assert.ok(
                Math.abs(ndc.x) < 0.94 && Math.abs(ndc.y) < 0.9,
                JSON.stringify({ aspect, seconds, ndc }),
              );
            }
          }
        }
      }
    }
  });
}
