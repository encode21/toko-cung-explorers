import { blends, DT, riseTicks, swords } from "../../../relay/arena-world.mjs";
import { useEffect, useRef } from "react";
import type { Camera } from "three";
import { ensureAudioContext } from "../audio/audio-context";
import { audioBus, worldAudioAudible } from "../audio/audio-manager";
import { useMusic } from "../audio/music-store";
import { isCalderaImpact, type Effect, type Fighter, type Mob } from "./store";

// The first five two-second samples follow the sword loadout order.
const ROCK = 5,
  ROAR = 6;
async function load(ctx: AudioContext, name: string, signal: AbortSignal) {
  const file = await fetch("/assets/arena/kaldera-" + name + ".mp3", { signal });
  if (!file.ok) return;
  return ctx.decodeAudioData(await file.arrayBuffer());
}

// Short transients leave room for the cave reflection and the next combo strike.
function contact(ctx: AudioContext, shield: boolean) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(0.32 * rate), rate);
  const out = buffer.getChannelData(0);
  let low = 0,
    phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const noise = Math.random() * 2 - 1;
    low += (noise - low) * 0.18;
    phase += (2 * Math.PI * (72 + 247 * Math.exp(-t * 48))) / rate;
    const body = shield
      ? (Math.sin(t * 8137) + 0.46 * Math.sin(t * 12971)) * 0.42 * Math.exp(-t * 18)
      : (Math.sin(phase) * 0.85 + low * 1.4) * Math.exp(-t * 21);
    out[i] = Math.tanh(body + noise * 1.32 * Math.exp(-t * 88));
  }
  return buffer;
}

function cavern() {
  const ctx = ensureAudioContext();
  const cancel = new AbortController();
  function loop(name: "cave" | "music", level: () => number) {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.loop = true;
    source.connect(gain).connect(audioBus(name === "music" ? "music" : "ambience"));
    load(ctx, name, cancel.signal)
      .then((buffer) => {
        if (!buffer || cancel.signal.aborted) return;
        source.buffer = buffer;
        source.start();
        gain.gain.setTargetAtTime(level(), ctx.currentTime, 0.42);
      })
      .catch(() => undefined);
    cancel.signal.addEventListener("abort", () => {
      if (source.buffer) source.stop();
      gain.disconnect();
    });
    return gain;
  }
  loop("cave", () => 0.37);
  const musicLevel = () => 0.12 * useMusic.getState().bgmVolume;
  const music = loop("music", musicLevel);
  const unsubscribe = useMusic.subscribe((next, prev) => {
    if (next.bgmVolume !== prev.bgmVolume)
      music.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.04);
  });
  const mix = ctx.createGain(),
    echo = ctx.createDelay(),
    rock = ctx.createBiquadFilter(),
    wet = ctx.createGain();
  mix.connect(audioBus("sfx"));
  // A single dark reflection shared by all casts in this chamber.
  echo.delayTime.value = 0.165;
  rock.frequency.value = 2200;
  wet.gain.value = 0.26;
  mix.connect(echo).connect(rock).connect(wet).connect(audioBus("sfx"));
  wet.connect(echo);
  const clips: Partial<Record<"spells" | "slam" | "claw" | "shatter", AudioBuffer>> = {};
  const emergence = load(ctx, "emerge", cancel.signal).catch(() => undefined);
  const strike = contact(ctx, false),
    clash = contact(ctx, true);
  const voices = new Set<AudioBufferSourceNode>();
  async function prepare(name: keyof typeof clips) {
    const clip = await load(ctx, name, cancel.signal).catch(() => undefined);
    if (clip) clips[name] = clip;
  }
  const spells = prepare("spells");
  void prepare("slam");
  void prepare("claw");
  void prepare("shatter");

  function play(index: number | AudioBuffer, level: number, rate: number, pan: number, delay = 0) {
    const buffer = typeof index === "number" ? clips.spells : index;
    if (!buffer || voices.size >= 16 || !worldAudioAudible()) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    stereo.pan.value = pan;
    source.connect(gain).connect(stereo).connect(mix);
    voices.add(source);
    source.onended = () => voices.delete(source);
    const when = ctx.currentTime + delay;
    if (typeof index === "number") source.start(when, index * 2, 1.99);
    else if (delay < 0) source.start(0, -delay * rate);
    else source.start(when);
  }
  return {
    cue(e: Effect, hero: Fighter | undefined, mob: Mob | undefined, camera: Camera, own: boolean) {
      const dx = e.x - camera.position.x,
        dz = e.z - camera.position.z;
      const d = Math.max(1, Math.hypot(dx, dz));
      const axis = camera.matrixWorld.elements;
      const pan = own ? 0 : (0.78 * (axis[0]! * dx + axis[2]! * dz)) / d;
      const near = own ? 1 : 1 / (1 + d / 16);
      if (e.blade) return;
      if (e.kind === "damage" || e.kind === "wound") {
        const rate = e.kind === "wound" ? 0.63 : e.big ? 0.8 : 1.12;
        play(strike, (own ? 0.34 : 0.16) * near, rate + (e.id % 5) * 0.035, pan);
      } else if (e.kind === "block" || e.kind === "deflect") {
        play(clash, 0.51 * near, e.kind === "deflect" ? 1.15 : 0.7, pan);
      } else if (e.kind === "blend") {
        // Both elements ring together over a low burst.
        for (const kit of blends[e.blend ?? 0]!.kits) play(kit, 0.5 * near, 0.86, pan);
        if (clips.slam) play(clips.slam, 0.55 * near, 1.3, pan);
      } else if (hero && e.kind === "shot") {
        play(hero.kit, 0.3 * near, 1.75, pan);
      } else if (e.kind === "revive") {
        play(4, 0.7 * near, 0.86, pan);
      } else if (e.kind === "mend") {
        play(4, 0.4 * near, 0.7, pan);
      } else if (e.kind === "roar") {
        play(ROAR, 0.6 * near, 0.62, pan);
        if (clips.slam) play(clips.slam, 0.9 * near, 0.8, pan);
      } else if (e.kind === "heal") {
        play(4, 0.43 * near, 1.34, pan);
      } else if (
        hero &&
        (e.kind === "rush" || e.kind === "vault" || e.kind === "vanish" || e.kind === "plunge")
      ) {
        play(strike, 0.22 * near, e.kind === "plunge" ? 0.74 : 1.65, pan);
      } else if (hero && (e.kind === "whirl" || e.kind === "skycut" || e.kind === "launch")) {
        play(strike, 0.42 * near, e.kind === "skycut" ? 1.42 : 0.94, pan);
      } else if (hero && e.kind === "chant") {
        // The element gathers, quieter and higher than the release.
        play(hero.kit, 0.24 * near, 1.62, pan);
      } else if (hero && e.kind === "brace") {
        play(clash, 0.4 * near, 0.62, pan);
      } else if (hero && e.kind === "rift") {
        play(ROCK, 0.19 * near, 1.38, pan);
      } else if (hero && e.kind === "skill3") {
        play(hero.kit, 0.66 * near, 0.72, pan);
        if (clips.slam && !swords[hero.kit]!.mend) play(clips.slam, 0.46 * near, 1.27, pan);
      } else if (hero && (e.kind === "skill1" || e.kind === "skill2")) {
        const second = e.kind === "skill2";
        play(hero.kit, 0.56 * near, second ? 0.83 : 1.03, pan);
        if (second) play(hero.kit === 3 ? 1 : 3, 0.19 * near, 1.45, pan);
      } else if (mob) {
        const large = mob.boss;
        if (e.kind === "emerge") {
          // A challenge can start on the first frame, before the audio has decoded.
          const start = ctx.currentTime - e.age;
          const duration = DT * riseTicks(large);
          void emergence.then((clip) => {
            const elapsed = ctx.currentTime - start;
            if (!clip || cancel.signal.aborted || elapsed >= duration) return;
            play(clip, (large ? 0.74 : 0.28) * near, clip.duration / duration, pan, -elapsed);
          });
          if (large)
            void spells.then(() => {
              const delay = start + 0.64 * duration - ctx.currentTime;
              if (!cancel.signal.aborted && delay >= 0) play(ROAR, 0.15 * near, 0.68, pan, delay);
            });
        } else if (e.kind === "wind") {
          play(3, 0.31 * near, 0.62 / mob.windMax, pan);
          if (large || mob.type === 0)
            play(ROAR, (large ? 0.24 : 0.105) * near, large ? 0.58 : 1.26, pan);
        } else if (clips.slam && isCalderaImpact(e, mob)) {
          play(clips.slam, 1.18 * near, mob.pose === "slam" ? 0.89 : 0.98, pan);
        } else if (e.kind === "slam") {
          if (mob.pose === "claw") {
            if (clips.claw) play(clips.claw, 0.72 * near, mob.turn % 2 ? 0.93 : 1.05, pan);
            else play(3, 0.38 * near, 1.82, pan);
            return;
          }
          if (mob.pose === "throw" && clips.shatter) {
            // One impact mix per volley, even when three stones land together.
            play(clips.shatter, (large ? 1.03 : 0.74) * near, large ? 0.93 : 1.09, pan);
            return;
          }
          play(ROCK, (large ? 0.81 : 0.48) * near, mob.type === 2 ? 0.74 : 1.13, pan);
          if (large) play(mob.type === 2 ? 0 : 2, 0.45 * near, 0.72, pan);
        } else if (e.kind === "stagger" || e.kind === "out") {
          play(ROCK, (e.kind === "out" ? 0.65 : 0.38) * near, 0.84, pan);
          if (e.kind === "out") play(mob.type === 3 ? 2 : 0, 0.33 * near, 1.34, pan);
          if (large) play(ROAR, 0.3 * near, 0.48, pan);
        }
      }
    },
    close() {
      unsubscribe();
      cancel.abort();
      for (const source of voices) source.stop();
      mix.disconnect();
      wet.disconnect();
    },
  };
}

export function useDungeonAudio() {
  const audio = useRef<ReturnType<typeof cavern> | null>(null);
  useEffect(() => {
    const room = cavern();
    audio.current = room;
    return () => {
      audio.current = null;
      room.close();
    };
  }, []);
  return audio;
}
