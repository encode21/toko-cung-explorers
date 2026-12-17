import { getAudioContext, resumeAudioContext } from "./audio-context";
import { audioAudible, audioBus, useAudioSettings } from "./audio-manager";

type Tool = "repair" | "paint";
type Cue = Tool | "success" | "register";
const clips = new Map<Cue, AudioBuffer>();
const tau = Math.PI * 2;

/** Render each original cue once. Even the impact wrench needs only one playing source. */
function synthesize(ctx: AudioContext, cue: Cue) {
  const rate = Math.min(ctx.sampleRate, 48000);
  const duration = { repair: 0.62, paint: 0.68, success: 0.56, register: 1.12 }[cue];
  const clip = ctx.createBuffer(2, Math.round(rate * duration), rate);
  const left = clip.getChannelData(0);
  const right = clip.getChannelData(1);
  function mix(start: number, length: number, pan: number, sample: (t: number) => number) {
    const first = Math.round(start * rate);
    const end = Math.min(clip.length, first + Math.round(length * rate));
    for (let i = first; i < end; i++) {
      const t = (i - first) / rate;
      const v = sample(t) * Math.min(1, t / 0.001, (end - i - 1) / (rate * 0.012));
      left[i]! += v * (1 - pan);
      right[i]! += v * (1 + pan);
    }
  }

  function click(start: number, level: number) {
    mix(
      start,
      0.085,
      0,
      (t) =>
        level *
        (Math.sin(tau * 208 * t) * Math.exp(-100 * t) +
          Math.sin(tau * 1270 * t) * 0.43 * Math.exp(-65 * t) +
          (Math.random() * 2 - 1) * Math.exp(-230 * t)),
    );
  }

  if (cue === "repair") {
    // Two trigger pulls. The motor spins up, then slows under load as the socket seats.
    for (const start of [0, 0.31]) {
      const pan = start === 0 ? -0.18 : 0.18;
      mix(start, 0.28, pan, (t) => {
        const phase = tau * (330 * t + 1060 * t * t - 3300 * t ** 3);
        const whir = Math.sin(phase) + 0.4 * Math.sin(phase * 3);
        return (
          Math.min(1, t / 0.03, (0.28 - t) / 0.08) * (whir * 0.033 + (Math.random() - 0.5) * 0.065)
        );
      });
      for (const offset of [0, 0.054, 0.093, 0.127, 0.161, 0.204])
        click(start + offset, offset === 0.204 ? 0.18 : 0.12);
    }
  } else if (cue === "paint") {
    // Two overlapping fan passes with a short valve click at each end.
    click(0, 0.085);
    for (const start of [0.012, 0.285]) {
      let low = 0,
        high = 0;
      const bass = 1 - Math.exp((-tau * 1050) / rate);
      mix(start, 0.34, start < 0.1 ? -0.32 : 0.32, (t) => {
        const sweep = Math.sin((Math.PI * t) / 0.34);
        const noise = Math.random() * 2 - 1;
        low += (noise - low) * bass;
        high += (noise - high) * (1 - Math.exp((-tau * (3600 + sweep * 5000)) / rate));
        return (high - low) * 0.18 * Math.sqrt(Math.max(0, sweep));
      });
    }
    click(0.595, 0.065);
  } else if (cue === "register") {
    // The latch opens, the drawer slides and stops just as the bell strikes.
    click(0, 0.18);
    click(0.032, 0.11);
    mix(0.006, 0.135, 0, (t) => {
      const phase = tau * 988 * t;
      return 0.085 * (Math.sin(phase) + 0.6 * Math.sin(phase * 2.55)) * Math.exp(-34 * t);
    });
    let slide = 0;
    mix(0.02, 0.2, 0, (t) => {
      slide += 0.25 * (Math.random() * 2 - 1 - slide);
      return slide * 0.073 * Math.sin((Math.PI * t) / 0.2);
    });
    for (const time of [0.09, 0.124, 0.15, 0.171]) click(time, 0.047);
    click(0.196, 0.2);
    click(0.231, 0.09);
    mix(0.196, 0.14, 0, (t) => 0.12 * Math.sin(tau * 116 * t) * Math.exp(-38 * t));
    // Two closely spaced resonances let the brass bell ring out above the drawer.
    mix(0.2, 0.92, 0, (t) => {
      const phase = tau * 1318.5 * t;
      const ring = Math.sin(phase) + 0.28 * Math.sin(phase + tau * 4 * t);
      const strike = Math.sin(phase * 2.71) + 0.45 * Math.sin(phase * 4.16);
      return 0.12 * ring * Math.exp(-5.5 * t) + 0.055 * strike * Math.exp(-17 * t);
    });
    // The last few coins settle with shorter, lighter bounces.
    const coins = [
      [0.275, 1976],
      [0.37, 2640],
      [0.431, 2349],
      [0.478, 3136],
      [0.51, 2637],
    ] as const;
    for (const [i, [start, hz]] of coins.entries()) {
      const level = 0.059 - i * 0.009;
      click(start, level);
      mix(start, 0.22, i % 2 ? 0.24 : -0.24, (t) => {
        const phase = tau * hz * t;
        return level * (Math.sin(phase) + 0.42 * Math.sin(phase * 2.32)) * Math.exp(-32 * t);
      });
    }
  } else {
    // Bright rising triad with a soft octave beneath the last note.
    for (const [i, hz] of [587.33, 739.99, 880].entries()) {
      mix(i * 0.074, 0.41, (i - 1) * 0.15, (t) => {
        const phase = tau * hz * t;
        const bell = Math.sin(phase) + 0.26 * Math.sin(phase * 2.01);
        const body = i === 2 ? 0.45 * Math.sin(phase / 2) : 0;
        return (bell + body) * 0.085 * Math.min(1, t / 0.008) * Math.exp(-12 * t);
      });
    }
  }
  clips.set(cue, clip);
  return clip;
}

let toolEndsAt = 0;
function play(cue: Cue) {
  const ctx = getAudioContext();
  if (!ctx || !audioAudible() || !useAudioSettings.getState().sfx) return;
  const source = ctx.createBufferSource();
  source.buffer = clips.get(cue) ?? synthesize(ctx, cue);
  source.connect(audioBus("sfx"));
  // Fast requests still leave space for the tool before the confirmation chime.
  const start = cue === "success" ? Math.max(ctx.currentTime, toolEndsAt) : ctx.currentTime;
  if (cue === "paint" || cue === "repair") toolEndsAt = start + source.buffer.duration;
  const release = () => {
    source.onended = null;
    source.disconnect();
    document.removeEventListener("visibilitychange", cancel);
    ctx.removeEventListener("statechange", cancel);
  };
  const cancel = () => {
    if (!document.hidden && ctx.state === "running") return;
    toolEndsAt = 0;
    source.stop();
    release();
  };
  document.addEventListener("visibilitychange", cancel);
  ctx.addEventListener("statechange", cancel);
  source.onended = release;
  source.start(start);
}

// Unlock in the pointer/keyboard gesture. A slow WebView must never delay the transaction
// or replay an old tool sound when audio becomes available on a later gesture.
let pending: { confirmed: boolean } | null = null;
export function playWorkshopStart(kind: Tool) {
  pending = null;
  const { muted, master, sfx } = useAudioSettings.getState();
  if (typeof document === "undefined" || document.hidden || muted || !master || !sfx) return;
  const deadline = performance.now() + 180;
  const request = { confirmed: false };
  pending = request;
  void resumeAudioContext(180)
    .then(() => {
      if (pending !== request || performance.now() > deadline) return;
      pending = null;
      play(kind);
      if (request.confirmed) play("success");
    })
    .catch(() => {
      // AudioContext may be unavailable on this device.
    })
    .finally(() => {
      if (pending === request) pending = null;
    });
}

export function playWorkshopSuccess() {
  if (pending) pending.confirmed = true;
  else playConfirmation("success");
}

export function playCashRegister() {
  playConfirmation("register");
}

function playConfirmation(cue: "success" | "register") {
  try {
    play(cue);
  } catch {
    // A lost audio device must not interrupt the receipt or wallet refresh.
  }
}
