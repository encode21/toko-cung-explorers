export type Pool = {
  position: [number, number, number];
  /** Whether this spot is under water, for tyres. `level` runs from 0 (dry) to 1. */
  wet?: (x: number, z: number, level: number) => boolean;
};
/** Pools near the camera and how full they are. Written by Puddles, read by the tyres. */
export const standing = { pools: [] as readonly Pool[], level: 0 };

export const inPool = (x: number, y: number, z: number) =>
  standing.level > 0.05 &&
  standing.pools.some(
    ({ position: [, height], wet }) => Math.abs(y - height) < 1.2 && !!wet?.(x, z, standing.level),
  );

const fract = (n: number) => n - Math.floor(n);
const ease = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(x: number, y: number) {
  let a = fract(x * 0.1031),
    b = fract(y * 0.103),
    c = fract(x * 0.0973);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  return fract((a + b) * c);
}
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = ease(0, 1, x - i),
    v = ease(0, 1, y - j);
  const row = (n: number) => hash(i, n) * (1 - u) + hash(i + 1, n) * u;
  return row(j) * (1 - v) + row(j + 1) * v;
}

/**
 * How low the asphalt lies, as on a real road: water runs off the crown, then stands in the ruts
 * worn by tyres and against the edge. It gathers in the stretches that have sunk.
 * `lateral` and `along` are metres, `half` the half width of the road and `lane` of one lane.
 * Same formula as `roadBasin` below.
 */
export function roadBasin(lateral: number, along: number, half: number, lane: number, hold = 1) {
  const d = half - Math.abs(lateral);
  // Drivers never keep a perfect line, so the ruts wander a little.
  const sway = 0.55 * (noise(along * 0.11, 3) - 0.5);
  const rut = Math.abs(Math.abs(((d + sway + lane) % lane) - lane / 2) - 0.78);
  const low = Math.max(1 - ease(0.12, 0.52, rut), 0.92 * (1 - ease(0.15, 0.95, d)));
  const sunk = noise(lateral * 0.16 + 7, along * 0.052);
  const shape = noise(lateral * 1.5, along * 0.3);
  const rim = noise(lateral * 5, along * 1.8);
  return hold * (0.24 * low + 0.32 * sunk + 0.38 * shape + 0.1 * rim);
}
/** Height of the water line in the same units: falls as the rain fills the road. */
export const roadLine = (level: number) => 1.02 - 0.37 * level;
export const roadBasinGlsl = `
  float roadBasin(vec2 p,float halfWidth,float lane,float hold){
    float d=halfWidth-abs(p.x);
    float rut=abs(abs(mod(d+.55*(noise(vec2(p.y*.11,3.))-.5),lane)-lane*.5)-.78);
    float low=max(1.-smoothstep(.12,.52,rut),.92*(1.-smoothstep(.15,.95,d)));
    return hold*(.24*low+.32*noise(vec2(p.x*.16+7.,p.y*.052))+.38*noise(vec2(p.x*1.5,p.y*.3))
      +.1*noise(vec2(p.x*5.,p.y*1.8)));
  }`;
