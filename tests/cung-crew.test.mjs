import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { AnimationMixer, Group, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { NPC_AVATARS, isFemaleLook } from "../src/identity/characters.ts";
import { DELIVERY_TEAMS, WORK_GREETINGS } from "../src/game/npc/crew.ts";
import { STORIES, storyChapter } from "../src/game/npc/stories.ts";
import { populationForQuality } from "../src/game/npc/population.ts";
import { CARTON_HEIGHT, createCartonGrip } from "../src/game/avatar/carton-grip.ts";
import { EXPLORER_SCALE } from "../src/game/avatar/explorer-rig.ts";
import {
  activeTrips,
  cityDeliveryRoute,
  DELIVERY_DEPOT,
  deliveryJourney,
  deliveryRoute,
} from "../src/game/warung/delivery-route.ts";
import { crewPose, unloadingDoor } from "../src/game/warung/crew-motion.ts";
import { WARUNG_LOTS } from "../src/game/warung/lots.ts";
import { ROADS, contains } from "../src/game/world/outdoor-layout.ts";

test("all 15 residents have three connected conversations and are available on mobile", () => {
  const mobile = populationForQuality(true);
  assert.deepEqual(
    DELIVERY_TEAMS.map((team) => team.map((id) => STORIES[id].name)),
    [
      ["Usep", "Ilham", "Ucup"],
      ["Ajo", "Burhan", "Irman"],
      ["Agus", "Rizko", "Ableh"],
    ],
  );
  assert.equal(Object.keys(STORIES).length, 15);
  const openings = new Set();
  for (const [id, story] of Object.entries(STORIES)) {
    if (!id.startsWith("gang-")) {
      const resident = mobile.find((c) => c.id === id);
      assert.equal(resident?.label, story.name);
      if (resident.team !== undefined) {
        assert(DELIVERY_TEAMS[resident.team].includes(id));
        assert(WORK_GREETINGS[id]);
      }
    }
    assert.equal(
      isFemaleLook(NPC_AVATARS[story.avatar ?? id]),
      !DELIVERY_TEAMS.flat().includes(id),
    );
    for (const chapter of [1, 2, 3]) {
      const s = storyChapter(id, chapter);
      openings.add(s.openers[0]);
      assert.equal(s.options.length, 3);
      assert(s.options.every((o) => o.label && o.reply));
    }
  }
  assert.equal(openings.size, 45);
});

const trip = {
  id: 1,
  channel: "CHANNEL-01",
  team: 0,
  lot: 2,
  house: 0,
  gang: 0,
  warungId: 1,
  departAt: 1000,
  etaAt: 49000,
  unloadMs: 20000,
  returnAt: 91000,
};
test("a crew never appears twice, travels only in its origin channel and is busy until return", () => {
  const fleet = [
    trip,
    trip,
    { ...trip, id: 2, channel: "CHANNEL-02" },
    { ...trip, id: 3, team: null },
  ];
  const visible = (t) => activeTrips(fleet, "CHANNEL-01", t).map((t) => t.team);
  assert.deepEqual(visible(999), []);
  assert.deepEqual(visible(1000), [0, null]);
  assert.deepEqual(visible(trip.etaAt + 1), [0, null]);
  assert.deepEqual(visible(trip.returnAt), []);
  assert.deepEqual(
    activeTrips(fleet, "CHANNEL-02", trip.etaAt).map((t) => t.id),
    [2],
  );
});

test("trucks reach all 25 city lots on roads, unload on foot and return to Toko Cung", () => {
  for (const [lot] of WARUNG_LOTS.entries()) {
    for (let slot = 0; slot < 3; slot++) {
      const r = cityDeliveryRoute(lot, slot);
      const shared = { ...trip, lot, slot };
      for (const p of [...r.cityOut, ...r.cityBack])
        assert(
          ROADS.some((road) => contains(road, p)),
          `lot ${lot} slot ${slot} off road`,
        );
      assert.deepEqual(r.cityOut[0], DELIVERY_DEPOT);
      const atDoor = deliveryJourney(shared.etaAt - 5000, shared, r);
      assert.equal(atDoor.area, "city");
      assert(atDoor.unloading);
      assert.equal(atDoor.x, r.stop.x);
      assert.equal(atDoor.z, r.stop.z);
      const back = deliveryJourney(shared.returnAt - 1000, shared, r);
      assert(Math.hypot(back.x - DELIVERY_DEPOT.x, back.z - DELIVERY_DEPOT.z) < 0.01);
      assert(!deliveryJourney(shared.returnAt, shared, r).visible);
    }
  }
});

test("both porters load, ride, carry to the doorstep, then board again", () => {
  for (const [lot, r] of [
    [2, cityDeliveryRoute(2)],
    [14, cityDeliveryRoute(14)],
    [null, deliveryRoute(3)],
  ]) {
    const t = { ...trip, lot, house: 3 };
    const door = unloadingDoor(t, r, { house_offset: 18 });
    const pose = (member, time) => crewPose(t, member, time, 0, door);
    const driver = pose(0, 6000);
    assert(!driver.carrying);
    for (const i of [1, 2]) {
      const porter = pose(i, 6000);
      assert(porter.carrying);
      assert(Math.hypot(driver.x - porter.x, driver.z - porter.z) > 0.65);
      assert(pose(i, 15000).seated);
      assert(pose(i, 36000).carrying);
      const drop = pose(i, 40500);
      assert(Math.hypot(drop.x - door.x, drop.z - door.z) < 0.6);
      assert(!pose(i, 42000).carrying);
      assert(pose(i, 56000).seated);
      assert(!pose(i, 89000).seated);
    }
  }
});

test("a carried carton follows both palms below the face on both skeletons through every gait", async () => {
  const grip = createCartonGrip();
  const root = new Group(),
    box = new Group();
  root.position.set(6000, 0.06, 3000);
  root.rotation.y = 1.2;
  root.add(box);
  for (const file of ["crowd", "chibi-v4"]) {
    const bytes = await readFile(
      new URL(`../public/assets/characters/${file}.glb`, import.meta.url),
    );
    const { scene, animations } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
    root.add(scene);
    scene.scale.setScalar(EXPLORER_SCALE * (file === "crowd" ? 0.88 : 1));
    const mixer = new AnimationMixer(scene);
    for (const name of ["CarryIdle", "CarryWalk", "CarryRun"]) {
      const clip = animations.find((c) => c.name === name);
      mixer.stopAllAction();
      mixer.clipAction(clip).play();
      for (let i = 0; i < 24; i++) {
        mixer.setTime((clip.duration * i) / 24);
        assert(grip(box), file + name);
        for (const side of ["Left", "Right"]) {
          const palm = scene.getObjectByName(side + "Wrist").localToWorld(new Vector3(0, -0.06, 0));
          const contact = box.worldToLocal(palm);
          assert(Math.abs(contact.x) <= 0.5 && Math.abs(contact.z) < 0.13);
          assert(contact.y > -0.06 && contact.y < 0, "palms support the base");
        }
        const head = root.worldToLocal(
          scene.getObjectByName("Head").getWorldPosition(new Vector3()),
        );
        assert(box.position.y + CARTON_HEIGHT < head.y - 0.15);
      }
    }
    root.remove(scene);
  }
});

test("server route lengths match client geometry for every city and Kampung slot", async (t) => {
  const config = await readFile(
    new URL("../../toko-cung/config/world-kulakan.php", import.meta.url),
    "utf8",
  ).catch((e) => {
    if (e.code !== "ENOENT") throw e;
  });
  if (!config) return t.skip("Separate Laravel checkout unavailable");
  const expected = execFileSync(
    process.execPath,
    ["--import", "tsx", "scripts/kulakan-routes.mjs"],
    { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" },
  );
  assert.equal(config, expected);
});
