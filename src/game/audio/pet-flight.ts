import type { PetKind } from "../pets/model";
import { getAudioContext } from "./audio-context";
import { audioBus, useAudioSettings, worldAudioAudible } from "./audio-manager";
import { sharedNoise } from "./sound-palette";

// All bands share one long noise loop. The animation supplies each downstroke,
// so gliding never retriggers a flap and a faster beat needs no second clock.
function flightVoice(ctx: AudioContext) {
  const source = ctx.createBufferSource();
  source.buffer = sharedNoise(ctx);
  source.loop = true;
  const out = ctx.createGain();
  out.connect(audioBus("sfx"));
  const nodes: AudioNode[] = [source, out];

  function band(q: number) {
    const filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    filter.type = "bandpass";
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(out);
    nodes.push(filter, gain);
    return { hz: filter.frequency, level: gain.gain, q: filter.Q };
  }

  const rush = band(0.72),
    hiss = band(0.85);
  const push = band(0.86),
    edge = band(1.35),
    detail = band(3.4);
  source.onended = () => {
    for (const node of nodes) node.disconnect();
  };
  source.start(ctx.currentTime, Math.random() * source.buffer.duration);

  function sweep(
    layer: ReturnType<typeof band>,
    from: number,
    to: number,
    peak: number,
    delay: number,
    attack: number,
    length: number,
  ) {
    const now = ctx.currentTime;
    const t = now + delay;
    const { hz, level } = layer;
    hz.cancelScheduledValues(now);
    hz.setValueAtTime(from, t);
    hz.exponentialRampToValueAtTime(to, t + length);
    level.cancelScheduledValues(now);
    level.setValueAtTime(level.value, now);
    level.linearRampToValueAtTime(0, t);
    level.linearRampToValueAtTime(peak, t + attack);
    level.exponentialRampToValueAtTime(peak * 0.35, t + attack + (length - attack) * 0.47);
    level.exponentialRampToValueAtTime(0.0001, t + length);
    level.linearRampToValueAtTime(0, t + length + 0.01);
  }

  function stroke(kind: PetKind) {
    const pitch = 0.93 + Math.random() * 0.14;
    detail.q.value = kind === "naga_mecha" ? 17 : 3.4;
    if (kind === "naga_merah") {
      // The wingless dragon coils through the air. No membrane snap.
      sweep(push, 195, 610 * pitch, 0.144, 0, 0.18, 0.64);
      sweep(edge, 1250 * pitch, 380, 0.077, 0.13, 0.17, 0.57);
    } else if (kind === "naga_mecha") {
      // A short pneumatic release and a sliding, narrow servo resonance.
      sweep(push, 345, 105, 0.26, 0.018, 0.044, 0.33);
      sweep(edge, 3300, 970, 0.068, 0.005, 0.013, 0.19);
      sweep(detail, 1370 * pitch, 310, 0.425, 0.035, 0.072, 0.375);
    } else if (kind === "naga") {
      // A deeper displacement followed by the leather pulling taut.
      sweep(push, 330 * pitch, 75, 0.45, 0, 0.078, 0.492);
      sweep(edge, 950 * pitch, 190, 0.148, 0.07, 0.033, 0.32);
      sweep(detail, 1660, 620, 0.11, 0.128, 0.009, 0.091);
    } else {
      const light = kind === "feniks";
      sweep(push, (light ? 530 : 420) * pitch, 122, 0.251, 0, 0.064, 0.368);
      sweep(edge, 1330 * pitch, 410, 0.088, 0.044, 0.068, 0.29);
      sweep(detail, light ? 3650 : 2450, 1120, 0.052, 0.162, 0.036, 0.225);
    }
  }

  let previous = -1;
  return {
    update(kind: PetKind, beat: boolean, wind: number) {
      if (beat) stroke(kind);
      const speed = Number.isFinite(wind) ? Math.max(0, Math.min(wind, 1)) : 0;
      if (speed === previous || (speed > 0 && Math.abs(speed - previous) < 0.006)) return;
      previous = speed;
      const t = ctx.currentTime;
      // Let pressure build first, then open up the bright rush in a fast dive.
      rush.hz.setTargetAtTime(120 + 340 * speed, t, 0.09);
      rush.level.setTargetAtTime(0.158 * speed, t, 0.09);
      hiss.hz.setTargetAtTime(830 + 1650 * speed, t, 0.07);
      hiss.level.setTargetAtTime(0.038 * speed ** 3, t, 0.065);
    },
    stop() {
      const t = ctx.currentTime;
      out.gain.setTargetAtTime(0, t, 0.018);
      source.stop(t + 0.12);
      if (ctx.state !== "running") out.disconnect();
    },
  };
}

/** Local rider only. Wait for the game's existing audio unlock gesture. */
export function createPetFlightAudio() {
  let voice: ReturnType<typeof flightVoice> | undefined;
  function dispose() {
    if (!voice) return;
    document.removeEventListener("visibilitychange", dispose);
    voice.stop();
    voice = undefined;
  }
  return {
    update(kind: PetKind, beat: boolean, wind: number, flying: boolean) {
      if (!flying || !worldAudioAudible() || !useAudioSettings.getState().sfx) return dispose();
      if (!voice) {
        const ctx = getAudioContext();
        if (!ctx) return;
        voice = flightVoice(ctx);
        document.addEventListener("visibilitychange", dispose);
      }
      voice.update(kind, beat, wind);
    },
    dispose,
  };
}
