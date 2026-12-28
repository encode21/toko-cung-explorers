/**
 * Layered crash buffers (chassis thud, crumpling sheet metal, glass/plastic debris).
 * Ported from mrdoob/slop-newyork js/audio-events.js (MIT, © mrdoob).
 */
const TAU = Math.PI * 2;

function randomSource(seed: number) {
  let state = (seed * 2654435761) >>> 0;
  state = Math.imul(state ^ (state >>> 16), 0x7feb352d);
  state = Math.imul(state ^ (state >>> 15), 0x846ca68b);
  state ^= state >>> 16;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeBuffer(
  ctx: BaseAudioContext,
  duration: number,
  synth: (t: number) => number,
  peak: number,
) {
  const buffer = ctx.createBuffer(1, Math.ceil(duration * ctx.sampleRate), ctx.sampleRate);
  const s = buffer.getChannelData(0);
  let mean = 0;
  for (let i = 0; i < s.length; i++) mean += s[i] = synth(i / ctx.sampleRate);
  mean /= s.length;
  let max = 0;
  for (let i = 0; i < s.length; i++) {
    // Short endpoint fades avoid clicks.
    const fade = Math.min(
      1,
      i / (ctx.sampleRate * 0.002),
      (s.length - 1 - i) / (ctx.sampleRate * 0.012),
    );
    const v = (s[i]! - mean) * fade;
    s[i] = v;
    max = Math.max(max, Math.abs(v));
  }
  if (max > 0) for (let i = 0; i < s.length; i++) s[i]! *= peak / max;
  return buffer;
}

const lowpassCoef = (ctx: BaseAudioContext, hz: number) =>
  1 - Math.exp((-TAU * hz) / ctx.sampleRate);

function crashBody(ctx: BaseAudioContext, seed: number) {
  const random = randomSource(seed);
  const coef = [35, 200 + random() * 60, 800].map((hz) => lowpassCoef(ctx, hz));
  const bands = [0, 0, 0];
  const rebound = 0.022 + random() * 0.028;
  const decay = 0.055 + random() * 0.02;
  return makeBuffer(
    ctx,
    0.42,
    (t) => {
      const noise = random() * 2 - 1;
      for (let i = 0; i < 3; i++) bands[i]! += (noise - bands[i]!) * coef[i]!;
      const contact = (1 - Math.exp(-t * 1600)) * Math.exp(-t / decay);
      const second = Math.max(0, t - rebound);
      const compression = (1 - Math.exp(-second * 700)) * Math.exp(-second / 0.045);
      return (
        (bands[1]! - bands[0]!) * (contact * 2.1 + compression * 0.8) +
        (bands[2]! - bands[1]!) * (contact * 0.75 + compression * 0.28)
      );
    },
    0.7,
  );
}

function crashMetal(ctx: BaseAudioContext, seed: number) {
  const random = randomSource(seed);
  const creases = Array.from({ length: 10 }, () => ({
    time: 0.008 + random() ** 1.25 * 0.22,
    decay: 0.01 + random() * 0.026,
    level: 0.25 + random() * 0.65,
  }));
  const modes = [180, 350, 650, 1050].map((hz, i) => {
    const r = Math.exp(-1 / (ctx.sampleRate * (0.004 + random() * 0.005)));
    const angle = (TAU * hz * (0.85 + random() * 0.3)) / ctx.sampleRate;
    return {
      a: 2 * r * Math.cos(angle),
      b: r * r,
      gain: 2 * (1 - r) * Math.sin(angle) * [1, 0.85, 0.6, 0.3][i]!,
      y1: 0,
      y2: 0,
    };
  });
  const lowC = lowpassCoef(ctx, 140);
  const highC = lowpassCoef(ctx, 2400);
  let low = 0,
    high = 0;
  return makeBuffer(
    ctx,
    0.43,
    (t) => {
      const noise = random() * 2 - 1;
      low += (noise - low) * lowC;
      high += (noise - high) * highC;
      let pressure = (1 - Math.exp(-t * 1800)) * Math.exp(-t / 0.025);
      for (const c of creases) {
        const local = t - c.time;
        if (local > 0)
          pressure += (1 - Math.exp(-local * 2200)) * Math.exp(-local / c.decay) * c.level;
      }
      const excitation = noise * pressure;
      let panel = 0;
      for (const m of modes) {
        const y = excitation + m.a * m.y1 - m.b * m.y2;
        m.y2 = m.y1;
        m.y1 = y;
        panel += y * m.gain;
      }
      return panel * 0.35 + Math.tanh((high - low) * 2.4) * pressure * 0.75;
    },
    0.65,
  );
}

function crashDebris(ctx: BaseAudioContext, seed: number) {
  const random = randomSource(seed);
  const grains = Array.from({ length: 14 }, () => {
    const time = 0.015 + random() ** 1.7 * 0.51;
    return {
      time,
      hz: 1400 + random() * 4300,
      decay: 0.003 + random() * 0.01,
      level: (0.25 + random() * 0.75) * (1 - time * 0.9),
    };
  });
  const coef = lowpassCoef(ctx, 1100);
  let low = 0;
  return makeBuffer(
    ctx,
    0.67,
    (t) => {
      const noise = random() * 2 - 1;
      low += (noise - low) * coef;
      let out = 0;
      for (const g of grains) {
        const local = t - g.time;
        if (local <= 0 || local > g.decay * 7) continue;
        const env = (1 - Math.exp(-local * 3500)) * Math.exp(-local / g.decay) * g.level;
        const ring = Math.sin(TAU * g.hz * local) + Math.sin(TAU * g.hz * 1.71 * local) * 0.3;
        out += ((noise - low) * 0.7 + ring * 0.16) * env;
      }
      return out;
    },
    0.55,
  );
}

type CrashSet = Record<"body" | "metal" | "debris", (variant: number) => AudioBuffer>;
const cache = new WeakMap<BaseAudioContext, CrashSet>();

/** Only synthesize the layer and variant that will actually play on this impact. */
export function crashBuffers(ctx: BaseAudioContext): CrashSet {
  let set = cache.get(ctx);
  if (!set) {
    const layer = (fn: typeof crashBody, base: number) => {
      const buffers: AudioBuffer[] = [];
      return (variant: number) => (buffers[variant] ??= fn(ctx, base + variant));
    };
    set = {
      body: layer(crashBody, 301),
      metal: layer(crashMetal, 401),
      debris: layer(crashDebris, 501),
    };
    cache.set(ctx, set);
  }
  return set;
}
