import { PlaneGeometry, type Object3D } from "three";

// Integer cycles per period keep the shader's clock small without a phase jump.
// [wave vector X/Z, amplitude in metres, cycles]. Both samplers use world XZ.
const period = 256;
const waves = (
  [
    [0.32, 0.19, 0.081, 68],
    [0.41, 0.045, 0.034, 73],
    [-0.26, 0.54, 0.064, 91],
    [0.82, -0.31, 0.032, 117],
  ] as const
).map(([x, z, a, n]) => ({ x, z, a, speed: (2 * Math.PI * n) / period }));
export const waveSeconds = (ms: number) => (ms % (period * 1000)) / 1000;
export const lakeScale = 0.68;
const innerRadius = 36;

export function waveHeight(x: number, z: number, time: number) {
  let height = 0;
  for (const w of waves) height += w.a * Math.sin(x * w.x + z * w.z - time * w.speed);
  return height;
}

export const swellFunction = `
  // Height, dY/dX and dY/dZ.
  vec3 swellAt(vec2 p, float t) {
    vec3 wave = vec3(0.);
    ${waves
      .map(
        (w) => `{
      vec2 k=vec2(${w.x},${w.z});
      float phase=dot(p,k)-t*${w.speed};
      wave+=${w.a}*vec3(sin(phase),k*cos(phase));
    }`,
      )
      .join("\n")}
    return wave;
  }
`;

// Ease out displacement inside the regular grid. Outside it the triangles
// grow wider than a wave, so only the fragment shader resolves the crests.
export const waveShader = `
  uniform float tideTime;
  ${swellFunction}
  float surfaceHeight(vec2 p) {
    float weight=1.-smoothstep(24.,${innerRadius}.,distance(cameraPosition.xz,p));
    return swellAt(p,tideTime).x*weight;
  }
`;

// Sample along the rotated keel and beam so long boats bridge short ripples.
// The parent owns yaw and the nominal waterline, the child carries the crew.
export function floatHull(
  hull: Object3D,
  x: number,
  z: number,
  yaw: number,
  time: number,
  length: number,
  width: number,
  scale = 1,
) {
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  const keel = length * 0.36,
    beam = width * 0.42;
  const bow = waveHeight(x + s * keel, z + c * keel, time);
  const stern = waveHeight(x - s * keel, z - c * keel, time);
  const right = waveHeight(x + c * beam, z - s * beam, time);
  const left = waveHeight(x - c * beam, z + s * beam, time);
  hull.position.y = scale * waveHeight(x, z, time);
  hull.rotation.set(
    Math.atan((scale * (stern - bow)) / (2 * keel)),
    0,
    Math.atan((scale * (right - left)) / (2 * beam)),
  );
}

export function waveContacts(level: number, time: { value: number }) {
  return (x: number, y: number, z: number) =>
    Math.abs(y - level) < 0.05 ? () => waveHeight(x, z, time.value) : undefined;
}

// A regular inner grid, then progressively longer cells out to the horizon.
// The vertex shader snaps the centre to a cell so travelling doesn't slide the waves.
export const gridStep = (mobile: boolean) => (mobile ? 1.5 : 0.75);
export function waterGrid(reach: number, mobile: boolean) {
  const step = gridStep(mobile);
  const inner = innerRadius / step;
  const rows = inner + (mobile ? 20 : 36);
  const grid = new PlaneGeometry(2 * rows, 2 * rows, 2 * rows, 2 * rows);
  const pos = grid.getAttribute("position");
  function stretch(n: number) {
    const edge = Math.max(0, Math.abs(n) - inner) / (rows - inner);
    return n * step + Math.sign(n) * edge ** 4 * (reach - rows * step);
  }
  for (let i = 0; i < pos.count; i++) pos.setXY(i, stretch(pos.getX(i)), stretch(pos.getY(i)));
  return grid;
}
