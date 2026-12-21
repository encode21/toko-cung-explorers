import type { RideGearbox } from "./ride-engine-params";

// The first 10 s are common to all banks: nine seamless bands, coast,
// rev (overrun on bikes), and shift. Additional cues are specific to each recording.
const STARTS = [0, 1.5, 2.3, 2.8, 3.8, 4.8, 5.8, 6.8, 7.8] as const;
interface EngineProfile {
  url: string;
  hz: readonly number[] & { length: typeof STARTS.length };
  idleRate?: (time: number) => number;
  sweep: number;
  turbo?: { limit: number; rise: number; delay: number; abruptShift?: boolean };
  coast: number;
  coastHz?: number;
  limiter?: { start: number; end: number; releaseEnd: number };
  downshift?: { offset: number; end: number };
  starter?: { offset: number; end: number };
  flutter?: { shortEnd: number; end: number; spoolEnd: number };
}
export const spider = multiBandEngine({
  url: "/assets/audio/engine/mclaren-spider.wav?v=720s-rev",
  hz: [92 / 1.5, 100, 168, 232, 304, 394, 436, 502, 550],
  sweep: 596,
  turbo: { limit: 0.82, rise: 2.7, delay: 0.13, abruptShift: true },
  coast: 0.32,
});
export const supra = multiBandEngine({
  url: "/assets/audio/engine/toyota-supra-mk4.wav?v=jz-revo",
  hz: [46, 85, 144, 186, 228, 288, 330, 366, 410],
  sweep: 452,
  turbo: { limit: 0.9, rise: 2.9, delay: 0.105 },
  coast: 0.49,
  flutter: { shortEnd: 12.03, end: 12.3, spoolEnd: 13.08 },
});

// M4 CSL: the neutral limiter and the whistle on lift are separate from the
// on-road straight-six pulls. Keep the shared eight-speed box and parked RPM.
export const m4 = multiBandEngine({
  url: "/assets/audio/engine/bmw-m4-csl.wav",
  hz: [66, 105, 144, 174, 204, 234, 270, 306, 350],
  sweep: 345,
  coast: 0.44,
  coastHz: 294,
  limiter: { start: 10, end: 10.8, releaseEnd: 11.25 },
  downshift: { offset: 11.25, end: 11.57 },
  starter: { offset: 11.57, end: 15.97 },
});

// NSX-R: the modified exhaust uses the same lift events as the two flame emitters.
export const nsx = multiBandEngine({
  url: "/assets/audio/engine/honda-nsx-r.wav",
  hz: [48, 82.5, 132, 180, 228, 282, 330, 372, 410],
  idleRate: (t) => 1 + 0.006 * Math.sin(2.12 * t) + 0.004 * Math.sin(3.27 * t),
  sweep: 423,
  turbo: { limit: 0.92, rise: 2.7, delay: 0.11 },
  coast: 0.45,
  coastHz: 312,
  starter: { offset: 11.64, end: 13.4 },
});

// GSX four-cylinder. Store a three-second idle at double speed. Valve
// flutter is part of the short lift cues, leaving the last slot for ignition.
export const gsx = multiBandEngine({
  url: "/assets/audio/engine/mitsubishi-eclipse-gsx.wav",
  hz: [30, 55, 82, 112, 144, 174, 202, 226, 245],
  idleRate: (t) => (1 + 0.009 * Math.sin(2.6 * t) + 0.006 * Math.sin(4.12 * t)) / 2,
  sweep: 249,
  turbo: { limit: 0.92, rise: 2.8, delay: 0.104 },
  coast: 0.46,
  coastHz: 204,
  starter: { offset: 11.64, end: 13.54 },
});

// Spirit R: the rotary idle and free rev come from the exhaust recording.
// The road pulls, shifts and ignition share one download with those samples.
export const rx7 = multiBandEngine({
  url: "/assets/audio/engine/mazda-rx7.wav?v=rotary-idle-2",
  // 26 matched pairs of rotary pulses occupy 4.5 s, stored at 3x in the
  // shared 1.5 s idle slot. Let the idle wander slightly across loop wraps.
  idleRate: (t) => (1 + 0.007 * Math.sin(1.63 * t) + 0.004 * Math.sin(3.81 * t)) / 3,
  hz: [74, 100, 116, 130, 146, 166, 184, 202, 220],
  sweep: 173,
  turbo: { limit: 0.92, rise: 2.65, delay: 0.108 },
  coast: 0.44,
  starter: { offset: 11.64, end: 13.67 },
});

// Trail MX: the dirt bike recording spans nine pulse rates. The first
// slot stores three seconds of idle at twice the playback speed.
export const trailMx = multiBandEngine({
  url: "/assets/audio/engine/trail-mx.wav",
  hz: [56 / 3, 25, 32, 36, 43, 51, 59, 67, 49 / 0.6],
  idleRate: (t) => 0.5 + 0.004 * Math.sin(1.83 * t) + 0.002 * Math.sin(3.17 * t),
  sweep: 76,
  coast: 0.39,
  coastHz: 45,
});

// Twin Pulse: each cycle spans two crank revolutions. The synthesized
// four-stroke bank runs from 1,440 rpm to 16,000 rpm with a short clutch cut.
export const panigale = multiBandEngine({
  url: "/assets/audio/engine/ducati-v4r.wav",
  hz: [12, 25, 38, 54, 70, 86, 102, 118, 80 / 0.6],
  sweep: 154,
  coast: 0.39,
});

const COAST = 8.4;
const REV = 9.4;
const SHIFT = 9.8;
const VALVE = 10;
const DOUBLE = 10.4;
const BURST = 10.7;
const PARKED_VALVE = 11.31; // 16.11 s in the Spider video, immediately after the blip
const FLUTTER = 11.64; // Supra only. The short cut ends in the gap after pulse three.
const unit = (n: number) => Math.min(1, Math.max(0, n));
function multiBandEngine(profile: EngineProfile) {
  const bands = STARTS.map((start, i) => ({ start, hz: profile.hz[i]! }));
  let bank: AudioBuffer | undefined;
  let loading: Promise<void> | undefined;

  async function load(ctx: AudioContext) {
    try {
      const response = await fetch(profile.url);
      if (!response.ok) return;
      const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
      const end =
        profile.starter?.end ?? (profile.turbo ? (profile.flutter?.spoolEnd ?? FLUTTER) : VALVE);
      if (Math.abs(decoded.duration - end) < 0.001) bank = decoded;
    } catch {
      // Only a failed load needs the fallback. A later drive can retry.
    } finally {
      loading = undefined;
    }
  }

  function preload(ctx: AudioContext) {
    if (!bank) loading ??= load(ctx);
    return loading;
  }

  /** Both pedals hold the wheels at rest. Change the shared tach even on mute,
   * keeping the drive load and transmission untouched. */
  function stepRev(
    box: RideGearbox,
    revving: boolean,
    speed: number | undefined,
    throttle: number,
    dt: number,
  ) {
    const fire = box.afterfire;
    if (!fire || !profile.turbo) return;
    const stopped = speed !== undefined && Math.round(Math.abs(speed) * 3.6) === 0;
    const active = revving && stopped;
    if (active) {
      box.rpm = Math.min(profile.turbo.limit, box.rpm + profile.turbo.rise * dt);
      fire.age = Infinity;
      fire.stationary = false;
      fire.rpm = box.rpm;
    } else if (fire.revving && stopped && throttle === 0 && fire.rpm > 0.5 && !fire.cooldown) {
      // Releasing the brake to drive away must not sound like a throttle lift.
      fire.serial++;
      // In the opening revs the turbo vents first, followed by the exhaust cracks.
      fire.delay = profile.turbo.delay;
      fire.stationary = true;
      fire.age = 0;
      fire.cooldown = 0.5;
    }
    fire.revving = active;
  }

  const mixAt = (box: RideGearbox, speed: number, brake: boolean, launch = false) =>
    engineMix(profile, box, speed, brake, launch);
  function start(ctx: AudioContext, output: AudioNode) {
    void preload(ctx);
    let voice: ReturnType<typeof recordedVoice> | undefined;
    return {
      profile,
      get failed() {
        return !bank && !loading;
      },
      tune(
        box: RideGearbox,
        speed: number,
        brake: boolean,
        motor: number,
        now: number,
        launch = false,
      ) {
        if (!bank) return;
        voice ??= recordedVoice(
          profile,
          bands,
          ctx,
          output,
          bank,
          now,
          mixAt(box, speed, brake).rate,
        );
        voice.tune(box, speed, brake, motor, now, launch);
      },
      stop(keyOff = false) {
        voice?.stop(keyOff);
      },
    };
  }

  return {
    profile,
    preload,
    start,
    stepRev,
    mixAt,
    get starter() {
      return bank && profile.starter ? { bank, ...profile.starter } : undefined;
    },
  };
}
function recordedVoice(
  profile: EngineProfile,
  bands: { start: number; hz: number }[],
  ctx: AudioContext,
  output: AudioNode,
  sample: AudioBuffer,
  now: number,
  hz: number,
) {
  const bus = ctx.createGain();
  bus.connect(output);
  function source(start: number, end: number, rate: number, gain: number, loop = false) {
    const node = ctx.createBufferSource();
    const volume = ctx.createGain();
    node.buffer = sample;
    node.playbackRate.value = rate;
    volume.gain.value = gain;
    node.connect(volume).connect(bus);
    if (loop) {
      node.loop = true;
      node.loopStart = start;
      node.loopEnd = end;
      node.start(now, start);
    }
    return { node, gain: volume.gain };
  }
  function bandRate(i: number, pitch: number, t: number) {
    const rate = pitch / bands[i]!.hz;
    return i === 0 && profile.idleRate ? rate * profile.idleRate(t) : rate;
  }
  const loops = bands.map((band, i) =>
    source(band.start, bands[i + 1]?.start ?? COAST, bandRate(i, hz, now), 0, true),
  );
  const coast = source(COAST, REV, 1, 0, true);
  const limiter = profile.limiter && source(profile.limiter.start, profile.limiter.end, 1, 0, true);
  const shots = new Set<ReturnType<typeof source>>();
  let pops: ReturnType<typeof source> | undefined;
  let downshift: ReturnType<typeof source> | undefined;
  let release: ReturnType<typeof source> | undefined;
  let rev: ReturnType<typeof source> | undefined;
  let lastRev = -Infinity;
  let lastVent = -Infinity;
  let flutter: ReturnType<typeof source> | undefined;
  let spool: ReturnType<typeof source> | undefined;
  let loadedRpm = 0;
  // Leave room for the pressure pulses over the hiss and exhaust transients.
  const transientGain = profile.flutter ? 0.32 : 1;
  let shiftAt = -Infinity;
  let downshiftAt = -Infinity;
  let gear: number | undefined;
  let serial: number | undefined;
  let revving = false;

  function shot(t: number, from: number, to: number, level: number, rate = 1) {
    const cue = source(from, to, rate, level);
    shots.add(cue);
    cue.node.onended = () => {
      shots.delete(cue);
      cue.node.disconnect();
    };
    cue.node.start(t, from, to - from);
    return cue;
  }

  function playFlutter(t: number, rpm: number, shift = false) {
    const clip = profile.flutter;
    if (!clip) return;
    if (flutter && shots.has(flutter)) flutter.gain.setTargetAtTime(0, t, 0.008);
    const end = shift || rpm < 0.5 ? clip.shortEnd : clip.end;
    const rate = (shift ? 0.94 : 0.81) + 0.16 * rpm;
    const level = (shift ? 0.12 : 0.26) + 0.27 * rpm;
    flutter = shot(t, FLUTTER, end, level, rate);
  }

  return {
    tune(
      box: RideGearbox,
      speed: number,
      brake: boolean,
      motor: number,
      t: number,
      launch: boolean,
    ) {
      const fire = profile.turbo && box.afterfire;
      const holding = !!fire?.revving || (!!limiter && launch);
      // A clutch cut is not a throttle lift. In neutral the parked mix
      // stays active on release of the gas, but clears on a drive-away.
      const lift = gear === box.gear && loadedRpm > 0.36 && !box.load && box.upshiftAge > 0.18;
      if (profile.limiter) {
        const parkedLift = revving && !holding && box.parkedRev?.mix;
        if (release && (holding || box.load)) {
          release.gain.setTargetAtTime(0, t, 0.018);
          release = undefined;
        }
        if ((parkedLift && box.rpm > 0.15) || (lift && speed > 0.3 && !brake)) {
          const peak = parkedLift ? box.rpm : loadedRpm;
          release = shot(
            t,
            profile.limiter.end,
            profile.limiter.releaseEnd,
            0.46 * peak,
            0.84 + 0.2 * peak,
          );
        }
      } else if (!profile.turbo && lift && t - lastRev > 0.38) {
        shot(t, REV, SHIFT, 0.24 * loadedRpm, 0.76 + 0.4 * loadedRpm);
        lastRev = t;
      }
      // The clutch cut temporarily zeroes load even with the pedal down.
      if (spool && (gear !== box.gear || brake || (!box.lift && !box.load))) {
        spool.gain.setTargetAtTime(0, t, 0.018);
        spool = undefined;
      }
      if (downshift && (gear !== box.gear || box.load || speed < 1)) {
        downshift.gain.setTargetAtTime(0, t, 0.012);
        downshift = undefined;
      }
      // Never replay events on mount, unmute or late decode. All cues belong
      // to the shared gearbox; the normal upshift cut isn't a pedal release.
      if (gear !== undefined && box.gear > gear && box.upshiftAge < 0.1 && !brake) {
        const rate = 1.045 - 0.014 * box.gear;
        if (!profile.turbo?.abruptShift) shiftAt = t;
        shot(t, SHIFT, VALVE, 0.48 * transientGain, rate);
        playFlutter(t, box.rpm, true);
        if (profile.flutter) {
          const { end, spoolEnd } = profile.flutter;
          spool = shot(t + 0.29, end, spoolEnd, 0.22, rate);
        }
      } else if (gear !== undefined && box.gear < gear && speed > 4) {
        if (profile.downshift && !box.load) {
          const { offset, end } = profile.downshift;
          downshift = shot(t, offset, end, 0.18 + 0.26 * box.rpm, 0.72 + 0.49 * box.rpm);
        } else if (brake) downshiftAt = t;
        playFlutter(t, box.rpm, true);
      } else if (
        gear === box.gear &&
        speed > 0.3 &&
        box.upshiftAge >= 0.19 &&
        box.load === 0 &&
        loadedRpm > 0.25 &&
        box.rpm < loadedRpm
      ) {
        // A real lift can vent below the threshold for exhaust pops.
        playFlutter(t, loadedRpm);
      }
      loadedRpm = (fire ? fire.gasTime >= 0.1 : box.load > 0 && !box.lift) ? box.rpm : 0;
      if (holding && !revving && box.rpm < 0.48) {
        rev = shot(t, REV, SHIFT, 0.52);
        lastRev = t;
      }
      if (!holding && rev && shots.has(rev)) {
        rev.gain.setTargetAtTime(0, t, 0.014);
        rev = undefined;
      }
      if (!holding && (profile.turbo || limiter)) lastRev = -Infinity;
      // Short blips vent too, even below the threshold for exhaust flames.
      if (profile.turbo && box.blowOff?.age === 0 && gear !== undefined && t - lastVent > 0.15) {
        const peak = box.blowOff.peak;
        shot(t, PARKED_VALVE, FLUTTER, (0.22 + 0.31 * peak) * transientGain, 1.12 - 0.16 * peak);
        playFlutter(t, peak);
        lastVent = t;
      }
      if (fire && serial !== undefined && fire.serial !== serial && fire.age < 0.1) {
        const hard = fire.rpm >= 0.72;
        if (!fire.stationary)
          shot(t, VALVE, DOUBLE, (0.105 + 0.16 * fire.rpm) * transientGain, 0.94 + 0.09 * fire.rpm);
        // The first transient is 12–25 ms into the sample. The flame pulses
        // on the same event's simulation clock, even if audio is muted.
        pops = shot(
          t + fire.delay + 0.012,
          hard ? BURST : DOUBLE,
          hard ? PARKED_VALVE : BURST,
          (0.54 + 0.26 * fire.rpm) * transientGain,
        );
      }
      if (pops && shots.has(pops) && !Number.isFinite(fire?.age)) {
        pops.gain.setTargetAtTime(0, t, 0.008);
        pops = undefined;
      }
      gear = box.gear;
      serial = fire?.serial;
      revving = holding;

      const mix = engineMix(profile, box, speed, brake, launch);
      const blip = brake ? Math.max(0, 1 - (t - downshiftAt) / 0.18) : 0;
      // A light limiter pulse uses the same bands when both pedals stay down.
      const cut =
        holding && profile.turbo && box.rpm >= profile.turbo.limit - 0.01
          ? (0.5 + 0.5 * Math.sin(t * 48)) ** 2
          : 0;
      const pitch = mix.rate + (profile.turbo ? 42 : 10) * blip - 17 * cut;
      const roll = unit((box.rpm - 0.16) / 0.38);
      // Retain the pitched exhaust on bikes during engine braking.
      const trail = (1 - roll * (profile.turbo ? 0.85 : 0.67)) * mix.coast;
      const attack = holding ? unit((t - lastRev) / 0.37) : 1;
      const limiting =
        limiter && holding && box.parkedRev
          ? unit(1 - (box.parkedRev.limit - box.rpm) / 0.055) * attack
          : 0;
      limiter?.gain.setTargetAtTime(4.5 * motor * limiting, t, 0.024);
      const drive =
        (holding ? motor * (1.52 - 0.61 * cut) : motor) *
        (3.3 * mix.pull + 3.1 * mix.high + 10.6 * trail + 0.88 * blip) *
        (attack - limiting);
      // Coast through the short cut and ease into the next gear.
      const shifting = t - shiftAt < box.drive.cut + 0.08;
      const pitchTime = shifting ? 0.06 : 0.019;
      const gainTime =
        shifting || (!profile.turbo && mix.coast > 0) ? 0.046 : box.lift > 0 ? 0.009 : 0.02;
      // Keep the pulls in phase even when silent. Only the two adjacent
      // recordings contribute at a given RPM.
      for (let i = 0; i < loops.length; i++) {
        const { node, gain } = loops[i]!;
        const base = bands[i]!.hz;
        const next = bands[pitch < base ? i - 1 : i + 1]?.hz;
        const distance = next === undefined ? 0 : unit((pitch - base) / (next - base));
        const weight = distance === 1 ? 0 : Math.cos((distance * Math.PI) / 2);
        node.playbackRate.setTargetAtTime(bandRate(i, pitch, t), t, pitchTime);
        gain.setTargetAtTime(weight * drive, t, gainTime);
      }
      const coastRate = profile.coastHz ? pitch / profile.coastHz : 0.52 + 0.72 * box.rpm;
      coast.node.playbackRate.setTargetAtTime(coastRate, t, 0.04);
      coast.gain.setTargetAtTime((profile.turbo ? 1.7 : 0.92) * motor * mix.coast * roll, t, 0.019);
    },
    stop(keyOff: boolean) {
      const t = ctx.currentTime;
      const end = t + (keyOff ? 0.19 : 0.015);
      bus.gain.setTargetAtTime(0, t, keyOff ? 0.036 : 0.002);
      coast.node.onended = () => bus.disconnect();
      limiter?.node.stop(end);
      for (const { node } of [...loops, coast, ...shots]) {
        if (keyOff && node.loop) node.playbackRate.setTargetAtTime(0.12, t, 0.092);
        node.stop(end);
      }
    },
  };
}

function engineMix(
  profile: EngineProfile,
  box: RideGearbox,
  speed: number,
  brake: boolean,
  launch: boolean,
) {
  const rpm = unit(box.rpm);
  // At cruising speed a wide open throttle only gives 0.4 load.
  const revving = box.afterfire?.revving || (profile.limiter && launch);
  const power = revving ? 1 : brake ? 0 : unit(box.load / 0.4) * (1 - box.lift);
  const high = unit((rpm - 0.57) / 0.25);
  const coast =
    profile.coast +
    unit(Math.abs(speed) / 4) * (brake ? 0.7 - profile.coast : 0.63 - profile.coast);
  return {
    rate: profile.hz[0]! + profile.sweep * Math.max(0, rpm - 0.1),
    pull: power * (1 - high),
    high: power * high,
    coast: (1 - power) * coast,
  };
}
