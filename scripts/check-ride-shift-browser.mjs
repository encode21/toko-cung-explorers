// Exercise the real gearbox with Web Audio; silent engine beds isolate the shift cue.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import ts from "typescript";

const moduleUrl = (source) =>
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const compile = async (name) =>
  ts.transpileModule(
    await readFile(new URL(`../src/game/audio/${name}.ts`, import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
const layers = moduleUrl(await compile("engine-layers"));
const imports = {
  "./audio-context": "export const getAudioContext = () => globalThis.probe.ctx;",
  "./audio-manager": `export const audioBus = () => globalThis.probe.ctx.destination;
    export const worldAudioAudible = () => globalThis.probe.audible;`,
  "./sound-palette": "export const sharedNoise = () => globalThis.probe.noise;",
  "./transport-sounds": `export const playTransportSound = () => { globalThis.probe.starts++; return false; };
    export const transportSample = () => undefined;`,
  "./engine-layers": `export { layerWeights } from '${layers}';
    export const engineLayers = () => globalThis.probe.layers;
    export const shiftSample = () => globalThis.probe.shift;`,
  "./ride-engine-params": (await compile("ride-engine-params")).replace(
    "../vehicles/performance.ts",
    moduleUrl(await compile("../vehicles/performance")),
  ),
};
const engineUrl = moduleUrl(
  (await compile("ride-engine")).replace(
    /from "([^"]+)"/g,
    (_, path) => `from "${moduleUrl(imports[path])}"`,
  ),
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const results = await page.evaluate(async (url) => {
    const { updateRideAudio } = await import(url);
    const results = [];
    for (const mode of [
      "driving",
      "exit",
      "mute",
      "change-car",
      "downshift",
      "tires",
      "electric",
    ]) {
      const ctx = new OfflineAudioContext(1, 24000 * 4, 24000);
      const silence = ctx.createBuffer(1, 24000, 24000);
      const shift = ctx.createBuffer(1, 24000 * 0.8, 24000);
      shift.getChannelData(0).forEach((_, i, data) => {
        data[i] = 0.5 * Math.sin((2 * Math.PI * 700 * i) / 24000);
      });
      const tires = mode === "tires";
      const noise = ctx.createBuffer(1, 24000, 24000);
      if (tires) {
        let seed = 42;
        noise.getChannelData(0).forEach((_, i, samples) => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          samples[i] = seed / 2147483648 - 1;
        });
      }
      globalThis.probe = {
        ctx,
        noise,
        shift,
        audible: true,
        starts: 0,
        layers: [0, 0.33, 0.66, 1].map((rev) => ({ rev, buffer: silence })),
      };
      const cues = [];
      let motorLoops = 0;
      const createSource = ctx.createBufferSource.bind(ctx);
      ctx.createBufferSource = () => {
        const source = createSource();
        const start = source.start.bind(source);
        const stop = source.stop.bind(source);
        let cue;
        source.start = (when = ctx.currentTime, offset = 0, duration) => {
          if (source.buffer === silence) motorLoops++;
          if (source.buffer === shift) {
            cue = { start: when, end: when + (duration ?? shift.duration) };
            cues.push(cue);
          }
          start(when, offset, duration);
        };
        source.stop = (when = ctx.currentTime) => {
          if (cue) cue.end = Math.min(cue.end, when);
          stop(when);
        };
        return source;
      };
      let cancelledAt;
      const state = {
        id: "car-1",
        kind: mode === "electric" ? "electric" : "car",
        speed: tires ? 19 : 0,
        throttle: 1,
        brake: false,
      };
      updateRideAudio(state, 0.02);
      const frames = [];
      for (let frame = 1; frame < 200; frame++) {
        frames.push(
          ctx.suspend(frame * 0.02).then(() => {
            if (tires) {
              state.speed = frame < 130 ? 19 : 0;
              state.brake = frame >= 90 && frame < 130;
              state.slip = state.brake ? 1 : frame >= 25 && frame < 70 ? 0.15 : 0;
            } else state.speed = 27.7;
            if (mode !== "driving" && cues.length && cancelledAt === undefined) {
              cancelledAt = ctx.currentTime;
              if (mode === "mute") globalThis.probe.audible = false;
              if (mode === "change-car") state.id = "car-2";
            }
            if (mode === "downshift" && cancelledAt !== undefined) state.speed = 0;
            updateRideAudio(mode === "exit" && cancelledAt !== undefined ? null : state, 0.02);
            void ctx.resume();
          }),
        );
      }
      const rendered = await ctx.startRendering();
      await Promise.all(frames);
      updateRideAudio(null, 0);
      let peak = 0,
        tail = 0;
      rendered.getChannelData(0).forEach((value, i) => {
        peak = Math.max(peak, Math.abs(value));
        if (cancelledAt !== undefined && i / 24000 > cancelledAt + 0.03) tail += value ** 2;
      });
      if (tires) {
        const rms = (a, b) => {
          const data = rendered.getChannelData(0).subarray(a * 24000, b * 24000);
          return Math.sqrt(data.reduce((sum, sample) => sum + sample * sample, 0) / data.length);
        };
        results.push({
          mode,
          peak,
          roll: rms(0.2, 0.45),
          slide: rms(0.8, 1.3),
          brake: rms(2, 2.5),
          tail: rms(3.5, 3.95),
        });
      } else
        results.push({
          mode,
          cues,
          peak,
          tail,
          cancelledAt,
          starts: globalThis.probe.starts,
          motorLoops,
        });
    }
    return results;
  }, engineUrl);
  for (const result of results) {
    if (result.mode === "electric") {
      assert.equal(result.motorLoops, 0, "Air ev never starts a combustion loop");
      assert.equal(result.starts, 0, "Air ev has no starter");
      assert.equal(result.cues.length, 0, "Air ev has no shift cue");
      assert.equal(result.peak, 0, "silent without tire noise");
      continue;
    }
    if (result.mode === "tires") {
      assert(result.slide > result.roll * 2, "first visible marks are audible without braking");
      assert(result.brake > result.slide * 2, "hard braking rises above a light slide");
      assert(result.peak < 1 && result.tail < 0.001, "no clipping or lingering squeal");
      continue;
    }
    assert(result.cues.length > 0, `${result.mode}: actual upshift played`);
    assert(result.peak > 0 && result.peak <= 0.061, `${result.mode}: restrained cue gain`);
    for (const [i, cue] of result.cues.entries()) {
      assert(cue.end - cue.start <= 0.241, `${result.mode}: cue fits inside throttle lift`);
      if (i) assert(cue.start >= result.cues[i - 1].end, "consecutive shifts never overlap");
    }
    if (result.mode === "driving") assert(result.cues.length >= 3, "rapid multi-gear acceleration");
    else {
      assert(result.cues[0].end <= result.cancelledAt, `${result.mode}: active cue cancelled`);
      assert.equal(result.tail, 0, `${result.mode}: no lingering shift audio`);
    }
  }
  console.log(
    "PASS: short quiet shifts never overlap; exit, mute, vehicle changes and downshifts cancel the cue; skids and brakes rise above rolling noise and decay to silence.",
  );
} finally {
  await browser.close();
}
