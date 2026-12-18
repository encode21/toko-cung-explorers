// Run through the existing isolated multiplayer/SQLite harness with --bromo.
import assert from "node:assert/strict";

export async function checkTrip(context, port, output) {
  const page = await context.newPage(),
    rider = await context.newPage();
  const errors = [];
  const url = "http://127.0.0.1:" + port + "/?world&vehicles&mobility&bromo&name=";
  for (const p of [page, rider]) {
    p.on("pageerror", (e) => {
      console.log("pageerror", e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 220));
    });
    p.on("response", async (r) => {
      if (!r.ok() && r.url().includes("mobility-api"))
        console.log(r.url(), (await r.text().catch(() => "")).slice(0, 150));
    });
    p.setDefaultTimeout(18000);
  }
  try {
    await page.goto(url + "Driver");
    await page.waitForFunction(
      () => window.obbyQA?.ready && window.mobility?.getState().vehicles?.length,
    );
    const raptor = process.argv.includes("--raptor");
    const { vehicle: id } = await page.evaluate(
      (raptor) =>
        fetch("/mobility-api/qa/bromo", { method: "POST", body: JSON.stringify({ raptor }) }).then(
          (r) => r.json(),
        ),
      raptor,
    );
    async function approach(p, id, seat) {
      await p.waitForFunction((id) => window.obbyQA?.ready && window.ridePose?.(id), id);
      await p.evaluate((id) => {
        const v = window.ridePose(id);
        window.obbyQA.place(v.x + 3, v.y + 1, v.z);
      }, id);
      await p.waitForFunction(([id, seat]) => !!window.vehicleDoor(id, seat), [id, seat]);
      await p.evaluate(
        ([id, seat]) => window.obbyQA.place(...window.vehicleDoor(id, seat)),
        [id, seat],
      );
      await p.waitForFunction(() => window.syncMobilityPosition(), null, { polling: 350 });
    }
    const seated = (id, n) =>
      page.waitForFunction(
        ([id, n]) => {
          const v = window.mobility.getState().vehicles.find((v) => v.id === id);
          return (
            v?.occupants.length === n && v.occupants.every((o) => o.transition?.phase === "seated")
          );
        },
        [id, n],
      );
    async function boardParty(id) {
      await approach(page, id, 0);
      await page.keyboard.press("KeyF");
      await seated(id, 1);
      await approach(rider, id, 1);
      await page.getByRole("button", { name: "Ajak ikut", exact: true }).click();
      await rider.getByRole("button", { name: "Terima", exact: true }).click();
      await seated(id, 2);
      await page.bringToFront();
    }
    await approach(page, id, 0);
    await page.keyboard.press("KeyF");
    await seated(id, 1);
    console.log("Car boarded");
    await rider.goto(url + "Rider");
    await approach(rider, id, 1);
    await page.getByRole("button", { name: "Ajak ikut", exact: true }).click();
    await rider.getByRole("button", { name: "Terima", exact: true }).click();
    await seated(id, 2);
    console.log("Passenger seated");
    await page.bringToFront();
    await page.keyboard.press("KeyK");
    await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="true"]').waitFor();
    await page.keyboard.down("w");
    await page.waitForFunction(() => window.game.getState().playerPos[0] < -8000);
    await page.keyboard.up("w");
    await rider.waitForFunction(() => window.game.getState().playerPos[0] < -8000);
    await page.waitForFunction(
      (id) => window.mobility.getState().vehicles.find((v) => v.id === id)?.pose.x < -8000,
      id,
    );
    await page.waitForTimeout(1600);
    assert.equal(await page.locator(".drive-map strong").innerText(), "Bromo");
    await page.screenshot({ path: output + "/tol.png" });
    console.log("Through gate");
    if (!raptor) {
      await page.evaluate(() => window.hud.getState().setSheet("map"));
      await page.locator('[data-map-view="bromo"]').waitFor();
      await page.getByRole("button", { name: "Kawah Bromo", exact: true }).click();
      await page.screenshot({ path: output + "/map.png" });
      await page.evaluate(() => window.hud.getState().setSheet(null));
      await page.locator('[data-map-view="bromo"]').waitFor({ state: "hidden" });
      await page.waitForTimeout(400);
      if (
        await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="false"]').count()
      )
        await page.keyboard.press("KeyK");
      const start = Date.now();
      await page.keyboard.down("w");
      await page.waitForFunction(() => window.game.getState().playerPos[2] < 2316, null, {
        timeout: 52000,
      });
      await page.screenshot({ path: output + "/pakis.png" });
      await page.waitForFunction(() => window.game.getState().playerPos[2] < 2292);
      const kmh = await page.evaluate((id) => Math.round(window.ridePose(id).speed * 3.6), id);
      await page.keyboard.up("w");
      const seconds = (Date.now() - start) / 1000;
      console.log("Motorway time", seconds, "at", kmh, "km/h");
      // Full throttle now reaches Pakis in about 27 s. The unit test covers cruising at 125 km/h.
      assert.equal(kmh, 180);
      assert.ok(seconds >= 25 && seconds <= 40);
    }
    // Skip the long approach, but use the production driver, seats, heartbeat and floor.
    await page.evaluate(
      (id) => window.vehicleJumps.set(id, { x: -8500, y: 850, z: -1798, speed: 0, yaw: Math.PI }),
      id,
    );
    await rider.waitForFunction(() => window.game.getState().playerPos[2] < -1780);
    console.log("Arrived at post");
    await page.waitForTimeout(1500);
    let offroad = id;
    if (raptor) {
      await page.getByText("Raptor • Lanjut tanpa sewa").waitFor();
      if (
        await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="false"]').count()
      )
        await page.keyboard.press("KeyK");
      await page.keyboard.down("w");
      await page.waitForFunction(
        (id) => window.mobility.getState().vehicles.find((v) => v.id === id)?.pose.z < -1870,
        id,
      );
      await page.keyboard.up("w");
      console.log("Ford crossed Jemplang");
    } else {
      await page.keyboard.press("KeyF");
      await seated(id, 0);
      await page.getByRole("button", { name: "Sewa jip", exact: true }).click();
      await page.getByRole("button", { name: "Patungan dengan teman" }).click();
      await page.getByRole("button", { name: "Ajak Explorer 2" }).click();
      await rider.getByRole("spinbutton").fill("50000");
      await rider.getByRole("button", { name: /Setuju ikut/ }).click();
      await page.getByRole("button", { name: /Konfirmasi.*100.000/ }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: output + "/patungan.png" });
      await page.getByRole("button", { name: /Konfirmasi.*100.000/ }).click();
      await page.waitForFunction(() =>
        window.mobility.getState().vehicles.some((v) => v.model === "bromo-jeep"),
      );
      offroad = await page.evaluate(
        () => window.mobility.getState().vehicles.find((v) => v.model === "bromo-jeep").id,
      );
      await boardParty(offroad);
      console.log("Jip boarded");
    }
    await page.evaluate((id) => {
      window.sceneTime.setWorldTime("08:10");
      window.vehicleJumps.set(id, {
        x: -4000,
        y: window.elevation(-4000, -6040),
        z: -6040,
        speed: 0,
        yaw: -1.96,
      });
    }, offroad);
    await rider.waitForFunction(() => window.game.getState().playerPos[0] > -4300);
    if (await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="false"]').count())
      await page.keyboard.press("KeyK");
    await page.keyboard.down("w");
    await page.waitForFunction((id) => {
      const p = window.mobility.getState().vehicles.find((v) => v.id === id)?.pose;
      return p && p.x < -4025 && p.z < -6040;
    }, offroad);
    await page.screenshot({ path: output + (raptor ? "/raptor.png" : "/sand.png") });
    await page.keyboard.up("w");
    await seated(offroad, 2);
    await page.evaluate(() => window.sceneTime.setWorldTime("05:55"));
    await page.evaluate(
      (offroad) =>
        window.vehicleJumps.set(offroad, { x: -5610, y: 1260, z: -9650, speed: 0, yaw: 0 }),
      offroad,
    );
    await page.waitForFunction(() => window.game.getState().playerPos[1] > 1250);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: output + "/penanjakan.png" });
    const frames = await page.evaluate(() => window.obbyQA.frames);
    await page.waitForTimeout(3000);
    const fps = ((await page.evaluate(() => window.obbyQA.frames)) - frames) / 3;
    console.log("Penanjakan FPS", fps);
    assert.ok(fps >= 30);
    await rider.waitForFunction(() => window.game.getState().playerPos[1] > 1250);
    await page.keyboard.press("KeyF");
    await seated(offroad, 0);
    await page.getByRole("button", { name: "Lihat panorama" }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: output + "/sunrise.png" });
    await page.getByRole("button", { name: "Tutup panorama" }).click();
    if (raptor) {
      await page.getByRole("button", { name: "Kembali ke Raptor" }).waitFor();
      await rider.getByRole("button", { name: "Kembali ke Raptor" }).waitFor();
      assert.equal(
        await page.evaluate(() =>
          window.mobility.getState().vehicles.some((v) => v.model === "bromo-jeep"),
        ),
        false,
      );
      console.log("Ford party reached Penanjakan without rental");
    }
    await boardParty(offroad);
    if (!raptor) {
      await page.evaluate(
        (id) => window.vehicleJumps.set(id, { x: -8525, y: 850, z: -1814, speed: 0, yaw: 0 }),
        offroad,
      );
      await rider.waitForFunction(() => window.game.getState().playerPos[2] > -1820);
      await page.waitForTimeout(1400);
      await page.waitForFunction(
        (id) => !!window.vehicleDoor(id, 0) && !!window.vehicleDoor(id, 1),
        offroad,
      );
      await page.keyboard.press("KeyF");
      await seated(offroad, 0);
      await page.getByRole("button", { name: "Kembalikan jip", exact: true }).click();
      await page.getByRole("button", { name: "Kembalikan jip di pos" }).click();
      await page.waitForFunction(
        () => !window.mobility.getState().vehicles.some((v) => v.model === "bromo-jeep"),
      );
      console.log("Jip returned");
      await boardParty(id);
    }
    await page.evaluate(
      (id) => window.vehicleJumps.set(id, { x: -8497, y: 370, z: 3360, speed: 0, yaw: 0 }),
      id,
    );
    await page.waitForFunction(
      (id) => window.mobility.getState().vehicles.find((v) => v.id === id)?.pose.z > 3350,
      id,
    );
    if (await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="false"]').count())
      await page.keyboard.press("KeyK");
    await page.keyboard.down("w");
    await page.waitForFunction(() => window.game.getState().playerPos[0] > 600);
    await page.keyboard.up("w");
    await rider.waitForFunction(() => window.game.getState().playerPos[0] > 600);
    await page.waitForFunction(
      (id) => window.mobility.getState().vehicles.find((v) => v.id === id)?.pose.x > 600,
      id,
    );
    console.log("Returned to Jakarta");
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(
      await page.evaluate(() => ({
        jumps: window.vehicleJumps?.size,
        pos: window.game?.getState().playerPos,
        text: document.body.innerText.slice(-440),
        mobility: window.mobility?.getState().error,
        rides: window.mobility
          ?.getState()
          .vehicles?.filter((v) => v.personal)
          .map((v) => [v.model, JSON.stringify(v.pose), v.occupants.length]),
      })),
    );
    await page.screenshot({ path: output + "/failure.png" });
    throw e;
  }
}
