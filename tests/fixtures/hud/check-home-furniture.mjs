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
