import { lateNight, STORM_INTERVAL } from "../time/atmosphere";
import { hasBed, requestBed, startBed, type Bed, type BedName } from "./recorded-beds";
import { getAudioContext } from "./audio-context";
import { audioBus, worldAudioAudible } from "./audio-manager";
import { sharedNoise } from "./sound-palette";
import { audioZoneAt } from "./world-acoustics";
import { playWildlife } from "./mountain-ambience";
import {
  ambienceLevels,
  birdIntervalMs,
  lakeLevels,
  PLACE_SOUND,
  type AmbiencePlace,
} from "./ambience-levels";
import { createStreetSounds } from "./street-sounds";
import { setAmbientRainDuck } from "./ambient-music";
import { currentWeather } from "@/game/weather/store";
import { useGame } from "@/state/game-store";
import { useSceneTime } from "@/game/time/scene-time";
import { siteAt } from "@/game/venues/layout";
import { isHomeRoom } from "@/game/home/model";
import { isMountainPosition } from "@/game/mountain/model";
import { tideTime } from "../swimming/shoreline";
import { surfDistance } from "@/game/swimming/model";
import { isGangPosition } from "@/game/gang/store";
import { useWarung } from "@/game/warung/store";
import { useUsaha } from "@/game/usaha/store";
import { useClub } from "@/game/club/store";
import { busNow } from "@/game/world/bus-service";
import { LRT, lrtPose } from "@/game/world/lrt";
import { inLrtStation } from "@/game/world/lrt-layout";
import { BRT_STOPS } from "@/game/world/transjakarta";
import { inAirport } from "@/game/airport/model";
import { touringAmbience } from "@/game/touring/model";
import { inBromo } from "@/game/bromo/model";
import { useLrtRide } from "@/game/world/lrt-ride";

interface NoiseLoop {
  gain: GainNode;
  high: BiquadFilterNode;
  low: BiquadFilterNode;
  stop: () => void;
}
/** Looping shared-noise voice: highpass -> lowpass -> gain. Created only while audible. */
function noiseLoop(): NoiseLoop {
  const ctx = getAudioContext()!;
  const source = ctx.createBufferSource();
  source.buffer = sharedNoise(ctx);
  source.loop = true;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(high).connect(low).connect(gain).connect(audioBus("ambience"));
  source.start();
  return {
    gain,
    high,
    low,
    stop: () => {
      source.stop();
      for (const n of [source, high, low, gain]) n.disconnect();
    },
  };
}

/** One-shot filtered noise burst with an attack/decay envelope; self-disconnects. */
function burst(
  type: BiquadFilterType,
  freq: number,
  peak: number,
  attack: number,
  decay: number,
  pan = 0,
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const source = ctx.createBufferSource();
  source.buffer = sharedNoise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  source.connect(filter).connect(gain).connect(p).connect(audioBus("ambience"));
  source.start(t, Math.random() * 5, attack + decay + 0.05);
  source.onended = () => {
    for (const n of [source, filter, gain, p]) n.disconnect();
  };
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function rooster() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const out = ctx.createGain();
  out.gain.value = 0.035;
  out.connect(audioBus("ambience"));
  const t = ctx.currentTime + 0.02;
  // Broken glide "kukuruyuuuk": a few sawtooth notes through a low-pass.
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1800;
  filter.connect(out);
  const notes: [number, number, number, number][] = [
    [0, 0.18, 520, 640],
    [0.22, 0.2, 640, 560],
    [0.46, 0.18, 560, 700],
    [0.68, 0.7, 700, 420],
  ];
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(520, t);
  for (const [at, d, from, to] of notes) {
    osc.frequency.setValueAtTime(from, t + at);
    osc.frequency.exponentialRampToValueAtTime(to, t + at + d);
  }
  out.gain.setValueAtTime(0.0001, t);
  out.gain.linearRampToValueAtTime(0.035, t + 0.05);
  out.gain.setValueAtTime(0.035, t + 1.25);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  osc.connect(filter);
  osc.start(t);
  osc.stop(t + 1.55);
  osc.onended = () => {
    for (const n of [osc, filter, out]) n.disconnect();
  };
}

/** Far motorbike passing: low saw whine rising then fading, panned across. */
function motorbike() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(70, t);
  osc.frequency.linearRampToValueAtTime(110, t + 2);
  osc.frequency.linearRampToValueAtTime(85, t + 4);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.02, t + 2);
  gain.gain.linearRampToValueAtTime(0.0001, t + 4);
  const pan = ctx.createStereoPanner();
  pan.pan.setValueAtTime(-0.8, t);
  pan.pan.linearRampToValueAtTime(0.8, t + 4);
  osc.connect(filter).connect(gain).connect(pan).connect(audioBus("ambience"));
  osc.start(t);
  osc.stop(t + 4.1);
  osc.onended = () => {
    for (const n of [osc, filter, gain, pan]) n.disconnect();
  };
}

function thunder() {
  burst("lowpass", rand(140, 260), 0.16, 0.25, rand(2.5, 4), rand(-0.6, 0.6));
}

function isIndoors(x: number, z: number) {
  const zone = audioZoneAt(x, z);
  const club = useClub.getState();
  return (
    siteAt(x, z)?.indoor ||
    isHomeRoom(x, z) ||
    !!useWarung.getState().inside ||
    !!useUsaha.getState().inside ||
    (club.inside && !club.outdoor) ||
    zone === "retail" ||
    zone === "cashier" ||
    zone === "warehouse"
  );
}

/** Under an LRT roof (ticket hall or platform), or on a TransJakarta platform. */
const atStation = (x: number, y: number, z: number) =>
  (y > LRT.concourse && inLrtStation(x, z)) ||
  BRT_STOPS.some(({ board }) => Math.hypot(x - board[0], z - board[2]) < 9);

function placeAt(x: number, y: number, z: number): AmbiencePlace {
  const { trip, view } = useLrtRide.getState();
  // The body waits on the platform during a ride; outside shots hear the city.
  if (trip) return view === "cabin" ? "cabin" : "city";
  if (isMountainPosition(x, z)) return "mountain";
  if (isGangPosition(x, z)) return "gang";
  const touring = touringAmbience(x, z);
  if (touring) return touring;
  if (inBromo(x, z)) return "bromo";
  if (inAirport(x, z)) return "airport";
  const site = siteAt(x, z);
  if (site)
    return "sport" in site && site.sport === "zoo"
      ? "zoo"
      : "sport" in site && (site.sport === "padel" || site.sport === "tennis")
        ? "padel"
        : "arena";
  return atStation(x, y, z) ? "station" : "city";
}
const PLACE_BEDS = [
  ...new Set(Object.values(PLACE_SOUND).flatMap((s) => (s.bed ? [s.bed] : []))),
  "ambience/situ-ripples",
  "ambience/situ-outboard",
] as const;
const CRATER = { x: -5423, z: -5499 };

/** Rain, birds, crickets, traffic and gang extras. One 250 ms observer; no per-frame nodes. */
export function startCityAmbience() {
  let rainLoop: NoiseLoop | undefined;
  let cricketLoop: NoiseLoop | undefined;
  let trafficLoop: NoiseLoop | undefined;
  let windLoop: NoiseLoop | undefined;
  const beds: Partial<Record<BedName, Bed | undefined>> = {};
  let street: ReturnType<typeof createStreetSounds> | undefined;
  let streetArea = "";
  let rumble: NoiseLoop | undefined;
  let nextBird = 0;
  let nextCricket = 0;
  let lastThunder = -1;
  let nextRooster = 0;
  let nextBike = 0;
  let nextChatter = 0;
  let lastSplash = 0;
  let last: [number, number] | undefined;
  const stopLoops = () => {
    rainLoop?.stop();
    cricketLoop?.stop();
    trafficLoop?.stop();
    windLoop?.stop();
    rumble?.stop();
    rumble = undefined;
    for (const name of Object.keys(beds) as BedName[]) {
      beds[name]?.stop();
      delete beds[name];
    }
    street?.stop();
    street = undefined;
    streetArea = "";
    rainLoop = cricketLoop = trafficLoop = windLoop = undefined;
  };
  const tick = () => {
    const ctx = getAudioContext();
    if (!ctx || !worldAudioAudible()) {
      stopLoops();
      last = undefined;
      return;
    }
    const [x, y, z] = useGame.getState().playerPos;
    const weather = currentWeather();
    const time = useSceneTime.getState();
    const lake = lakeLevels(x, y, z, tideTime.value);
    const local = placeAt(x, y, z);
    // The piers extend beyond the 48 m road lookup.
    const place = local === "city" && lake.ripples ? "highlands" : local;
    const mountain = place === "mountain",
      gang = place === "gang";
    const sound = PLACE_SOUND[place];
    const input = {
      rain: weather.rain,
      indoor: place === "cabin" || isIndoors(x, z),
      hour: time.hour,
      place,
    };
    const lv = ambienceLevels(input);
    const now = performance.now();
    const at = ctx.currentTime;
    setAmbientRainDuck(lv.bgmDuck);
    const area = input.indoor ? "" : gang ? "gang" : sound.city ? "city" : "";
    if (streetArea !== area) {
      street?.stop();
      street = area ? createStreetSounds(ctx, audioBus("ambience")) : undefined;
      streetArea = area;
      nextChatter = now + 700;
      nextBird = now + 1000;
    }

    if (lv.rainGain > 0.001) {
      rainLoop ??= noiseLoop();
      rainLoop.gain.gain.setTargetAtTime(lv.rainGain, at, 0.6);
      rainLoop.high.frequency.setTargetAtTime(lv.rainHighpass, at, 0.6);
      rainLoop.low.frequency.setTargetAtTime(lv.rainLowpass, at, 0.6);
    } else if (rainLoop) {
      rainLoop.gain.gain.setTargetAtTime(0, at, 0.4);
      if (rainLoop.gain.gain.value < 0.0004) {
        rainLoop.stop();
        rainLoop = undefined;
      }
    }
    const stormTime = Date.now() - 1800;
    const storm = Math.floor(stormTime / STORM_INTERVAL);
    if (lv.thunder && storm !== lastThunder && stormTime % STORM_INTERVAL < 500) {
      thunder();
      lastThunder = storm;
    }

    // Both piers are within earshot. Ease the surf out before releasing its source.
    const surf = input.indoor
      ? 0
      : place === "coast"
        ? 0.54
        : Math.max(0, 1 - surfDistance(x, y, z) / 46);
    const wash = surf * surf * (3 - 2 * surf);
    if (surf > 0) beds["ambience/surf"] ??= startBed(ctx, audioBus("ambience"), "ambience/surf");
    const waves = beds["ambience/surf"];
    if (waves) {
      waves.gain.gain.setTargetAtTime(0.42 * wash, at, 0.35);
      if (!surf && waves.gain.gain.value < 0.0004) {
        waves.stop();
        delete beds["ambience/surf"];
      }
    }
    const outdoors =
      area === "" ? 0 : (gang ? 1 : sound.city) * (1 - 0.5 * weather.rain) * (1 - 0.72 * wash);
    const morning = time.hour >= 5 && time.hour < 9;
    const lakeside = !input.indoor && place === "highlands" ? lake : undefined;
    for (const name of PLACE_BEDS) {
      let target = sound.bed === name ? sound.level : 0;
      if (name === "ambience/situ-ripples") target = lakeside?.ripples ?? 0;
      if (name === "ambience/situ-outboard") target = lakeside?.outboard ?? 0;
      const { trip } = useLrtRide.getState();
      // Quieter while the doors are open, full at line speed; gusts pick up on the open sand.
      if (place === "cabin" && trip)
        target *= 0.4 + 0.6 * Math.min(1, lrtPose(trip.direction, trip.shift, busNow()).speed / 12);
      if (place === "bromo" && z > -1700) target *= 0.55;
      if (target) requestBed(ctx, name);
      if (target && hasBed(name)) beds[name] ??= startBed(ctx, audioBus("ambience"), name);
      const bed = beds[name];
      if (!bed) continue;
      bed.gain.gain.setTargetAtTime(target, at, 0.6);
      if (!target && bed.gain.gain.value < 0.0004) {
        bed.stop();
        delete beds[name];
      }
    }
    // The crater growls from far down.
    const crater = place === "bromo" ? Math.hypot(x - CRATER.x, z - CRATER.z) : Infinity;
    if (crater < 1400) {
      if (!rumble) {
        rumble = noiseLoop();
        rumble.high.frequency.value = 30;
        rumble.low.frequency.value = 130;
      }
      const growl = 0.75 + 0.25 * Math.sin(now / 3100) * Math.sin(now / 1300);
      rumble.gain.gain.setTargetAtTime(0.16 * (1 - crater / 1400) ** 2 * growl, at, 0.5);
    } else if (rumble) {
      rumble.stop();
      rumble = undefined;
    }
    const quiet = lateNight(time.minutes);
    const rush = (time.hour >= 7 && time.hour < 10) || (time.hour >= 16 && time.hour < 20);
    const corridor =
      z < -270 && z > -1250
        ? Math.max(0, 1 - Math.min(Math.abs(x + 160), Math.abs(x - 380), Math.abs(z + 480)) / 72)
        : 0;
    const traffic =
      place === "city" ? (0.82 + corridor * (rush ? 0.48 : 0.26)) * (1 - 0.56 * quiet) : 1;
    for (const [name, level] of [
      ["ambience/city-day", time.isNight ? 0 : 0.24],
      ["ambience/city-night", time.isNight ? 0.18 : 0],
      ["ambience/park-birds", morning ? 0.18 : 0],
    ] as const) {
      // The city recordings include horns. Keep only the birds and local village sounds.
      if ((gang || place === "highlands" || place === "coast") && name !== "ambience/park-birds") {
        beds[name]?.stop();
        delete beds[name];
        continue;
      }
      const target =
        name === "ambience/park-birds"
          ? lv.birdsGain + level * outdoors
          : level * outdoors * traffic;
      if (target > 0 && hasBed(name)) beds[name] ??= startBed(ctx, audioBus("ambience"), name);
      const fade = place === "highlands" && target === 0 ? 0.25 : 1.5;
      beds[name]?.gain.gain.setTargetAtTime(target, at, fade);
    }
    // Mountain keeps its own wildlife/wind in world-feedback.ts.
    if (mountain) {
      cricketLoop?.stop();
      trafficLoop?.stop();
      windLoop?.stop();
      cricketLoop = trafficLoop = windLoop = undefined;
      return;
    }
    // A quiet insect bed with occasional stereo calls in the tea gardens.
    if (place === "highlands" && lv.cricketGain && now >= nextCricket) {
      playWildlife("cricket", rand(0.32, 0.55));
      nextCricket = now + rand(3700, 7300);
    }
    if (lv.cricketGain) {
      if (!cricketLoop) {
        cricketLoop = noiseLoop();
        cricketLoop.high.frequency.value = 4200;
        cricketLoop.low.frequency.value = 5200;
      }
      const pulse = 0.5 + 0.5 * Math.sin(now / 90);
      cricketLoop.gain.gain.setTargetAtTime((gang ? 0.006 : 0.003) * pulse, at, 0.15);
    } else if (cricketLoop) {
      cricketLoop.stop();
      cricketLoop = undefined;
    }
    if (lv.trafficGain > 0) {
      if (!trafficLoop) {
        trafficLoop = noiseLoop();
        trafficLoop.high.frequency.value = 60;
        trafficLoop.low.frequency.value = 480;
      }
      trafficLoop.gain.gain.setTargetAtTime(lv.trafficGain * traffic, at, 1.2);
    } else if (trafficLoop) {
      trafficLoop.stop();
      trafficLoop = undefined;
    }

    if (lv.windGain > 0) {
      if (!windLoop) {
        windLoop = noiseLoop();
        windLoop.high.frequency.value = 180;
        windLoop.low.frequency.value = 1400;
      }
      const gust = 0.7 + 0.3 * Math.sin(now / 2300);
      // Let the high frequencies of a soft breeze rustle through the canopy.
      windLoop.low.frequency.setTargetAtTime(
        place === "highlands" ? 1450 + gust * 1250 : 1400,
        at,
        0.9,
      );
      windLoop.gain.gain.setTargetAtTime(lv.windGain * gust, at, 0.8);
    } else if (windLoop) {
      windLoop.stop();
      windLoop = undefined;
    }
    if (lv.chatterIntervalMs !== Infinity && now > nextChatter) {
      street?.chatter();
      nextChatter = now + lv.chatterIntervalMs * (1 + quiet * 2) * rand(0.75, 1.3);
    }

    const birdEvery = birdIntervalMs(input);
    // No trees, so no birds, on the Sea of Sand.
    if (birdEvery !== Infinity && now > nextBird && (gang || z > -2650)) {
      if (nextBird) {
        const call = Math.random() < 0.6 ? "trill" : "whistle";
        if (place === "highlands")
          playWildlife(Math.random() < 0.36 ? "coo" : call, rand(0.25, 0.48));
        else playWildlife(call, rand(0.4, 0.8));
      }
      nextBird = now + birdEvery * rand(0.5, 1.5);
    }

    if (gang && !input.indoor) {
      const hour = time.hour;
      if (hour >= 5 && hour < 9 && weather.rain < 0.5 && now > nextRooster) {
        if (nextRooster) rooster();
        nextRooster = now + rand(60000, 120000);
      }
      if (hour >= 6 && hour < 20 && now > nextBike) {
        if (nextBike) motorbike();
        nextBike = now + rand(45000, 90000);
      }
      // Sloshing steps while moving through flood water.
      if (last && weather.flood > 0.3 && now - lastSplash > 450) {
        if (Math.hypot(x - last[0], z - last[1]) > 0.4) {
          burst("bandpass", rand(600, 1200), 0.05 * weather.flood, 0.01, 0.22);
          lastSplash = now;
        }
      }
    }
    last = [x, z];
  };
  const timer = window.setInterval(tick, 250);
  const visibility = () => {
    if (document.hidden) stopLoops();
  };
  document.addEventListener("visibilitychange", visibility);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", visibility);
    stopLoops();
    setAmbientRainDuck(1);
  };
}
