// Exercise the real scene on an upstairs-capable house. Leave the saved layout untouched.
export async function checkHomeFurniture(page, root) {
  await page.waitForFunction(() => window.homePhysics && window.design.getState().ready);
  await page.evaluate(async (root) => {
    const { homeItem, floorArea } = await import("/@fs" + root + "src/game/home/design.ts");
    const { HOME_ORIGIN } = await import("/@fs" + root + "src/game/home/model.ts");
    const { homeInteractions } = await import(
      "/@fs" + root + "src/game/home/interaction-layout.ts"
    );
    const { homePhysics, homeScene, design, game, home } = window;
    const { placements, level } = design.getState();
    const { sitting, sittingBenchId } = game.getState();
    const { tvOn } = home.getState();
    const builtin = placements.filter((p) => homeItem(p.itemId)?.builtin);
    const get = (name) => homeScene.getObjectByName(name);
    const tick = () => new Promise(requestAnimationFrame);
    const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 0.002);
    async function until(test, message) {
      const end = performance.now() + 10000;
      while (!test()) {
        if (performance.now() > end) throw new Error(message);
        await tick();
      }
    }
    function check(name, expected) {
      const point = get(name)?.getWorldPosition(homeScene.position.clone()).toArray();
      if (!point || !near(point, expected))
        throw new Error(name + " at " + point + ", expected " + expected);
    }

    try {
      home.setState({ tvOn: false });
      game.setState({ sitting: true, sittingBenchId: "home-sofa-left" });
      await until(
        () => get("HomeTVPicture")?.material.map?.isVideoTexture,
        "Sofa did not start TV",
      );
      home.setState({ tvOn: true });
      game.setState({ sittingBenchId: "home-computer-chair" });
      const count = homePhysics.colliders.len();
      const loft = floorArea(level, 1).y;
      if (!loft || builtin.length !== 5) throw new Error("Expected five movable items and a loft");

      // The first pass checks the saved layout, followed by every quarter turn upstairs.
      for (const rotation of [null, 0, 1, 2, 3]) {
        const pieces =
          rotation === null
            ? builtin
            : builtin.map((p, i) => ({
                ...p,
                x: (i - 2) * 3.25,
                z: -5.4,
                floor: 1,
                rotation,
              }));
        const byId = new Map(pieces.map((p) => [p.id, p]));
        design.setState({ placements: placements.map((p) => byId.get(p.id) ?? p) });

        // The actor and the meshes must agree with the same local furniture axes.
        function world(id, dx = 0, dy = 0, dz = 0) {
          const p = pieces.find((item) => item.itemId === id);
          const angle = (p.rotation * Math.PI) / 2;
          return [
            HOME_ORIGIN[0] + p.x + dx * Math.cos(angle) + dz * Math.sin(angle),
            HOME_ORIGIN[1] + (p.floor ? loft : 0) + dy,
            HOME_ORIGIN[2] + p.z - dx * Math.sin(angle) + dz * Math.cos(angle),
          ];
        }
        const monitor = world("computer", 0.23, 1.271, -0.614);
        await until(() => {
          const screen = get("HomeMonitorPicture");
          return (
            get("HomeTVPicture") &&
            screen &&
            near(screen.getWorldPosition(homeScene.position.clone()).toArray(), monitor)
          );
        }, "Screen missing or detached from the desk");
        await tick();
        const { seats } = homeInteractions(design.getState());
        for (const p of pieces) check(homeItem(p.itemId).label, world(p.itemId));
        check("Kursi meja", seats.find((s) => s.id === "home-computer-chair").position);
        check("HomeTVPicture", world("tv", 0, 1.019, -0.025));

        const colliders = [];
        homePhysics.forEachCollider((c) => {
          const { x, y, z } = c.translation();
          colliders.push({ center: [x, y, z], qy: c.rotation().y });
        });
        if (colliders.length !== count) throw new Error("Stale or missing collision shape");
        for (const [id, dx, dy, dz] of [
          ["bed", 0, 0.3, 0],
          ["wardrobe", 0, 1.28, 0],
          ["tv", 0, 0.26, 0],
          ["sofa", 0, 0.465, 0],
          ["computer", 0, 0.43, -0.45],
          ["computer", 0.14, 0.52, 0.45],
        ]) {
          const expected = world(id, dx, dy, dz);
          const collider = colliders.find((c) => near(c.center, expected));
          const turn = pieces.find((p) => p.itemId === id).rotation;
          // Cuboids are symmetric with respect to turns of 180 degrees.
          const swapped = collider && Math.abs(1 - 2 * collider.qy ** 2) < 0.001;
          if (!collider || swapped !== Boolean(turn % 2))
            throw new Error(id + " has a missing or misaligned collider at " + expected);
        }
      }
      await until(() => get("HomeTVPicture")?.material.map?.isVideoTexture, "TV did not move");
      game.setState({ sitting: false, sittingBenchId: null });
      home.setState({ tvOn: false });
      await until(() => !get("HomeTVPicture") && !get("HomeMonitorPicture"), "Screens remained on");
    } finally {
      design.setState({ placements });
      game.setState({ sitting, sittingBenchId });
      home.setState({ tvOn });
    }
  }, root);
}

// Check both approaches with the player's real collider and the same hinges used during play.
export async function checkHomeDoors(page, root) {
  await page.waitForFunction(() => window.homeCapsule && window.design.getState().ready);
  await page.evaluate(async (root) => {
    const { HOME_ORIGIN } = await import("/@fs" + root + "src/game/home/model.ts");
    const { loftPlan } = await import("/@fs" + root + "src/game/home/loft-rooms.ts");
    const { design, game, homeScene, homePhysics, homeCapsule } = window;
    const { placements, level } = design.getState();
    const { playerPos } = game.getState();
    const { rooms, y } = loftPlan(level);
    const doors = rooms.map(({ door }, i) => ({
      id: "test-door-" + i,
      itemId: i ? "pintupastel" : "pintunatural",
      floor: 1,
      rotation: 2 * i,
      x: door.x,
      z: door.z,
    }));
    async function waitUntil(test) {
      const end = performance.now() + 5000;
      while (!test()) {
        if (performance.now() > end) throw new Error("Missing or misaligned DIY door");
        await new Promise(requestAnimationFrame);
      }
    }
    try {
      design.setState({ placements: [...placements, ...doors] });
      for (const door of doors) {
        const x = HOME_ORIGIN[0] + door.x,
          z = HOME_ORIGIN[2] + door.z;
        const hinges = () =>
          homeScene.getObjectByName("HomeItem-" + door.id)?.getObjectByName("HomeDoorHinges");
        await waitUntil(() => hinges()?.children.length === (door.rotation ? 2 : 1));
        for (const [dz, angle] of [
          [1.4, 1],
          [-0.6, 1],
          [-2.9, 0],
          [-1.4, -1],
          [0.6, -1],
        ]) {
          game.setState({ playerPos: [x, y + 0.83, z + dz] });
          const turn = ((angle * Math.PI) / 2) * (door.rotation ? -1 : 1);
          await waitUntil(() =>
            hinges().children.every(
              (leaf, i) => Math.abs(leaf.rotation.y - (i ? -turn : turn)) < 0.01,
            ),
          );
          if (Math.abs(dz) !== 1.4) continue;
          const hit = homePhysics.castShape(
            { x, y: y + 0.86, z: z + dz },
            { x: 0, y: 0, z: 0, w: 1 },
            { x: 0, y: 0, z: -2 * dz },
            homeCapsule,
            0,
            1,
            true,
          );
          if (hit) throw new Error("Blocked bedroom at " + door.x + " from " + dz);
        }
        game.setState({ playerPos: [x, 0.83, z] });
        await waitUntil(() => hinges().children.every((leaf) => Math.abs(leaf.rotation.y) < 0.01));
      }
    } finally {
      design.setState({ placements });
      game.setState({ playerPos });
      await waitUntil(() => !homeScene.getObjectByName("HomeItem-test-door-0"));
    }
  }, root);
}

export async function checkHomeDevices(page, shot, wallZ) {
  const checks = [
    ["lamp", "Lampu Madu", "HomeLampGlow"],
    ["fan", "Kipas Angin", "HomeFanRotor"],
    ["stereo", "Stereo Retro", "HomeEqualizer"],
    ["fridge", "Kulkas Mint", "HomeCooling"],
    ["nightstand", "Lampu Nakas Senja", "HomeLampGlow"],
    ["sorot", "Lampu Nakas Mewah", "HomeLampGlow"],
    ["lamp", "Lampu Madu", "HomeLampGlow"],
  ];
  await page.evaluate(
    (items) => {
      const placements = items.map((itemId, i) => ({
        itemId,
        id: "probe" + i,
        x: (i - 3) * 1.75,
        z: -1.6,
        floor: 0,
        rotation: 0,
      }));
      window.design.setState({ placements });
      window.game.setState({
        pendingTeleport: null,
        nearby: null,
        sitting: false,
        sittingBenchId: null,
      });
    },
    checks.map(([itemId]) => itemId),
  );
  async function toggle(i, on, group = checks, x = (i - 3) * 1.75, z = -0.74) {
    const [, title, name, icon] = group[i];
    await page.evaluate(
      ([x, z]) => window.game.setState({ playerPos: [9000 + x, 0.83, 3000 + z] }),
      [x, z],
    );
    const button = page.getByRole("button", {
      name: (on ? "Nyalakan" : "Matikan") + " · " + title,
      exact: true,
    });
    if (icon) {
      const keyboard = (await button.getAttribute("aria-keyshortcuts")) === "F";
      if (keyboard) await button.locator(".context-key").waitFor({ timeout: 4500 });
      await button
        .locator("svg.lucide-" + (on ? icon : icon === "lightbulb" ? "lightbulb-off" : "power-off"))
        .waitFor({ state: keyboard ? "attached" : "visible", timeout: 4500 });
    }
    await button.click({ timeout: 4500 });
    await page.waitForFunction(
      ({ i, on, name }) => {
        const root = window.homeScene.getObjectByName("HomeItem-probe" + i);
        return (
          root &&
          window.home.getState().powered.has("probe" + i) === on &&
          !!root.getObjectByName(name) === on
        );
      },
      { i, on, name },
      { timeout: 5000 },
    );
    if (on && name === "HomeFanRotor") {
      const z = await page.evaluate(
        () => window.homeScene.getObjectByName("HomeFanRotor").rotation.z,
      );
      await page.waitForFunction(
        (z) => window.homeScene.getObjectByName("HomeFanRotor").rotation.z !== z,
        z,
      );
    }
  }
  for (let i = 0; i < checks.length; i++) await toggle(i, true);
  await toggle(0, false);
  await page.waitForFunction(
    () =>
      window.homeScene.getObjectByName("HomeItem-probe6").getObjectByName("HomeLampGlow") != null,
  );
  await page.evaluate(() => window.game.setState({ playerPos: [9002.65, 0.83, 3001.5] }));
  await shot("elektronik");
  for (let i = 1; i < checks.length; i++) await toggle(i, false);
  const units = [
    ["pcrgb", "PC Full Tower Warna-Warni", "HomeTowerRGB", "pc-case"],
    ["layar24", "Monitor 24 Inch", "HomeMonitorPicture", "monitor"],
    ["tvkelinci", "TV Kelinci Imut", "HomeTVPicture", "tv"],
    ["mesincuci", "Mesin Cuci Front Loading", "HomeWasherDrum", "washing-machine"],
    ["panelkaki", "Papan Digital Berkaki", "HomeCountdown", "timer"],
    ["dispenser", "Dispenser Air", "HomeStatusLight", "glass-water"],
  ];
  await page.evaluate(
    ({ units }) => {
      const placements = units.map(([itemId], i) => ({
        id: "probe" + i,
        itemId,
        x: (i - 3) * 1.75,
        z: -1.6,
        floor: 0,
        rotation: 0,
        ...(i === 1 || i === 2 ? { tableId: "desk" + i, height: 0.778 } : {}),
      }));
      for (const i of [1, 2])
        placements.push({
          id: "desk" + i,
          itemId: "minimal",
          x: (i - 3) * 1.75,
          z: -1.6,
          floor: 0,
          rotation: 0,
        });
      window.design.setState({ placements });
    },
    { units },
  );
  for (let i = 0; i < units.length; i++) await toggle(i, true, units);
  await page.evaluate(() => window.game.setState({ playerPos: [9001.3, 0.83, 3001.45] }));
  await shot("menyala");
  for (let i = 0; i < units.length; i++) await toggle(i, false, units);
  const kitchen = [
    ["kulkasmini", "Kulkas Mini", "HomeKitchenPower", "refrigerator"],
    ["gasvintkuning", "Kompor Gas Vintage Kuning", "HomeKitchenPower", "flame"],
    ["kopitoska", "Mesin Kopi Toska", "HomeKitchenPower", "coffee"],
    ["induksiliv", "Kompor Induksi Liv", "HomeKitchenPower", "flame"],
    ["ovendeck", "Oven Deck", "HomeKitchenPower", "microwave"],
  ];
  await page.evaluate((kitchen) => {
    const placements = kitchen.map(([itemId], i) => ({
      itemId,
      id: "probe" + i,
      x: (i - 2) * 1.6,
      z: -1.6,
      floor: 0,
      rotation: 0,
      ...(i === 2 ? { tableId: "counter", height: 0.92 } : {}),
    }));
    placements.push({
      itemId: "mejavintkuning",
      id: "counter",
      x: 0,
      z: -1.6,
      floor: 0,
      rotation: 0,
    });
    window.design.setState({ placements });
  }, kitchen);
  for (const on of [true, false])
    for (let i = 0; i < kitchen.length; i++) await toggle(i, on, kitchen, (i - 2) * 1.6);
  const lighting = [
    ["laserpentas", "Lampu Laser", "HomeLampGlow", "lightbulb"],
    ["lampupuding", "Lampu Meja Puding", "HomeLampGlow", "lightbulb"],
    ["paratas", "Lampu Par Atas", "HomeLampGlow", "lightbulb"],
  ];
  await page.evaluate(
    ({ lighting, wallZ }) => {
      const base = { floor: 0, z: -1.6, rotation: 0 };
      window.design.setState({
        placements: [
          { ...base, id: "probe0", itemId: lighting[0][0], x: -2 },
          { ...base, id: "desk", itemId: "minimal", x: 0 },
          { ...base, id: "probe1", itemId: lighting[1][0], x: 0, tableId: "desk", height: 0.778 },
          {
            ...base,
            id: "probe2",
            itemId: lighting[2][0],
            x: 3.4,
            wall: "back",
            z: wallZ + 0.295,
            height: 2.7,
          },
        ],
      });
    },
    { lighting, wallZ },
  );
  for (const on of [true, false]) {
    await toggle(0, on, lighting, -2);
    await toggle(1, on, lighting, 0);
    await toggle(2, on, lighting, 3.4, wallZ + 1.1);
    await page.waitForFunction((on) => {
      const scene = window.homeScene;
      return (
        scene.getObjectsByProperty("name", "HomeStageBeam").length === (on ? 7 : 0) &&
        scene.getObjectsByProperty("name", "HomeLocalLight").length === (on ? 2 : 0)
      );
    }, on);
    await page.evaluate(() => window.game.setState({ playerPos: [9002.5, 0.83, 3001.55] }));
    await page
      .getByRole("button", { name: /^(Nyalakan|Matikan) · Lampu/ })
      .waitFor({ state: "hidden" });
    await shot(on ? "lampu-nyala" : "lampu-mati");
  }
  // Exercise interactive storage on a clean row with space around each unit.
  const storage = [
    ["riascahaya", "Meja Rias LED", "HomeLampGlow"],
    ["jukebox", "Rak Musik Retro", "HomeEqualizer"],
    ["sonora", "Rak TV Mewah", "HomeEqualizer"],
    ["lavender", "Lemari Lavender"],
  ];
  const xs = [-3.65, -1.6, 0.65, 3.22];
  await page.evaluate(
    ({ storage, xs }) => {
      window.design.setState({
        placements: storage.map(([itemId], i) => ({
          id: "probe" + i,
          itemId,
          x: xs[i],
          z: -1.6,
          rotation: 0,
          floor: 0,
        })),
      });
    },
    { storage, xs },
  );
  for (let i = 0; i < 3; i++) await toggle(i, true, storage, xs[i]);
  await page.evaluate(() => window.game.setState({ playerPos: [9003.22, 0.83, 2999.22] }));
  const dress = page.getByRole("button", { name: "Pakaian · Lemari Lavender", exact: true });
  await dress.waitFor();
  await shot("rias");
  await dress.click();
  await page.waitForFunction(() => window.hud.getState().sheet === "appearance");
  await page.evaluate(() => window.hud.getState().setSheet(null));
  for (let i = 0; i < 3; i++) await toggle(i, false, storage, xs[i]);
  await page.evaluate(() => window.design.setState({ placements: window.snap.placements }));
}
