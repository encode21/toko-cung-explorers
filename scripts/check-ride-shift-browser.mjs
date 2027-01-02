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
  "./ride-starter": await compile("ride-starter"),
  "./gtr-engine": (await compile("gtr-engine")).replace(
    "./gtr-recording",
    moduleUrl(await compile("gtr-recording")),
  ),
  "./turbo-engine": await compile("turbo-engine"),
  "./raptor-engine": await compile("raptor-engine"),
  "../vehicles/performance.ts": await compile("../vehicles/performance"),
  "./audio-context": "export const getAudioContext = () => globalThis.probe.ctx;",
  "./audio-manager": `export const audioBus = () => globalThis.probe.ctx.destination;
    export const useAudioSettings = { getState: () => ({vehicle: 1}) };
    export const worldAudioAudible = () => globalThis.probe.audible;`,
  "./sound-palette": "export const sharedNoise = () => globalThis.probe.noise;",
  "./transport-sounds": `export const transportSample = clip => {
    if (clip === "car-start") { globalThis.probe.starts++; return globalThis.probe.starter; }
  };`,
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
  const acoustics = (await compile("world-acoustics")).replace(/^import .*;$/gm, "");
  const nearbyUrl = moduleUrl(
    (await compile("nearby-engines")).replace(/from "([^"]+)"/g, (_, path) => {
      if (path === "./ride-engine") return `from "${engineUrl}"`;
      return `from "${moduleUrl(path === "./world-acoustics" ? acoustics : imports[path])}"`;
    }),
  );
  const levels = await page.evaluate(async (url) => {
    const { createNearbyEngines } = await import(url);
    async function measure(x, kind = "car", inside = false, muted = false) {
      const ctx = new OfflineAudioContext(2, 12000, 24000);
      const sample = ctx.createBuffer(1, 24000, 24000);
      sample.getChannelData(0).forEach((_, i, data) => {
        data[i] = Math.sin(i * 0.05);
      });
      globalThis.probe = {
        ctx,
        audible: true,
        layers: [0, 1].map((rev) => ({ rev, buffer: sample })),
      };
      const engines = createNearbyEngines();
      const box = { kind, gear: 0, rpm: 0.8, load: 0, lift: 0, upshiftAge: Infinity };
      const ride = { id: "peer", model: kind, pose: { x, y: 0, z: 0, speed: 0 }, rpm: 0.8, box };
      if (engines.due(0)) engines.update([ride], [0, 0, 0], [1, 0, 0], inside);
      if (muted) {
        globalThis.probe.audible = false;
        engines.due(0.1);
      }
      const audio = await ctx.startRendering();
      engines.stop();
      return [0, 1].map((ch) => Math.max(...audio.getChannelData(ch).subarray(9600)));
    }
    return Promise.all([
      measure(-4),
      measure(4),
      measure(35),
      measure(61),
      measure(4, "electric"),
      measure(4, "car", true),
      measure(4, "car", false, true),
    ]);
  }, nearbyUrl);
  const [left, right, far, outside, electric, indoors, muted] = levels;
  assert(
    left[0] > 0.01 && left[1] < left[0] * 0.01 && right[1] > 0.01 && right[0] < right[1] * 0.01,
  );
  assert(far[1] > 0 && far[1] < right[1] && indoors[1] < right[1]);
  for (const silent of [outside, electric, muted]) assert.deepEqual(silent, [0, 0]);
  console.log(
    "PASS: nearby engines pan, fade with distance and walls, and silence on mute or exit.",
  );
  const results = await page.evaluate(async (url) => {
    const { cueRideStarter, updateRideAudio } = await import(url);
    const results = [];
    for (const mode of [
      "driving",
      "exit",
      "mute",
      "change-car",
      "downshift",
      "tires",
      "reverse",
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
        throttle: mode === "reverse" ? -1 : 1,
        brake: false,
      };
      if (mode === "electric") cueRideStarter(state.id);
      updateRideAudio(state, 0.02);
      const frames = [];
      for (let frame = 1; frame < 200; frame++) {
        frames.push(
          ctx.suspend(frame * 0.02).then(() => {
            if (tires) {
              state.speed = frame < 130 ? 19 : 0;
              state.brake = frame >= 90 && frame < 130;
              state.slip = state.brake ? 1 : frame >= 25 && frame < 70 ? 0.15 : 0;
            } else if (mode === "reverse") {
              state.speed = -Math.min(6, frame * 0.09);
              if (frame === 180) globalThis.probe.audible = false;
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
      if (tires || mode === "reverse") {
        const rms = (a, b) => {
          const data = rendered.getChannelData(0).subarray(a * 24000, b * 24000);
          return Math.sqrt(data.reduce((sum, sample) => sum + sample * sample, 0) / data.length);
        };
        if (mode === "reverse") {
          const held = Array.from({ length: 14 }, (_, i) => rms(2 + i / 10, 2.1 + i / 10));
          results.push({
            mode,
            peak,
            starts: globalThis.probe.starts,
            cues,
            held,
            tail: rms(3.7, 3.95),
          });
          continue;
        }
        results.push({
          mode,
          peak,
          starts: globalThis.probe.starts,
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
    assert.equal(result.starts, 0, "creating a voice without an ignition request must not crank");
    if (result.mode === "reverse") {
      assert.equal(result.cues.length, 0);
      const low = Math.min(...result.held);
      assert(
        low > 0.01 && Math.max(...result.held) < low * 1.2,
        "continuous reverse without surges",
      );
      assert(result.peak < 1 && result.tail === 0, "reverse stops on mute");
      console.log("PASS: one sustained reverse tone with no shift cue, surges or tail on mute.");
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
  // Test the actual banks on one page so a shared cache cannot silently swap cars.
  const { vehiclePerformance } = await import(moduleUrl(imports["../vehicles/performance.ts"]));
  for (const [model, file, revLimit, shifts, duration, starterOffset] of [
    ["sport-bike", "trail-mx.wav", 0.86, 3, 10],
    ["cung-eclipse", "ducati-v4r.wav", 0.9, 5, 10],
    ["cung-velocity", "mclaren-spider.wav?v=720s-rev", 0.82, 6, 11.64],
    ["cung-supra", "toyota-supra-mk4.wav?v=jz-revo", 0.9, 5, 13.08],
    ["cung-eclipse-gsx", "mitsubishi-eclipse-gsx.wav", 0.92, 4, 13.54, 11.64],
    ["cung-nsx", "honda-nsx-r.wav", 0.92, 4, 13.4, 11.64],
    ["cung-rx7", "mazda-rx7.wav?v=rotary-idle-2", 0.92, 4, 13.67, 11.64],
    ["cung-m4-csl", "bmw-m4-csl.wav", 0.84, 7, 15.97, 11.57],
  ]) {
    const bank = await readFile(
      new URL("../public/assets/audio/engine/" + file.split("?")[0], import.meta.url),
    );
    const race = await page.evaluate(
      async ({ url, sample, model }) => {
        const { updateRideAudio, preloadRideAudio } = await import(url);
        const ctx = new OfflineAudioContext(1, 48000 * 4, 48000);
        const silence = ctx.createBuffer(1, 48000, 48000);
        const stock = ctx.createBuffer(1, 48000, 48000);
        const createSource = ctx.createBufferSource.bind(ctx);
        let stockLoops = 0;
        ctx.createBufferSource = () => {
          const source = createSource();
          const start = source.start.bind(source);
          source.start = (...args) => {
            if (source.buffer === stock) stockLoops++;
            start(...args);
          };
          return source;
        };
        globalThis.probe = {
          ctx,
          noise: silence,
          audible: true,
          starts: 0,
          layers: [0, 1].map((rev) => ({ rev, buffer: stock })),
        };
        const requests = [];
        const decoded = Promise.withResolvers();
        const decode = ctx.decodeAudioData.bind(ctx);
        ctx.decodeAudioData = async (bytes) => {
          const value = await decode(bytes);
          decoded.resolve(value);
          return value;
        };
        globalThis.fetch = async (path) => {
          requests.push(path);
          return new Response(Uint8Array.from(atob(sample), (c) => c.charCodeAt(0)));
        };
        const tick = (model, speed = 52) =>
          updateRideAudio(
            {
              id: model,
              model,
              kind: model === "cung-eclipse" || model === "sport-bike" ? "sporty" : "sport-car",
              speed,
              throttle: 1,
              brake: false,
            },
            0.02,
          );
        preloadRideAudio("sedan");
        tick("sedan");
        const before = requests.length;
        preloadRideAudio(model);
        const boarding = requests.length;
        tick(model, 0);
        updateRideAudio(null, 0);
        const recording = await Promise.race([
          decoded.promise,
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error(model + " sample did not decode")), 5000),
          ),
        ]);
        // Count distinct pressure pulses in the decoded tail, not just scheduled starts.
        // The NSX-R, RX-7 and M4 store their starters here instead of a flutter recording.
        const tail = recording
          .getChannelData(0)
          .subarray(Math.round(11.64 * ctx.sampleRate), Math.round(12.3 * ctx.sampleRate));
        const block = Math.round(ctx.sampleRate / 100);
        let pulses = 0;
        let quiet = true;
        for (let i = 0; i + block <= tail.length; i += block) {
          const slice = tail.subarray(i, i + block);
          const rms = Math.sqrt(slice.reduce((sum, x) => sum + x * x, 0) / block);
          // The last three pulses after the short cut are progressively softer.
          const threshold = i < 0.39 * ctx.sampleRate ? 0.05 : 0.018;
          if (quiet && rms > threshold) {
            pulses++;
            quiet = false;
          } else if (rms < 0.45 * threshold) quiet = true;
        }
        const frames = [];
        for (let i = 1; i < 200; i++) {
          frames.push(
            ctx.suspend(i / 50).then(() => {
              globalThis.probe.audible = i < 125 || i >= 150;
              if (i >= 175) updateRideAudio(null, 0);
              else if (i >= 25 && i < 75) tick(model, i < 50 ? 0 : 3);
              else if (i >= 75) tick(i < 100 ? "sedan" : model);
              void ctx.resume();
            }),
          );
        }
        const rendered = await ctx.startRendering();
        await Promise.all(frames);
        const signal = rendered.getChannelData(0);
        const launch = signal.subarray(0.52 * ctx.sampleRate, 0.56 * ctx.sampleRate);
        const levels = Array.from({ length: 8 }, (_, i) => {
          const part = signal.subarray(i * 24000 + 3000, (i + 1) * 24000 - 3000);
          return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length);
        });
        return {
          requests,
          before,
          boarding,
          starts: globalThis.probe.starts,
          stockLoops,
          launchPeak: launch.reduce((max, x) => Math.max(max, Math.abs(x)), 0),
          duration: recording.duration,
          pulses,
          levels,
          peak: signal.reduce((max, x) => Math.max(max, Math.abs(x)), 0),
        };
      },
      { url: engineUrl, model, sample: bank.toString("base64") },
    );
    assert.equal(race.before, 0);
    assert.equal(race.boarding, 1, "preload when boarding " + model);
    assert.equal(race.starts, 0, "no generic starter on a cold or warm launch");
    assert.equal(race.stockLoops, 4, "only the two other sports car mounts use stock layers");
    assert(race.launchPeak > 0.02, "recording audible 20–60 ms after first gas at zero speed");
    assert.deepEqual(race.requests, ["/assets/audio/engine/" + file]);
    assert(Math.abs(race.duration - duration) < 0.001, "complete engine bank");
    if (starterOffset === undefined)
      assert.equal(race.pulses, model === "cung-supra" ? 6 : 0, "distinct turbo pulses");
    assert(race.peak < 1);
    assert.deepEqual(
      race.levels.map((level) => level > 0.01),
      [false, true, true, false, true, false, true, false],
    );
    if (starterOffset !== undefined) {
      const ignition = await page.evaluate(
        async ({ url, model, seconds }) => {
          const { cueRideStarter, updateRideAudio } = await import(url);
          const ctx = new OfflineAudioContext(1, 48000 * seconds, 48000);
          const probe = (globalThis.probe = {
            ctx,
            audible: true,
            starts: 0,
            noise: ctx.createBuffer(1, 48000, 48000),
          });
          const shots = [];
          const create = ctx.createBufferSource.bind(ctx);
          ctx.createBufferSource = () => {
            const source = create();
            const start = source.start.bind(source);
            source.start = (...args) => {
              if (!source.loop) shots.push(args[1]);
              start(...args);
            };
            return source;
          };
          const tick = () =>
            updateRideAudio(
              { id: model, model, kind: "sport-car", speed: 0, throttle: 0, brake: false },
              0.02,
            );
          cueRideStarter(model);
          tick();
          const frames = Array.from({ length: seconds * 50 - 1 }, (_, i) =>
            ctx.suspend((i + 1) / 50).then(() => {
              tick();
              void ctx.resume();
            }),
          );
          const rendered = await ctx.startRendering();
          await Promise.all(frames);
          updateRideAudio(null, 0);
          const signal = rendered.getChannelData(0);
          const peak = (a, b) =>
            signal.subarray(a * 48000, b * 48000).reduce((max, v) => Math.max(max, Math.abs(v)), 0);
          if (model === "cung-rx7") {
            // After the starter, keep the rotary pulse but avoid identical short repeats.
            const idle = signal.subarray(3 * ctx.sampleRate);
            const correlation = (seconds) => {
              const lag = Math.round(seconds * ctx.sampleRate);
              let product = 0,
                a = 0,
                b = 0;
              for (let i = lag; i < idle.length; i++) {
                product += idle[i] * idle[i - lag];
                a += idle[i] ** 2;
                b += idle[i - lag] ** 2;
              }
              return product / Math.sqrt(a * b);
            };
            if (!(correlation(0.014) > 0.45)) throw new Error("RX-7 idle lost its rotary pulse");
            for (const lag of [1.5, 4.5]) {
              if (correlation(lag) > 0.75) throw new Error("RX-7 idle repeats every " + lag + "s");
            }
          }
          return {
            shots,
            generic: probe.starts,
            crank: peak(0, 0.6),
            idle: peak(seconds - 0.8, seconds),
          };
        },
        {
          url: engineUrl,
          model,
          seconds: model === "cung-rx7" ? 13 : Math.ceil(duration - starterOffset) + 1,
        },
      );
      assert.equal(ignition.generic, 0);
      assert.deepEqual(ignition.shots, [starterOffset], "one key turn plays the recorded ignition");
      assert(ignition.crank > 0.02 && ignition.idle > 0.01);
    }
    // Reuse the warm bank. Rev against the brake, let go, then reach top gear.
    // Mute mid-burst and rejoin before the same release event has expired.
    // Brake back to first, then lift below the threshold for afterfire.
    const speedLimit = vehiclePerformance(model).topKmh / 3.6;
    const drive = await page.evaluate(
      async ({ url, model, speedLimit }) => {
        const { updateRideAudio } = await import(url);
        const rate = 48000;
        const ctx = new OfflineAudioContext(1, 14 * rate, rate);
        let lastGear = 0,
          clicks = 0,
          parkedGear = 0,
          rev = 0,
          frame = 0;
        const probe = (globalThis.probe = {
          ctx,
          noise: ctx.createBuffer(1, rate, rate),
          get shift() {
            clicks++;
            return undefined;
          },
        });
        const shots = [],
          shifts = [],
          downshifts = [],
          releases = [];
        const create = ctx.createBufferSource.bind(ctx);
        ctx.createBufferSource = () => {
          const source = create();
          const start = source.start.bind(source);
          source.start = (when = ctx.currentTime, offset = 0, ...rest) => {
            if (!source.loop) shots.push([frame, offset, rest[0]]);
            start(when, offset, ...rest);
          };
          return source;
        };
        const tick = (i) => {
          frame = i;
          probe.audible = (i < 40 || i >= 48) && (i < 455 || i >= 465);
          const box = updateRideAudio(
            {
              id: model,
              model,
              kind: model === "cung-eclipse" || model === "sport-bike" ? "sporty" : "sport-car",
              speed:
                i < 500
                  ? speedLimit * Math.max(0, Math.min(1, (i - 100) / 310))
                  : Math.max(3, (speedLimit * (650 - i)) / 150),
              throttle: (i >= 100 && i < 450) || (i >= 650 && i < 670) ? 1 : 0,
              brake: i < 100 || (i >= 500 && i < 650),
              launchControl: i >= 10 && i < 60,
            },
            0.02,
          );
          if (i < 100) {
            parkedGear = Math.max(parkedGear, box.gear);
            rev = Math.max(rev, box.rpm);
          }
          if (box.upshiftAge === 0) shifts.push(i);
          if (box.gear < lastGear) downshifts.push(i);
          lastGear = box.gear;
          if (box.afterfire?.age === 0) releases.push([i, box.afterfire.stationary]);
        };
        tick(0);
        const frames = Array.from({ length: 699 }, (_, i) =>
          ctx.suspend((i + 1) / 50).then(() => {
            tick(i + 1);
            void ctx.resume();
          }),
        );
        const rendered = await ctx.startRendering();
        await Promise.all(frames);
        updateRideAudio(null, 0);
        const signal = rendered.getChannelData(0);
        const peak = (a, b) =>
          signal.subarray(a * rate, b * rate).reduce((v, x) => Math.max(v, Math.abs(x)), 0);
        const rms = (start, end) => {
          const part = signal.subarray(start * rate, end * rate);
          return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length);
        };
        const shiftLevels = shifts.map((frame) => {
          const at = frame / 50;
          const full = Math.max(rms(at - 0.1, at), rms(at + 0.24, at + 0.34));
          return rms(at + 0.04, at + 0.13) / full;
        });
        return {
          parkedGear,
          rev,
          clicks,
          shiftLevels,
          shifts,
          downshifts,
          releases,
          shots,
          idle: rms(1.25, 1.95),
          limiter: rms(0.65, 0.78),
          topGear: rms(8.4, 8.95),
          pulling: rms(5, 8.9),
          peak: peak(0, 14),
          muted: peak(9.2, 9.28),
          resumed: peak(9.5, 9.9),
        };
      },
      { url: engineUrl, model, speedLimit },
    );
    const played = (offset) => drive.shots.filter(([, start]) => start === offset).map(([i]) => i);
    assert.equal(drive.parkedGear, 0, "revving in place cannot shift the transmission");
    assert.equal(drive.rev, revLimit);

    assert.equal(drive.clicks, 0, "dedicated recording bypasses stock shifts");
    assert.equal(drive.shifts.length, shifts);
    assert.deepEqual(played(9.8), drive.shifts, "one shift transient per upshift");
    if (model === "cung-m4-csl") {
      assert.deepEqual(played(9.4), [10], "one rev attack, no retrigger on unmute");
      assert.deepEqual(
        played(10.8),
        [60, 450, 670],
        "lift at rest and on the road, never on shift",
      );
      assert.equal(drive.downshifts.length, shifts);
      assert.deepEqual(played(11.25), drive.downshifts, "one downshift blip per gear");
      assert(drive.limiter > 0.05 && drive.topGear > 0.05);
      assert(
        drive.shiftLevels.every((ratio) => ratio > 0.1 && ratio < 0.98),
        "smooth shift cuts",
      );
      assert(drive.peak < 1 && drive.muted < 0.0001 && drive.resumed > 0.001);
      console.log(
        "PASS: BMW M4 CSL ignition, idle, stationary limiter, eight gears, lifts and mute.",
      );
      continue;
    }
    if (model === "cung-eclipse" || model === "sport-bike") {
      assert(drive.idle > 0.01 && drive.pulling > 1.5 * drive.idle);
      // At 3 m/s only the shorter Trail gearing reaches the lift threshold on the last blip.
      assert.deepEqual(
        played(9.4),
        model === "sport-bike" ? [450, 670] : [450],
        "one overrun per loaded throttle release, none on shift",
      );
      assert(
        drive.shots.every(([, offset]) => offset < 10),
        "no turbo effects on bikes",
      );
      assert.equal(drive.downshifts.length, shifts);
      assert(drive.peak < 1 && drive.muted < 0.0001 && drive.resumed > 0.001);
      console.log(
        `PASS: ${model} idle, acceleration, shifts through ${shifts + 1} gears, overrun, mute and exit.`,
      );
      continue;
    }
    assert.deepEqual(played(9.4), [10], "one rev attack when gas joins the brake");
    assert.deepEqual(
      played(12.3),
      model === "cung-supra" ? drive.shifts : [],
      "spool on upshift only",
    );
    if (model === "cung-supra") {
      assert(
        drive.shiftLevels.every((ratio) => ratio > 0.08 && ratio < 0.9),
        "the engine dips audibly without going silent or spiking between gears",
      );
    }
    assert.deepEqual(drive.releases, [
      [60, true],
      [450, false],
    ]);
    assert.deepEqual(played(11.31), [60], "vents once with the dedicated parked sample");
    assert.deepEqual(played(10.7), [60], "high-RPM burst after revving in place");
    assert.deepEqual(played(10.4), [450], "double pop on the top-gear lift");
    assert.deepEqual(played(10), [450], "one hiss on the moving lift");
    assert.equal(drive.downshifts.length, shifts);
    const flutter = drive.shots.filter(([, start]) => start === 11.64);
    assert.deepEqual(
      played(11.64),
      model === "cung-supra" ? [60, ...drive.shifts, 450, ...drive.downshifts, 670] : [],
      "only the Supra flutters once per shift or lift, including a lift without exhaust pops",
    );
    for (const [frame, , duration] of flutter) {
      const full = frame === 60 || frame === 450;
      assert(Math.abs(duration - (full ? 0.66 : 0.39)) < 0.001, "flutter cut between pulses");
    }
    assert(
      drive.shots.every(([i]) => i < 455 || i >= 500),
      "no one-shot replay on unmute",
    );
    assert(drive.peak < 1 && drive.muted < 0.0001 && drive.resumed > 0.001);
    const custom =
      starterOffset !== undefined ? "recorded ignition" : `${race.pulses} flutter pulses`;
    console.log(
      `PASS: ${model} first gas, stationary revs, ${shifts} shifts each way, ${custom}, afterfire, mute and exit.`,
    );
  }
  // Run the GT-R on a separate context with real starter audio. Switch to a
  // silent sedan without changing ride id to catch any leaked model-specific voice.
  const starter = await readFile(
    new URL("../public/assets/audio/transport/car-start.mp3", import.meta.url),
  );
  const skyline = await readFile(
    new URL("../public/assets/audio/engine/gtr-r34.wav", import.meta.url),
  );
  // Fail once before exercising a warm start. No previously decoded bank
  // should mask a missing recording or retrigger the starter on a retry.
  for (const recorded of [false, true]) {
    const gtr = await page.evaluate(
      async ({ url, sample, bank, gtrUrl }) => {
        const { cueRideStarter, updateRideAudio, preloadRideAudio } = await import(url);
        const rate = bank ? 48000 : 24000;
        const ctx = new OfflineAudioContext(1, 7 * rate, rate);
        const noise = ctx.createBuffer(1, rate, rate);
        let seed = 42;
        noise.getChannelData(0).forEach((_, i, data) => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          data[i] = seed / 2147483648 - 1;
        });
        const silence = ctx.createBuffer(1, rate, rate);
        let stock = 0,
          clicks = 0,
          shifts = 0,
          launch = 0;
        globalThis.probe = {
          ctx,
          noise,
          starts: 0,
          starter: await ctx.decodeAudioData(
            Uint8Array.from(atob(sample), (c) => c.charCodeAt(0)).buffer,
          ),
          get layers() {
            stock++;
            return [0, 1].map((rev) => ({ rev, buffer: silence }));
          },
          get shift() {
            clicks++;
            return silence;
          },
        };
        const requests = [];
        const shots = [];
        let decoded;
        let loops = 0;
        const decode = ctx.decodeAudioData.bind(ctx);
        ctx.decodeAudioData = async (bytes) => (decoded = await decode(bytes));
        globalThis.fetch = async (path) => {
          requests.push(path);
          if (!bank) return new Response(null, { status: 404 });
          return new Response(Uint8Array.from(atob(bank), (c) => c.charCodeAt(0)));
        };
        const create = ctx.createBufferSource.bind(ctx);
        ctx.createBufferSource = () => {
          const source = create();
          const start = source.start.bind(source);
          source.start = (time = ctx.currentTime, offset = 0, ...rest) => {
            if (decoded && source.buffer === decoded) {
              if (source.loop) loops++;
              else shots.push({ time, offset });
            }
            start(time, offset, ...rest);
          };
          return source;
        };
        globalThis.probe.audible = true;
        const { preloadGtrEngine } = await import(gtrUrl);
        preloadRideAudio("sport");
        const boarding = requests.length;
        await preloadGtrEngine(ctx);
        let shiftAt, launchBox;
        const tick = (i) => {
          globalThis.probe.audible = i < 250 || i >= 267;
          if (i === 0) cueRideStarter("ride");
          if (i === 300) cueRideStarter(null, true);
          if (i >= 300 && i < 318) return updateRideAudio(null, 0.02);
          const staged = i >= 98 && i < 140;
          const box = updateRideAudio(
            {
              id: "ride",
              kind: "sport-car",
              model: i < 330 ? "sport" : "sedan",
              speed: Math.max(0, Math.min(20, (i - 140) / 5)),
              // Let off under boost shortly before mute and again before key-off.
              throttle: i >= 140 && (i < 246 || (i >= 267 && i < 295) || i >= 318) ? 1 : 0,
              brake: staged,
              launchControl: staged,
              // The shared world gearbox can be a frame behind the pedals
              // on brake release. Holding gas must not fire the turbo.
              gearbox: i === 140 ? launchBox : undefined,
            },
            0.02,
          );
          if (staged) {
            launchBox = box;
            launch = Math.max(launch, box.rpm);
          }
          if (box.upshiftAge === 0) {
            shifts++;
            shiftAt = ctx.currentTime;
          }
        };
        tick(0);
        const frames = Array.from({ length: 349 }, (_, i) =>
          ctx.suspend((i + 1) / 50).then(() => {
            tick(i + 1);
            void ctx.resume();
          }),
        );
        const audio = await ctx.startRendering();
        await Promise.all(frames);
        updateRideAudio(null, 0);
        const signal = audio.getChannelData(0);
        const rms = (a, b) => {
          const part = signal.subarray(a * rate, b * rate);
          return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length);
        };
        return {
          peak: signal.reduce((max, x) => Math.max(max, Math.abs(x)), 0),
          starts: globalThis.probe.starts,
          stock,
          clicks,
          requests,
          boarding,
          shots,
          loops,
          shiftAt,
          shifts,
          launch,
          crank: rms(0.1, 0.4),
          idle: rms(1.7, 1.9),
          pull: rms(3.5, 4.2),
          muted: rms(5.04, 5.3),
          resumed: rms(5.4, 5.8),
          tail: rms(6.01, 6.08),
          off: rms(6.26, 6.34),
          sedan: rms(6.64, 6.99),
        };
      },
      {
        url: engineUrl,
        sample: starter.toString("base64"),
        gtrUrl: moduleUrl(imports["./gtr-engine"]),
        bank: recorded ? skyline.toString("base64") : null,
      },
    );
    assert.equal(gtr.starts, 1, "unmute and joining a moving GT-R never replay the key");
    assert.equal(gtr.stock, 20, "only the last 20 frames in the sedan use stock layers");
    assert.equal(gtr.clicks, 0, "the GT-R bypasses the generic gearbox click");
    assert.equal(gtr.shifts, 1);
    assert.equal(gtr.launch, 0.58);
    assert(gtr.crank > 0.01 && gtr.idle > 0.01 && gtr.pull > 2 * gtr.idle);
    assert(gtr.peak < 1 && gtr.resumed > 0.04 && gtr.tail > 0.005);
    assert(gtr.muted === 0 && gtr.off === 0 && gtr.sedan < 0.012);
    assert.equal(gtr.boarding, 1);
    assert(gtr.requests.every((path) => path === "/assets/audio/engine/gtr-r34.wav"));
    if (recorded) {
      assert.equal(gtr.requests.length, 1, "cache the GT-R bank through an unmute and remount");
      assert(gtr.loops > 0, "recorded exhaust active");
      assert.equal(
        gtr.shots.length,
        3,
        "one upshift and two abrupt lifts, no duplicate on unmute or rejoin",
      );
      assert(gtr.shots.every(({ offset }) => offset === 6.3));
      assert.equal(gtr.shots[0].time, gtr.shiftAt);
      assert(Math.abs(gtr.shots[1].time - 4.92) < 0.01 && Math.abs(gtr.shots[2].time - 5.9) < 0.01);
    } else {
      assert.equal(gtr.loops, 0);
      assert.deepEqual(gtr.shots, []);
    }
  }
  console.log(
    "PASS: GT-R sampled exhaust, turbo timing, fallback, crank, launch, mute, key-off, headroom and vehicle switching.",
  );

  // Fail the first load before filling the shared cache. Silence the road and
  // stock clips so only the fallback oscillator or the Ford bank can be heard.
  const ford = await readFile(
    new URL("../public/assets/audio/engine/ford-raptor.wav", import.meta.url),
  );
  const fordTop = vehiclePerformance("cung-raptor").topKmh / 3.6;
  for (const recorded of [false, true]) {
    const result = await page.evaluate(
      async ({ url, raptorUrl, sample, bank, fordTop }) => {
        const { cueRideStarter, preloadRideAudio, updateRideAudio } = await import(url);
        const { preloadRaptorEngine } = await import(raptorUrl);
        const rate = 44100;
        const seconds = bank ? 13 : 1;
        const ctx = new OfflineAudioContext(1, rate * seconds, rate);
        const bytes = (data) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
        const stock = ctx.createBuffer(1, rate, rate);
        let clicks = 0;
        const probe = (globalThis.probe = {
          ctx,
          audible: true,
          starts: 0,
          noise: ctx.createBuffer(1, rate, rate),
          starter: await ctx.decodeAudioData(bytes(sample).buffer),
          layers: [0, 1].map((rev) => ({ rev, buffer: stock })),
          get shift() {
            clicks++;
            return undefined;
          },
        });
        const requests = [];
        globalThis.fetch = async (path) => {
          requests.push(path);
          return bank ? new Response(bytes(bank)) : new Response(null, { status: 404 });
        };
        let decoded;
        const decode = ctx.decodeAudioData.bind(ctx);
        ctx.decodeAudioData = async (data) => (decoded = await decode(data));
        preloadRideAudio("cung-raptor");
        const boarding = requests.length;
        await preloadRaptorEngine(ctx);

        let frame = 0;
        const loops = new Set();
        let stockAt, crankRate;
        const shifts = [],
          shots = [];
        const create = ctx.createBufferSource.bind(ctx);
        ctx.createBufferSource = () => {
          const source = create();
          const start = source.start.bind(source);
          source.start = (when = ctx.currentTime, offset = 0, ...rest) => {
            if (source.buffer === stock) stockAt ??= frame;
            if (source.buffer === probe.starter) crankRate = source.playbackRate.value;
            if (decoded && source.buffer === decoded) {
              if (source.loop) loops.add(source.loopStart);
              else shots.push([frame, offset]);
            }
            start(when, offset, ...rest);
          };
          return source;
        };
        // Accelerate through all ten gears, then rejoin at speed after each
        // interruption. Change models without changing the vehicle ID or kind.
        const tick = (i) => {
          frame = i;
          const t = i / 50;
          if (bank && i === 0) cueRideStarter("pickup");
          probe.audible = t < 9.1 || t >= 9.5;
          if (i === 500) cueRideStarter(null, true);
          if ((t >= 10 && t < 10.5) || (t >= 11 && t < 11.5)) return updateRideAudio(null, 0.02);
          const box = updateRideAudio(
            {
              id: "pickup",
              kind: "car",
              model: t < 12 ? "cung-raptor" : "double-cabin",
              speed: fordTop * Math.min(1, Math.max(0, t - 2) / 6.5),
              throttle: t >= 2 && (t < 9 || t >= 9.5) ? 1 : 0,
              brake: false,
            },
            0.02,
          );
          if (box.upshiftAge === 0) shifts.push(i);
        };
        tick(0);
        const frames = Array.from({ length: seconds * 50 - 1 }, (_, i) =>
          ctx.suspend((i + 1) / 50).then(() => {
            tick(i + 1);
            void ctx.resume();
          }),
        );
        const rendered = await ctx.startRendering();
        await Promise.all(frames);
        updateRideAudio(null, 0);
        const signal = rendered.getChannelData(0);
        const rms = (a, b) => {
          const part = signal.subarray(a * rate, b * rate);
          return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length);
        };
        return {
          requests,
          boarding,
          stockAt,
          crankRate,
          shifts,
          shots,
          clicks,
          loops: loops.size,
          starts: probe.starts,
          peak: signal.reduce((max, x) => Math.max(max, Math.abs(x)), 0),
          idle: bank ? rms(1.8, 2) : rms(0.5, 0.9),
          pull: bank && rms(2.55, 2.95),
          resumed: bank && [9.7, 10.7, 11.7].map((t) => rms(t, t + 0.2)),
          quiet: bank && [9.3, 10.35, 11.3, 12.3].map((t) => rms(t, t + 0.1)),
        };
      },
      {
        url: engineUrl,
        raptorUrl: moduleUrl(imports["./raptor-engine"]),
        fordTop,
        sample: starter.toString("base64"),
        bank: recorded ? ford.toString("base64") : null,
      },
    );
    assert.equal(result.boarding, 1, "preload the Raptor when boarding");
    assert(result.requests.every((path) => path === "/assets/audio/engine/ford-raptor.wav"));
    assert(result.peak < 1 && result.idle > 0.001, "audible Raptor idle with headroom");
    if (!recorded) {
      assert.equal(result.stockAt, undefined, "missing Raptor bank uses procedural fallback");
      continue;
    }
    assert.equal(result.requests.length, 1, "reuse the bank after mute and remount");
    assert.equal(result.starts, 1, "only the key turn cranks the Raptor");
    const { starterProfile } = await import(moduleUrl(imports["./ride-starter"]));
    assert.equal(result.crankRate, Math.fround(starterProfile("car", "cung-raptor").rate));
    assert.notEqual(result.crankRate, Math.fround(starterProfile("car", "double-cabin").rate));
    assert(result.loops >= 7 && result.pull > result.idle, "recorded exhaust responds to gas");
    assert.equal(result.clicks, 0, "no generic shift click on the Raptor");
    assert.equal(result.shifts.length, 9);
    assert.deepEqual(
      result.shots,
      [[100, 9.2], ...result.shifts.map((frame) => [frame, 9.6]), [450, 9.76]],
      "one launch, one pulse per upshift and one lift, none on rejoin",
    );
    assert(
      result.resumed.every((rms) => rms > 0.001),
      "each moving rejoin restores the engine",
    );
    assert(
      result.quiet.every((rms) => rms < 0.0001),
      "no leaks on mute, key-off, exit or switch",
    );
    assert.equal(result.stockAt, 600, "stock layers only start on the older double-cabin");
  }
  console.log(
    "PASS: Raptor fallback, launch, nine upshifts, mute, key-off, exit and model switch.",
  );
  // With all recordings warm, tap both pedals, hold them, then release
  // the brake while keeping gas down. Only the first two lifts should vent.
  for (const model of [
    "sport",
    "cung-velocity",
    "cung-supra",
    "cung-nsx",
    "cung-rx7",
    "cung-eclipse-gsx",
    "cung-raptor",
    "cung-m4-csl",
  ]) {
    const parked = await page.evaluate(
      async ({ url, model }) => {
        const { updateRideAudio } = await import(url);
        const ctx = new OfflineAudioContext(1, 44100 * 4, 44100);
        globalThis.probe = { ctx, audible: true, noise: ctx.createBuffer(1, 44100, 44100) };
        const shots = [];
        const limiter = [];
        const create = ctx.createBufferSource.bind(ctx);
        ctx.createBufferSource = () => {
          const source = create();
          const start = source.start.bind(source);
          source.start = (when, offset, ...rest) => {
            if (!source.loop) shots.push([Math.round(ctx.currentTime * 50), offset]);
            start(when, offset, ...rest);
          };
          return source;
        };
        const tick = (i) => {
          const box = updateRideAudio(
            {
              id: model,
              model,
              kind: model === "cung-raptor" ? "car" : "sport-car",
              speed: i > 175 ? 3 : 0,
              launchControl: (i >= 5 && i < 11) || (i >= 56 && i < 90) || (i >= 140 && i < 175),
              throttle: i >= 175 ? 1 : 0,
              brake: i < 175,
            },
            0.02,
          );
          if (i < 175 && (box.load || box.gear)) throw new Error("Rev moved the transmission");
          if (model === "sport") {
            const phase = box.blowOff.limiterPhase;
            if (Number.isFinite(phase)) limiter.push([ctx.currentTime, phase, box.rpm, i]);
          }
        };
        tick(0);
        const frames = Array.from({ length: 199 }, (_, i) =>
          ctx.suspend((i + 1) / 50).then(() => {
            try {
              tick(i + 1);
            } finally {
              void ctx.resume();
            }
          }),
        );
        const signal = (await ctx.startRendering()).getChannelData(0);
        await Promise.all(frames);
        updateRideAudio(null, 0);
        return { shots, limiter, peak: signal.reduce((p, x) => Math.max(p, Math.abs(x)), 0) };
      },
      { url: engineUrl, model },
    );
    const cues = (offset) => parked.shots.filter(([, from]) => from === offset).map(([i]) => i);
    assert(parked.peak > 0.05 && parked.peak < 1, model);
    if (model === "sport") {
      assert(
        parked.limiter.every(
          ([, , rpm, i]) => rpm >= 0.57 && ((i >= 56 && i < 90) || (i >= 140 && i < 175)),
        ),
        "no two-step outside a held GT-R limiter",
      );
      // The loop starts on tick zero. These three attacks in its second
      // pass must each start a new flame, within one 20 ms update.
      for (const attack of [1.528, 1.598, 1.727]) {
        const hit = parked.limiter.find(([time]) => time >= attack);
        assert(
          hit && hit[0] - attack < 0.02 && hit[1] >= 0 && hit[1] < 0.26,
          "GT-R flame at " + attack,
        );
      }
      assert(
        parked.limiter.some(([, phase]) => phase >= 1),
        "dark gap between GT-R cuts",
      );
    }
    assert.deepEqual(cues(11.64), model === "cung-supra" ? [11, 90] : [], "no flutter on launch");
    if (model === "cung-m4-csl") {
      assert.deepEqual(cues(9.4), [5, 56, 140], "one attack per pedal press");
      assert.deepEqual(cues(10.8), [11, 90], "no M4 lift on drive-away");
    } else if (model === "cung-raptor") {
      assert.deepEqual(cues(9.2), [5, 56, 140], "three diesel barks without a fourth on launch");
      assert.deepEqual(cues(9.76), [90], "diesel overrun on a strong lift");
    } else {
      assert.deepEqual(cues(model === "sport" ? 6.3 : 11.31), [11, 90], model);
    }
  }
  console.log(
    "PASS: GT-R cuts synced to the recording, parked releases on taps and long revs, no false vent on launch.",
  );
} finally {
  await browser.close();
}
