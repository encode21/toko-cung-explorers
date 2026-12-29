import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
const round = (x) => Math.round(x * 10) / 10;
const percentile = (values, p) =>
  values.toSorted((a, b) => a - b)[Math.ceil(values.length * p) - 1];

// RSS is in KiB on macOS/Linux. Shared pages can appear in multiple processes.
async function memory(chrome, tab) {
  const { processInfo } = await chrome.send("SystemInfo.getProcessInfo");
  const ids = processInfo.filter((p) => ["renderer", "GPU"].includes(p.type));
  const { stdout } = await exec("ps", ["-o", "pid=,rss=", "-p", ids.map((p) => p.id).join(",")]);
  const rss = new Map(
    stdout
      .trim()
      .split("\n")
      .map((row) => row.trim().split(/\s+/).map(Number)),
  );
  const sum = (type) =>
    round(ids.filter((p) => p.type === type).reduce((n, p) => n + (rss.get(p.id) ?? 0), 0) / 1024);
  const heap = await tab.send("Runtime.getHeapUsage");
  return { renderer: sum("renderer"), gpu: sum("GPU"), heap: round(heap.usedSize / 1048576) };
}

export async function profileTraffic(browser, page, output) {
  const chrome = await browser.newBrowserCDPSession();
  const tab = await page.context().newCDPSession(page);
  const profile = await page.evaluate(() => {
    const gl = window.cityQA.gl.getContext();
    return {
      target: window.trafficQA.fps,
      ram: navigator.deviceMemory,
      cores: navigator.hardwareConcurrency,
      size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      renderer: gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      ),
    };
  });
  console.log(profile);
  assert.equal(profile.target, 30);
  assert.equal(profile.ram, 4);
  assert.deepEqual(profile.size, [844, 390]);
  const samples = [];
  const waitForCars = (count) =>
    page.waitForFunction((n) => window.trafficQA.ready(n), count, { timeout: 45000 });
  await waitForCars(0);
  async function measure(name, count, duration, spawn = false) {
    const readings = [];
    await page.evaluate(
      ([n, add]) => {
        window.trafficQA.begin();
        if (add) window.trafficQA.spawn(n);
      },
      [count, spawn],
    );
    const started = performance.now();
    const ready = spawn && waitForCars(count);
    do {
      readings.push({
        ms: Math.round(performance.now() - started),
        ...(await memory(chrome, tab)),
      });
      await page.waitForTimeout(
        Math.min(500, Math.max(0, duration - (performance.now() - started))),
      );
    } while (performance.now() - started < duration - 5);
    const { frames, geometries, textures } = await page.evaluate(() => window.trafficQA.end());
    assert(frames.length > 2, name + " stopped rendering");
    await ready;
    const gaps = frames.map(([gap]) => gap);
    const field = (i) => frames.map((f) => f[i]);
    const peak = (key) => Math.max(...readings.map((r) => r[key]));
    const stats = {
      name,
      count,
      frames: frames.length,
      fps: round((1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0)),
      p95: round(percentile(gaps, 0.95)),
      worst: round(Math.max(...gaps)),
      over100: gaps.filter((g) => g > 100).length,
      npcMax: Math.max(...field(3)),
      npcMedian: percentile(field(3), 0.5),
      players: Math.max(...field(4)),
      triangles: percentile(field(1), 0.5),
      calls: percentile(field(2), 0.5),
      rendererPeakMiB: peak("renderer"),
      gpuPeakMiB: peak("gpu"),
      heapPeakMiB: peak("heap"),
      geometries,
      textures,
    };
    console.log(stats);
    if (!spawn) {
      assert.equal(stats.players, 3);
      assert.equal(stats.npcMax, count);
    }
    samples.push({ stats, readings, frames });
  }
  await page.waitForTimeout(1500);
  await measure("players", 0, 12000);
  const counts = process.env.QA_TRAFFIC === "burst" ? [15] : [6, 12, 15];
  for (const count of counts) {
    await measure("first-" + count, count, 3000, true);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: output + "/" + count + "-npc.png" });
    await measure("steady-" + count, count, 12000);
  }
  await page.waitForTimeout(1000);
  await measure("repeat", 15, 12000);
  await page.evaluate(() => window.trafficQA.spawn(0));
  await waitForCars(0);
  await page.waitForTimeout(65000);
  await measure("return", 0, 12000);
  return {
    profile,
    chrome: browser.version(),
    frameColumns: ["gapMs", "triangles", "calls", "npcBodies", "playerBodies"],
    samples,
  };
}
