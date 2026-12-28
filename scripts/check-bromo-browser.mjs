// Run through the existing isolated multiplayer/SQLite harness with --bromo.
import assert from "node:assert/strict";

async function openTripMenu(p) {
  const trigger = p.locator(".bromo-trip").getByRole("button", { name: "Menu", exact: true });
  await trigger.waitFor();
  if ((await trigger.getAttribute("aria-expanded")) === "false") await trigger.tap();
  return p.getByRole("navigation", { name: "Menu Bromo" });
}

async function checkLandmark(page) {
  const fits = await page.locator(".bromo-location[data-walking]").evaluate((place) => {
    const box = place.getBoundingClientRect();
    const profile = document.querySelector(".mmo-player-cluster").getBoundingClientRect();
    const menu = document.querySelector(".bromo-trip > button").getBoundingClientRect();
    const shortcuts = document.querySelector(".mmo-side-menu-right").getBoundingClientRect();
    const clock = document.querySelector(".hud-weather-clock").getBoundingClientRect();
    return (
      box.left > profile.right &&
      box.right < clock.left &&
      box.bottom <= menu.top &&
      Math.abs(menu.top - shortcuts.top) <= 1 &&
      Math.abs(menu.right - shortcuts.left) <= 1 &&
      place.scrollHeight <= place.clientHeight
    );
  });
  assert.ok(fits, "Centre the landmark above Menu and align Menu with the right shortcuts");
}

export async function checkTrip(context, port, output) {
  const page = await context.newPage(),
    rider = await context.newPage();
  const errors = [];
  const toll = process.argv.includes("--toll");
  const camping = process.argv.includes("--camping");
  const url =
    "http://127.0.0.1:" +
    port +
    "/?world&vehicles&mobility&bromo&" +
    (toll ? "toll&" : "") +
    (camping ? "camping&" : "") +
    "name=";
  for (const p of [page, rider]) {
    if (toll)
      await p.addInitScript(() => {
        window.crossings = [];
        new MutationObserver(() => {
          const to = document.querySelector(".toll-destination strong")?.textContent;
          if (to && to !== window.crossings.at(-1)) window.crossings.push(to);
        }).observe(document, { childList: true, subtree: true });
      });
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
    if (camping) {
      const init = await page.request.post("http://127.0.0.1:" + port + "/mobility-api/qa/bromo", {
        data: { camping: true },
      });
      assert.ok(init.ok(), await init.text());
    }
    await page.goto(url + "Driver");
    await page.waitForFunction(
      () => window.obbyQA?.ready && window.mobility?.getState().vehicles?.length,
    );
    if (camping) {
      await checkCamping(page, rider, url, output);
      assert.deepEqual(errors, []);
      console.log("PASS: camping, rental, shared furniture, countdown and moving camp");
      return;
    }
    const raptor = process.argv.includes("--raptor");
    const jemplang = process.argv.includes("--jemplang");
    async function checkSelfie(name) {
      await rider.bringToFront();
      const button = rider.getByRole("button", { name: "Selfie penumpang" });
      await button.click();
      const shutter = rider.locator(".photo-shutter:enabled");
      await shutter.waitFor();
      await rider.screenshot({ path: output + "/selfie-" + name + ".png" });
      assert.ok(
        await rider.evaluate(() => {
          const player = window.three.scene.getObjectByName("Player");
          return player && !player.getObjectByName("SelfieStick");
        }),
      );
      await page.bringToFront();
      await page.waitForFunction(() => window.three.scene.getObjectByName("SelfieStick")?.visible);
      await page.screenshot({ path: output + "/tongsis-" + name + ".png" });
      await rider.bringToFront();
      await shutter.click();
      await rider.locator("[data-photo-frame] img").waitFor();
      await rider.getByRole("button", { name: "Tutup kamera" }).click();
      await button.waitFor();
      await page.bringToFront();
      await page.waitForFunction(() => !window.three.scene.getObjectByName("SelfieStick"));
    }
    async function checkButtonSize(buttons) {
      const sizes = await buttons.evaluateAll((items) =>
        items.map((b) => [b.offsetWidth, b.offsetHeight]),
      );
      assert.ok(sizes.length > 0 && sizes[0].every((size) => size >= 44));
      for (const size of sizes) assert.deepEqual(size, sizes[0]);
    }
    const riderViewportReady = () =>
      rider.waitForFunction(() => {
        const viewport = document.querySelector(".world-viewport").getBoundingClientRect();
        return (
          Math.abs(viewport.width - innerWidth) < 1 && Math.abs(viewport.height - innerHeight) < 1
        );
      });
    async function checkBar(p, name) {
      const fits = await p.locator(".bromo-trip").evaluate((bar) => {
        const box = bar.getBoundingClientRect();
        const left = document.querySelector(".mmo-player-cluster").getBoundingClientRect();
        const right = document.querySelector(".mmo-utilities").getBoundingClientRect();
        const clear = (r) => box.top >= r.bottom || box.right <= r.left || box.left >= r.right;
        return box.bottom <= innerHeight / 2 && clear(left) && clear(right);
      });
      await p.screenshot({ path: output + "/" + name + ".png" });
      assert.ok(fits, "Trip controls must fit between profile and map: " + name);
      await checkButtonSize(p.locator(".bromo-trip > button"));
      if (await p.locator(".bromo-trip.hud-actions").count()) {
        await checkLandmark(p);
        const menu = await openTripMenu(p);
        await checkButtonSize(menu.locator("button:not(.bromo-home)"));
        const home = await menu.locator(".bromo-home").boundingBox();
        assert.ok(home.height >= 48 && home.width >= 44);
        await menu.getByRole("button", { name: "Pulang ke Jakarta" }).click({ trial: true });
        const box = await menu.boundingBox();
        const { width, height } = p.viewportSize();
        assert.ok(box.x > 0 && box.x + box.width < width && box.y + box.height < height);
        if (name === "hud-puncak") {
          assert.equal(await menu.getByRole("button").count(), 4);
        }
        await p.screenshot({ path: output + "/" + name + "-menu.png" });
        await p.keyboard.press("Escape");
        await menu.waitFor({ state: "hidden" });
        if (name === "hud-puncak") await p.locator(".bromo-meal").click({ trial: true });
      } else {
        await p.getByRole("button", { name: "Pulang ke Jakarta" }).click({ trial: true });
      }
    }
    let { vehicle: id } = await page.evaluate(
      (options) =>
        fetch("/mobility-api/qa/bromo", { method: "POST", body: JSON.stringify(options) }).then(
          (r) => r.json(),
        ),
      { raptor, blocked: toll },
    );
    // The fixture has no wallet for tolls, so mark the booth as paid.
    const source = (file) => "/@fs" + new URL("../src/game/" + file, import.meta.url).pathname;
    const payToll = (booth) =>
      page.evaluate(
        async ([path, paid]) => (await import(path)).useToll.setState({ paid }),
        [source("bromo/toll.ts"), booth],
      );
    // Chrome draws no frames for a tab behind another one.
    const riderSees = async (check) => {
      await rider.bringToFront();
      await rider.waitForFunction(check);
      await page.bringToFront();
    };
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
    /** Hold to talk inside the jeep: rider beside the emote button, driver beside the horn. */
    async function checkVoice() {
      const hold = async (p, other, name, shot) => {
        const mic = p.locator("[data-voice-talk]");
        await p.bringToFront();
        for (const [width, height] of [
          [568, 320],
          [844, 390],
        ]) {
          await p.setViewportSize({ width, height });
          if (p === rider) await mic.click({ trial: true });
          await p.waitForTimeout(250);
          await p.screenshot({ path: `${output}/${shot}-${width}.png` });
          const box = await mic.boundingBox();
          assert.ok(box.width >= 40 && box.x > 0 && box.y + box.height <= height, "Mic fits");
        }
        const box = await mic.boundingBox();
        // A real touch: while driving it goes through the shared steering surface.
        const input = await context.newCDPSession(p);
        const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
        await p.getByText("Kamu bicara").waitFor();
        await p.screenshot({ path: `${output}/${shot}-tahan.png` });
        await other.bringToFront();
        await other.getByText(name + " bicara").waitFor();
        await other.screenshot({ path: `${output}/${shot}-dengar.png` });
        await p.bringToFront();
        await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await p.waitForTimeout(300);
        await other.bringToFront();
        await other.getByText("Voice · 1").waitFor();
      };
      await hold(rider, page, "Explorer 2", "voice-penumpang");
      await hold(page, rider, "Explorer 1", "voice-sopir");
      // A quick tap never leaves the microphone open.
      await page.bringToFront();
      await page.keyboard.down("KeyT");
      await page.keyboard.up("KeyT");
      await page.waitForTimeout(400);
      assert.equal(
        await page.evaluate(() => window.qaVoice.localParticipant.isMicrophoneEnabled),
        false,
      );
      await rider.bringToFront();
      await rider.locator(".voice-status").click();
      await rider.getByRole("button", { name: "Bisukan" }).click();
      await rider.screenshot({ path: output + "/voice-panel.png" });
      assert.equal(
        await rider.evaluate(() => [...window.qaVoice.remoteParticipants.values()][0].subscribed),
        false,
      );
      await rider.getByRole("button", { name: "Dengarkan" }).click();
      await rider.getByRole("button", { name: "Laporkan" }).click();
      await rider.getByRole("button", { name: "Dilaporkan" }).waitFor();
      await rider.keyboard.press("Escape");
      await page.bringToFront();
    }
    /** The renter pays alone, then picks up the other player out on the sand. */
    async function checkGuest() {
      await page.getByRole("button", { name: "Saya bayar penuh" }).click();
      await page.getByRole("button", { name: /Konfirmasi.*150.000/ }).click();
      const jeep = await (
        await page.waitForFunction(
          () => window.mobility.getState().vehicles.find((v) => v.model === "bromo-jeep")?.id,
        )
      ).jsonValue();
      await approach(page, jeep, 0);
      await page.keyboard.press("KeyF");
      await page.getByRole("button", { name: "Sopir", exact: true }).click();
      await seated(jeep, 1);
      await page.evaluate(
        (id) => window.vehicleJumps.set(id, { x: -8500, y: 850, z: -1900, speed: 0, yaw: Math.PI }),
        jeep,
      );
      await page.waitForFunction(
        (id) => window.mobility.getState().vehicles.find((v) => v.id === id)?.pose.z < -1880,
        jeep,
      );
      await approach(rider, jeep, 1);
      await page.evaluate(() => window.hud.getState().setSheet("map"));
      await page.getByRole("img", { name: "Pemain: Rider" }).waitFor();
      await page.waitForTimeout(400);
      await page.screenshot({ path: output + "/peta-pemain.png" });
      await page.evaluate(() => window.hud.getState().setSheet(null));
      const invite = page.getByRole("button", { name: "Ajak ikut", exact: true });
      await invite.waitFor();
      await page.screenshot({ path: output + "/tamu-ajak.png" });
      await invite.click();
      await rider.bringToFront();
      await rider.getByText("Naik jip? Gratis").waitFor();
      await rider.screenshot({ path: output + "/tamu-undangan.png" });
      await rider.getByRole("button", { name: "Terima", exact: true }).click();
      await page.bringToFront();
      await seated(jeep, 2);
      await checkVoice();
      await rider.bringToFront();
      await rider.getByRole("button", { name: "Pindah kursi" }).click();
      const wheel = rider.getByRole("button", { name: /^Sopir/ });
      await wheel.waitFor();
      await rider.screenshot({ path: output + "/tamu-kursi.png" });
      await page.bringToFront();
      await page.keyboard.press("KeyF");
      await seated(jeep, 1);
      await rider.bringToFront();
      await rider.getByRole("button", { name: "Sopir", exact: true }).waitFor();
      assert.ok(await wheel.isDisabled(), "Guests never drive");
      await rider.getByRole("button", { name: "Belakang kanan (berdiri)", exact: true }).click();
      await rider.waitForFunction(
        (id) =>
          window.mobility.getState().vehicles.find((v) => v.id === id)?.occupants[0]?.seat === 5,
        jeep,
      );
      await rider.getByRole("button", { name: "Pulang ke Jakarta" }).click();
      await rider.getByText(/Kamu ikut sebagai tamu/).waitFor();
      await rider.screenshot({ path: output + "/tamu-pulang.png" });
    }
    async function boardParty(id, checkSeats = false) {
      await approach(page, id, 0);
      await page.keyboard.press("KeyF");
      // Everyone on a rental picks a seat. The second rider stands at the back of the open jeep.
      const jeep = page.getByRole("button", { name: "Sopir", exact: true });
      const rental = await page.evaluate(
        (id) =>
          window.mobility.getState().vehicles.find((v) => v.id === id)?.model === "bromo-jeep",
        id,
      );
      if (rental) {
        await jeep.waitFor();
        await page.screenshot({ path: output + "/kursi.png" });
        await jeep.click();
      }
      await seated(id, 1);
      if (rental) {
        await approach(rider, id, 4);
        await rider.keyboard.press("KeyF");
        await rider.getByRole("button", { name: "Belakang kiri (berdiri)", exact: true }).click();
        await seated(id, 2);
        if (checkSeats) {
          await checkSelfie("jip");
          await rider.bringToFront();
          await rider.locator(".vehicle-passenger").waitFor();
          const input = await context.newCDPSession(rider);
          for (const [width, height] of [
            [1366, 768],
            [568, 320],
            [844, 390],
          ]) {
            const touch = width < 1000;
            await input.send("Emulation.setTouchEmulationEnabled", { enabled: touch });
            await rider.setViewportSize({ width, height });
            await rider.locator(`.mmo-hud[data-touch="${touch}"]`).waitFor();
            await riderViewportReady();
            await checkBar(rider, "penumpang-" + width);
            if (touch) {
              await rider
                .getByRole("button", { name: "Pilih checkpoint Bromo" })
                .click({ trial: true });
            }
            await rider.getByRole("button", { name: "Pindah kursi" }).click();
            const panel = rider.getByRole("dialog", { name: "Pilih kursi jip" });
            await panel.getByText("Kamu").waitFor();
            await rider.screenshot({ path: output + "/kursi-" + width + ".png" });
            const box = await panel.boundingBox();
            assert.ok(box.x > width / 2 && box.y >= 0 && box.y + box.height <= height);
            await checkButtonSize(panel.locator(".bromo-seats button"));
            await rider
              .getByRole("button", { name: "Tengah kanan", exact: true })
              .click({ trial: true });
            await rider.keyboard.press("Escape");
          }
        }
        await page.bringToFront();
        return;
      }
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
    if (!toll && !raptor && !jemplang) {
      // Measure the MPV's 180 km/h run on a clear road. NPCs queue at 18 km/h
      // in the same Pakis lane. The two-way --toll check keeps normal traffic.
      for (const p of [page, rider])
        await p.evaluate(async (path) => {
          (await import(path)).tollCars.length = 0;
        }, source("bromo/toll-cars.ts"));
    }
    await page.keyboard.press("KeyK");
    await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="true"]').waitFor();
    await payToll("cawang");
    await page.keyboard.down("w");
    await page.waitForFunction(() => window.game.getState().playerPos[0] < -8000);
    await page.keyboard.up("w");
    await riderSees(() => window.game.getState().playerPos[0] < -8000);
    await page.waitForFunction(
      (id) => window.mobility.getState().vehicles.find((v) => v.id === id)?.pose.x < -8000,
      id,
    );
    await page.waitForTimeout(1600);
    assert.equal(await page.locator(".drive-map strong").innerText(), "Bromo");
    await page.screenshot({ path: output + "/tol.png" });
    console.log("Through gate");
    async function returnDrive() {
      await page.evaluate(
        (id) => window.vehicleJumps.set(id, { x: -8497, y: 370, z: 3360, speed: 0, yaw: 0 }),
        id,
      );
      await page.waitForFunction(
        (id) => window.mobility.getState().vehicles.find((v) => v.id === id)?.pose.z > 3350,
        id,
      );
      if (
        await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="false"]').count()
      )
        await page.keyboard.press("KeyK");
      await payToll("pakis");
      await page.keyboard.down("w");
      await page.waitForFunction(() => window.game.getState().playerPos[0] > 600);
      await page.keyboard.up("w");
      await riderSees(() => window.game.getState().playerPos[0] > 600);
      await page.waitForFunction(
        (id) => window.mobility.getState().vehicles.find((v) => v.id === id)?.pose.x > 600,
        id,
      );
      console.log("Returned to Jakarta");
    }
    if (toll) {
      for (const p of [page, rider]) {
        await p.locator("[data-travel-loader]").waitFor({ state: "hidden" });
        assert.deepEqual(await p.evaluate(() => window.crossings), ["Malang"]);
        const arrival = await p.evaluate((id) => {
          const vehicles = window.mobility.getState().vehicles;
          const car = vehicles.find((v) => v.id === id);
          const parked = vehicles.find((v) => v.id !== id && v.pose.x === -8503);
          return [
            car.pose.z,
            parked?.pose.z,
            car.occupants.length,
            window.game.getState().playerPos[2],
          ];
        }, id);
        assert.equal(arrival[1], 3340);
        assert.ok(arrival[0] <= arrival[1] - 8, "Free arrival ahead of the stopped car");
        assert.equal(arrival[2], 2);
        assert.ok(Math.abs(arrival[3] - arrival[0]) < 3, "Both seats use the server arrival");
      }
      await checkSelfie("tol");
      await returnDrive();
      for (const p of [page, rider]) {
        await p.locator("[data-travel-loader]").waitFor({ state: "hidden" });
        assert.deepEqual(await p.evaluate(() => window.crossings), ["Malang", "Jakarta"]);
      }
      assert.deepEqual(errors, []);
      console.log("Driver and passenger saw both tunnels");
      return;
    }
    // A phone can freeze this long while it builds the mountain. The passenger stays seated.
    await rider.bringToFront();
    await rider.evaluate(() => {
      const until = performance.now() + 10000;
      while (performance.now() < until);
    });
    await rider.waitForTimeout(3000);
    await page.bringToFront();
    await seated(id, 2);
    console.log("Passenger kept the seat through a 10 s freeze");
    if (!raptor && !jemplang) {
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
    await riderSees(() => window.game.getState().playerPos[2] < -1780);
    console.log("Arrived at post");
    await page.waitForTimeout(1500);
    let offroad = id;
    if (raptor) {
      await page.getByText("Reptil • Lanjut tanpa sewa").waitFor();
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
      await openTripMenu(page);
      const home = page.getByRole("button", { name: "Pulang ke Jakarta" });
      await home.click();
      await page.getByRole("button", { name: "Ya, kembali ke Jakarta" }).waitFor();
      await page.screenshot({ path: output + "/pulang.png" });
      await page.getByRole("button", { name: "Tetap di Bromo" }).click();
      await page.evaluate(() => window.obbyQA.place(-8526, 850.83, -1834));
      await page.waitForFunction(() => window.syncMobilityPosition(), null, { polling: 350 });
      await page.getByRole("button", { name: /Lihat menu.*Kopi Tengger/ }).click();
      await page.screenshot({ path: output + "/kopi.png" });
      await page.getByRole("button", { name: /Beli.*10.000/ }).click();
      await page.locator(".bromo-dialog").waitFor({ state: "hidden" });
      await page.locator(".bromo-trip > button").waitFor();
      await checkBar(page, "hud-pos");
      if (jemplang) {
        await page.setViewportSize({ width: 568, height: 320 });
        await checkBar(page, "hud-kecil");
        await page.setViewportSize({ width: 844, height: 390 });
      }
      await page.getByRole("button", { name: /Minum kopi/ }).waitFor();
      await openTripMenu(page);
      await page.getByRole("button", { name: "Sewa jip", exact: true }).click();
      await page.getByRole("radio", { name: /Hitam/ }).waitFor();
      assert.equal(await page.getByRole("radio").count(), 6);
      await page.screenshot({ path: output + "/sewa.png" });
      if (process.argv.includes("--guest")) {
        await checkGuest();
        assert.deepEqual(errors, []);
        console.log("PASS: an uninvolved player rides along as a guest");
        return;
      }
      await page.getByRole("button", { name: "Patungan dengan teman" }).click();
      await page.getByRole("button", { name: "Ajak Explorer 2" }).click();
      await rider.getByRole("spinbutton").fill("50000");
      await rider.getByRole("button", { name: /Setuju ikut/ }).click();
      await page.getByRole("button", { name: /Konfirmasi.*100.000/ }).waitFor();
      await page.locator(".bromo-dialog").getByText("Rp190.000", { exact: true }).waitFor();
      await page.screenshot({ path: output + "/patungan.png" });
      await page.setViewportSize({ width: 1024, height: 768 });
      await page.waitForFunction(() => window.innerWidth === 1024 && window.innerHeight === 768);
      await page.waitForTimeout(350);
      await page.screenshot({ path: output + "/patungan-tablet.png" });
      await page.setViewportSize({ width: 844, height: 390 });
      await page.getByRole("button", { name: /Konfirmasi.*100.000/ }).click();
      await page.waitForFunction(() =>
        window.mobility.getState().vehicles.some((v) => v.model === "bromo-jeep"),
      );
      offroad = await page.evaluate(
        () => window.mobility.getState().vehicles.find((v) => v.model === "bromo-jeep").id,
      );
      await boardParty(offroad, jemplang);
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
    await riderSees(() => window.game.getState().playerPos[0] > -4300);
    if (await page.locator('[data-vehicle-drive-action="ignition"][aria-pressed="false"]').count())
      await page.keyboard.press("KeyK");
    await page.keyboard.down("w");
    await page.waitForFunction((id) => {
      const p = window.mobility.getState().vehicles.find((v) => v.id === id)?.pose;
      return p && p.x < -4025 && p.z < -6040;
    }, offroad);
    await page.getByRole("button", { name: "Pulang ke Jakarta" }).click({ trial: true });
    await page.screenshot({ path: output + (raptor ? "/raptor.png" : "/sand.png") });
    if (jemplang) {
      await page.locator(".drive-actions").getByRole("button", { name: "Menu", exact: true }).tap();
      const menu = page.getByRole("navigation", { name: "Menu berkendara" });
      await menu.getByRole("button", { name: "Pengaturan" }).click({ trial: true });
      await page.keyboard.press("Escape");
      await menu.waitFor({ state: "hidden" });
    }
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
    await riderSees(() => window.game.getState().playerPos[1] > 1250);
    if (!raptor) {
      // The rental stays active when the driver gets out. Both members dismount.
      await rider.bringToFront();
      if (jemplang) {
        // The shared touch surface handles exit by hit testing, not a direct mouse click.
        await rider.setViewportSize({ width: 568, height: 320 });
        await riderViewportReady();
        const exit = await rider.locator('[data-vehicle-drive-action="exit"]').boundingBox();
        await rider.touchscreen.tap(exit.x + exit.width / 2, exit.y + exit.height / 2);
      } else await rider.keyboard.press("KeyF");
      await page.bringToFront();
      await seated(offroad, 1);
    }
    await page.keyboard.press("KeyF");
    await seated(offroad, 0);
    if (jemplang) {
      await page.setViewportSize({ width: 568, height: 320 });
      await checkBar(page, "hud-puncak");
      await page.setViewportSize({ width: 844, height: 390 });
    }
    await openTripMenu(page);
    await page.getByRole("button", { name: "Lihat panorama" }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: output + "/sunrise.png" });
    await page.getByRole("button", { name: "Tutup panorama" }).click();
    if (raptor) {
      // Both explorers can choose any checkpoint they drove past, or return to the car.
      for (const p of [page, rider]) {
        await p.bringToFront();
        await p.getByRole("button", { name: "Pilih checkpoint Bromo" }).click();
        await p.getByRole("button", { name: "Di samping Reptil" }).waitFor();
        await p.getByRole("button", { name: /^Tol Malang/ }).waitFor();
      }
      await rider.screenshot({ path: output + "/checkpoint.png" });
      await rider.getByRole("button", { name: /^Pos Jemplang/ }).click();
      await riderSees(() => Math.abs(window.game.getState().playerPos[2] + 1800) < 3);
      await page.getByRole("button", { name: /^Tol Malang/ }).click();
      await page.waitForFunction(() => window.game.getState().playerPos[2] > 3300);
      await page.waitForFunction(() => window.syncMobilityPosition(), null, { polling: 350 });
      // Left 15 km behind, the Ford can be called to the road again.
      await page.evaluate(
        async (path) => {
          const { summonVehicle } = await import(path);
          await summonVehicle("cung-raptor", "here", "cung-raptor");
        },
        "/@fs" + new URL("../src/game/garasi/store.ts", import.meta.url).pathname,
      );
      id = await page
        .waitForFunction(() => {
          const v = window.mobility.getState().vehicles.find((v) => v.mine && v.personal);
          return v && v.pose.z > 3300 && v.id;
        })
        .then((v) => v.jsonValue());
      offroad = id;
      await page.waitForTimeout(1500);
      await page.screenshot({ path: output + "/summon.png" });
      await rider.evaluate(() => window.obbyQA.place(-8500, 371.5, 3339));
      console.log("Checkpoints chosen, Ford called at the toll road");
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
      await riderSees(() => window.game.getState().playerPos[2] > -1820);
      await page.waitForTimeout(1400);
      await page.waitForFunction(
        (id) => !!window.vehicleDoor(id, 0) && !!window.vehicleDoor(id, 1),
        offroad,
      );
      await rider.bringToFront();
      await rider.keyboard.press("KeyF");
      await page.bringToFront();
      await seated(offroad, 1);
      await page.keyboard.press("KeyF");
      await seated(offroad, 0);
      await openTripMenu(page);
      await page.getByRole("button", { name: "Kembalikan jip", exact: true }).click();
      const rental = page.getByRole("dialog");
      await rental.getByRole("button", { name: "Kembalikan jip", exact: true }).click();
      await rental.getByRole("button", { name: "Ya, kembalikan" }).click();
      await page.waitForFunction(
        () => !window.mobility.getState().vehicles.some((v) => v.model === "bromo-jeep"),
      );
      console.log("Jip returned");
      if (jemplang) {
        await page.evaluate(() => window.obbyQA.place(-5610, 1260.83, -9650));
        const menu = await openTripMenu(page);
        await page.getByRole("button", { name: "Lihat panorama" }).waitFor();
        await page.locator('[data-side-action="phone"]').click();
        await menu.waitFor({ state: "hidden" });
        await page.locator('[data-phone-app="map"]').click();
        await page.getByRole("button", { name: "Buka legenda peta", exact: true }).click();
        await page.locator(".bromo-map-home").click();
        await page.getByRole("button", { name: "Ke Pos Jemplang" }).click();
        await page.getByRole("button", { name: "Ya, kembali ke Jakarta" }).click();
        await page.waitForFunction(() => Math.abs(window.game.getState().playerPos[0]) < 5);
        assert.deepEqual(errors, []);
        console.log("Returned on foot through Jemplang");
        return;
      }
      await boardParty(id);
    }
    await returnDrive();
    assert.deepEqual(errors, []);
  } catch (e) {
    await rider.screenshot({ path: output + "/failure-rider.png" }).catch(() => {});
    console.log(
      "Rider",
      await rider.evaluate(() => ({
        pos: window.game?.getState().playerPos,
        pending: window.game?.getState().pendingTeleport,
        frames: window.obbyQA?.frames,
        error: window.mobility?.getState().error,
        rides: window.mobility
          ?.getState()
          .vehicles?.filter((v) => v.personal)
          .map((v) => [
            JSON.stringify(v.pose),
            JSON.stringify(window.ridePose(v.id)),
            v.occupants.length,
          ]),
      })),
    );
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

async function checkCamping(page, rider, url, output) {
  const move = (p, x, z) =>
    p.evaluate(
      ([x, z]) => {
        window.obbyQA.place(x, window.elevation(x, z) + 0.83, z);
      },
      [x, z],
    );
  const button = (p, name) => p.getByRole("button", { name, exact: true });
  const start = async () => {
    await page.getByText("Kemah Savana", { exact: true }).first().waitFor();
    for (const width of [568, 667, 844]) {
      await page.setViewportSize({ width, height: width <= 667 ? 320 : 390 });
      await page.waitForFunction(() => {
        const canvas = window.three.gl.domElement;
        return Math.abs(canvas.width / canvas.height - innerWidth / innerHeight) < 0.02;
      });
      await checkLandmark(page);
      await page.screenshot({ path: output + "/landmark-" + width + ".png" });
    }
    await openTripMenu(page);
    await button(page, "Camping").click();
    await page.waitForFunction(() => window.three.scene.getObjectByName("CampPreview"));
    await button(page, "Putar").click();
    await button(page, "Biru Rp50.000").click();
    for (const width of [568, 667, 844]) {
      await page.setViewportSize({ width, height: width <= 667 ? 320 : 390 });
      await button(page, "Putih Rp50.000").click({ trial: true });
      await button(page, "Sewa & pasang").click({ trial: true });
      await page.screenshot({ path: output + "/preview-" + width + ".png" });
    }
    await button(page, "Batal").click();
    await openTripMenu(page);
    await button(page, "Camping").click();
    await button(page, "Biru Rp50.000").click();
    await page.waitForFunction(
      () =>
        window.three.scene
          .getObjectByName("CampPreview")
          ?.getObjectByName("Canvas")
          ?.material.color.getHexString() === "2c62a8",
    );
    await page.screenshot({ path: output + "/preview.png" });
    await button(page, "Sewa & pasang").click();
    await page.locator(".camp-editor").waitFor({ state: "hidden" });
    await page.waitForFunction(() => window.three.scene.getObjectByName("PlayerCamp"));
    await page.screenshot({ path: output + "/pitched.png" });
    return page.evaluate(() => window.mobility.getState().camping.list[0]);
  };
  await page.evaluate(() => window.sceneTime.setWorldTime("08:10"));
  const camp = await start();
  assert.equal(camp.color, "#2c62a8");
  await rider.goto(url + "Rider");
  await rider.waitForFunction(
    () => window.obbyQA?.ready && window.mobility?.getState().vehicles?.length,
  );
  const sin = Math.sin(camp.yaw),
    cos = Math.cos(camp.yaw);
  await move(rider, camp.x + sin * 4.25 - cos * 2.4, camp.z + cos * 4.25 + sin * 2.4);
  await rider.waitForFunction(() => window.contextActionIds().some((id) => id.endsWith("-left")));
  await rider.keyboard.press("KeyF");
  await rider.waitForFunction(() => window.game.getState().sittingBenchId?.endsWith("-left"));
  await rider.waitForTimeout(500);
  await rider.screenshot({ path: output + "/chair.png" });
  await rider.keyboard.press("KeyF");
  await rider.waitForFunction(
    () => !window.game.getState().sitting && !window.mobility.getState().camping.list[0].using,
  );
  await move(rider, camp.x + sin * 2, camp.z + cos * 2);
  await rider.waitForFunction(() => window.contextActionIds().some((id) => id.endsWith("-bed")));
  await rider.keyboard.press("KeyF");
  await rider.waitForFunction(() => window.game.getState().sittingBenchId?.endsWith("-bed"));
  await rider.screenshot({ path: output + "/bed.png" });
  await page.bringToFront();
  await page.waitForFunction(() =>
    window.mobility.getState().camping?.list[0]?.occupied.includes("bed"),
  );
  await openTripMenu(page);
  await button(page, "Bongkar Kemah").click();
  await page.locator(".camp-notice").waitFor();
  await rider.bringToFront();
  await rider.locator(".camp-notice").waitFor();
  await rider.screenshot({ path: output + "/closing.png" });
  await rider.waitForFunction(
    () => !window.game.getState().sitting && window.mobility.getState().camping?.list.length === 0,
  );
  await page.bringToFront();
  await move(page, -3600, -2420);
  await page.evaluate(() => window.sceneTime.setWorldTime("19:00"));
  await openTripMenu(page);
  await button(page, "Camping").click();
  await button(page, "Biru disewa").click();
  await button(page, "Pasang").click();
  await page.locator(".camp-editor").waitFor({ state: "hidden" });
  await page.waitForFunction(() => window.three.scene.getObjectByName("PlayerCamp"));
  await page.waitForTimeout(450);
  await page.screenshot({ path: output + "/night.png" });
  await page.evaluate(() => {
    const c = window.mobility.getState().camping.list[0];
    const y = window.elevation(c.x, c.z);
    window.obbyQA.bridgeOverview = {
      eye: [c.x - 3.5, y + 2.4, c.z + 8.6],
      target: [c.x + 0.6, y + 0.9, c.z + 2],
    };
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: output + "/camp-detail.png" });
  await openTripMenu(page);
  await button(page, "Bongkar Kemah").click();
  await openTripMenu(page);
  await button(page, "Camping").waitFor();
}
