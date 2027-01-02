import test from "node:test";
import assert from "node:assert/strict";
import {
  BLOWS,
  fightDrift,
  fighterPose,
  helpless,
  judgeBlows,
  kickedDown,
  nextBlow,
  resetFights,
  startSwing,
} from "../src/game/social/fight.ts";

const ring = (gap) => {
  resetFights();
  const at = { a: { x: 0, y: 0, z: 0, ry: 0 }, b: { x: 0, y: 0, z: gap, ry: Math.PI } };
  const swing = (id, now) => {
    const step = nextBlow(id, now);
    if (step === undefined) return undefined;
    const to = id === "a" ? "b" : "a";
    return startSwing(id, step, now, at[id], { ...at[to], id: to });
  };
  return { at, swing, judge: (now) => judgeBlows(now, (id) => at[id]) };
};

test("two blows stagger and the third throws the other one on their back", () => {
  const { swing, judge } = ring(1);
  let now = 1000;
  const steps = [];
  for (let i = 0; i < 3; i++) {
    const s = swing("a", now);
    assert.equal(swing("a", now + 50), undefined, "one blow at a time");
    assert.equal(judge(now + BLOWS[s.step].contact - 5).length, 0);
    const [hit] = judge(now + BLOWS[s.step].contact);
    assert.equal(hit.to, "b");
    assert.equal(hit.back, true);
    steps.push(s.step);
    assert.equal(!!kickedDown("b", now + 400), s.step === 2);
    now += BLOWS[s.step].end;
  }
  assert.deepEqual(steps, [0, 1, 2]);
  assert.ok(helpless("b", now));
  swing("a", now);
  assert.equal(judge(now + 200).length, 0, "nobody is beaten while on the ground");
});

test("a dodged blow misses and does not build a combo", () => {
  const { at, swing, judge } = ring(1);
  swing("a", 0);
  at.b.x = 2.5;
  assert.equal(judge(200).length, 0);
  assert.equal(nextBlow("a", 500), 0);
});

test("whoever lands first breaks the other blow", () => {
  const { swing, judge } = ring(1);
  swing("a", 0);
  swing("b", 60);
  assert.deepEqual(
    judge(145).map((h) => h.from),
    ["a"],
  );
  assert.equal(judge(400).length, 0);
});

test("the attacker steps up to the other one and stops in front of them", () => {
  const { swing } = ring(2.3);
  const s = swing("a", 0);
  assert.equal(fightDrift("a", 10).ry, 0, "and turns to them");
  let z = 0;
  for (let now = 0; now < 800; now += 5) z += (fightDrift("a", now)?.z ?? 0) * 0.005;
  assert.ok(s.wait > 0 && Math.abs(2.3 - z - BLOWS[0].near) < 0.15, `${z}`);
});

test("both bodies hold at contact, and the lead foot stays planted through a punch", () => {
  const { at, swing, judge } = ring(1);
  swing("a", 0);
  const pose = (id, now) => fighterPose(id, now, at[id], 1, at[id === "a" ? "b" : "a"]);
  judge(141);
  const { contact, stop, end } = BLOWS[0];
  assert.deepEqual(pose("a", contact + stop - 4).arms, pose("a", contact + 8).arms);
  for (let now = 0; now < end; now += 20)
    for (const k of [0, 1, 2])
      assert.ok(Math.abs(pose("a", now).legs[0][k] - pose("a", 0).legs[0][k]) < 1e-6);
  assert.ok(pose("b", contact + 120).nod < -0.3, "the head snaps back");
  assert.ok(fightDrift("b", contact + stop + 20).z > 0.5);
  assert.equal(pose("a", 4000), undefined);
});

test("somebody in a seat, in a vehicle or with full hands stays out of the fight", () => {
  const { at, swing, judge } = ring(1);
  at.b.busy = true;
  swing("a", 0);
  assert.equal(judge(200).length, 0);
});

test("a jump gives its own blow, which pushes hard and opens the combo", () => {
  const { at } = ring(1.4);
  at.a.y = 0.6;
  assert.equal(nextBlow("a", 0, true), 3);
  const swing = startSwing("a", 3, 0, at.a, { ...at.b, id: "b" });
  const contact = swing.at + BLOWS[3].contact;
  assert.ok(contact < 300, "before the landing");
  assert.ok(fightDrift("a", swing.at + 20, true).z > 0, "leaps at the other one");
  assert.equal(fightDrift("a", contact, true), undefined, "then falls on with its own speed");
  const [hit] = judgeBlows(contact, (id) => at[id]);
  assert.ok(Math.abs(hit.y - BLOWS[3].height) < 1e-9, "at the height of the one who is hit");
  assert.ok(!kickedDown("b", contact + 50) && fightDrift("b", contact + 120).z > 1);
  assert.equal(nextBlow("a", swing.at + BLOWS[3].end), 1);
  startSwing("a", 3, 5000, at.a);
  assert.equal(fightDrift("a", 5020, true), undefined, "a blow in the air keeps the jump going");
});
