import { BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils } from "three";
import { stud } from "./pegasus-armor";
import { articulate, Pieces } from "./pieces";

type V = [number, number, number];
const { smoothstep } = MathUtils;

// Shift the bands between neighbouring vanes. All the colour is baked into
// the mesh so the shoulder and wrist still need only one draw each.
const palette = (...stops: string[]) => stops.map((hex) => new Color(hex));
const flights = [
  palette("#ffe7a4", "#c3e8bd", "#79d8f2", "#c2b6ed", "#f8b6cb", "#ffdec8"),
  palette("#ffda95", "#93e4d1", "#96d8fa", "#f7b5d8", "#ffd5ad", "#ffe5be"),
  palette("#ffdfb8", "#ceebac", "#80d8ef", "#b7bbf0", "#ffb8c3", "#ffced8"),
  palette("#fff1bf", "#f8c9ad", "#d5b9ef", "#8ed3fa", "#97e4d7", "#fff1d0"),
];
const pearl = palette("#ffefce", "#fffdf6", "#e7efff");
const gold = palette("#bd712a", "#f7bb64", "#ffe8a9");
const sun = palette("#ffdda3", "#fff0c7", "#f2b866");

// The shaft follows a swept arc. The narrow leading vane rolls up while the
// broader trailing vane slides under its neighbour. Separate top and bottom
// normals keep the thin rim sharp, even against a bright sky.
function feather(
  batch: Pieces,
  side: number,
  root: V,
  bow: V,
  end: V,
  width: number,
  colors: Color[],
  primary = false,
) {
  if (batch.poseOnly) return;
  const positions: number[] = [],
    indices: number[] = [],
    paint: number[] = [];
  const shade = new Color(),
    band = new Color();
  const endColor = colors[colors.length - 1]!;
  const cross = [-1, -0.18, 0, 0.18, 1];
  const count = cross.length;
  const steps = primary ? 9 : 6;
  for (const face of [-1, 1]) {
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        u = 1 - t;
      const at = (a: 0 | 1 | 2) => u * u * root[a] + 2 * t * u * bow[a] + t * t * end[a];
      const x = at(0),
        y = at(1),
        z = at(2);
      const dx = u * (bow[0] - root[0]) + t * (end[0] - bow[0]);
      const dz = u * (bow[2] - root[2]) + t * (end[2] - bow[2]);
      const span =
        width *
        (0.215 + 0.785 * smoothstep(t, -0.072, 0.265)) *
        (1 - 0.128 * t - 0.872 * smoothstep(t, primary ? 0.665 : 0.415, 1.095));
      const scale = span / Math.hypot(dx, dz);
      const rise = j === 0 ? 0 : face * (primary ? 0.135 : 0.175);
      const stop = t * (colors.length - 1);
      const index = Math.floor(stop);
      band.copy(colors[index]!).lerp(colors[index + 1]!, stop - index);
      for (const k of cross) {
        const edge = Math.abs(k);
        // Slight splits in the trailing vane break up the silhouette.
        const split = primary && k === -1 && j === (end[0] > 0.93 ? 7 : 6) ? 0.22 : 0;
        const offset = (k - 0.18 * edge + split) * scale;
        const arch = (rise * (1 - edge) - 0.085 * edge * edge + 0.13 * k) * span;
        const n = positions.length / 3;
        positions.push(side * (x - offset * dz), y + arch, z + offset * dx);
        shade.copy(band);
        shade.multiplyScalar(1 - 0.188 * edge + 0.055 * k + (k === 0 ? 0.136 : 0));
        paint.push(shade.r, shade.g, shade.b);
        if (j && k !== -1) {
          const a = n - count - 1;
          if (face === side) indices.push(a, a + 1, n, a, n, n - 1);
          else indices.push(a, n, a + 1, a, n - 1, n);
        }
      }
    }
    // End each vane in one point rather than a blunt cross section.
    const apex = positions.length / 3;
    positions.push(side * end[0], end[1], end[2]);
    paint.push(endColor.r, endColor.g, endColor.b);
    for (let a = apex - count; a < apex - 1; a++) {
      if (face === side) indices.push(a, a + 1, apex);
      else indices.push(a, apex, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  batch.geometry(g, "#ffffff");
  g.getAttribute("color").array.set(paint);
}

function epaulet(arm: Pieces, i: number) {
  // From the shoulder, curl around the outer coverts on the underside.
  // Keep the pearls seated in the band, clear of the moving wrist.
  const curl: V[] = [
    [0.054 * i, -0.106, 0.055],
    [0.176 * i, -0.096, 0.006],
    [0.311 * i, -0.094, 0.019],
    [0.445 * i, -0.088, 0.071],
    [0.55 * i, -0.077, 0.041],
    [0.59 * i, -0.102, -0.057],
  ];
  arm.loft(
    "#ae5d22",
    [
      [0, -0.035, 0.071, 0, 0],
      ...curl.map(([x, y, z]): [number, number, number, number, number] => [x, y, z, 0.044, 0.044]),
      [0.557 * i, -0.123, -0.151, 0, 0],
    ],
    8,
    (_x, y) => ["#ffdd8c", smoothstep(-y, 0.065, 0.132)],
    { subdivisions: 2 },
  );
  for (const [x, y, z] of curl) {
    stud(arm, "#fff9ed", [x, y - 0.04, z], [0.024, 0.021, 0.024]);
  }
}

export function featherWing(body: Group, i: number, stage: number, pinions: number) {
  const arm = new Pieces(),
    fan = new Pieces();
  const armored = stage === 3;
  // The leading edge stays buried in the shoulder, even on a foal.
  arm.loft(
    armored ? "#e5a451" : "#fffefd",
    [
      [-0.113 * i, -0.043, 0, 0.043, 0.058],
      [0.018 * i, 0.003, 0, 0.117, 0.12],
      [0.148 * i, 0.047, 0.046, 0.121, 0.114],
      [0.302 * i, 0.073, 0.081, 0.115, 0.118],
      [0.487 * i, 0.086, 0.078, 0.077, 0.099],
      [0.602 * i, 0.084, 0.066, 0.041, 0.052],
      [0.657 * i, 0.076, 0.049, 0, 0],
    ],
    10,
  );
  if (armored) epaulet(arm, i);

  // Overlap the long secondaries with shorter sculpted coverts. Their tips
  // sweep along the flank when folded and fan backwards when extended.
  for (let j = 0; j < 6; j++) {
    const f = j / 5,
      x = 0.025 + f * 0.46;
    const reach = 0.253 + 0.155 * f + 0.061 * Math.sin(f * Math.PI);
    feather(
      arm,
      i,
      [x, 0.056, 0.085],
      [x + 0.022, 0.013, -0.243],
      [x + 0.333 + 0.09 * f, 0.026, -reach],
      0.126,
      flights[j % flights.length]!,
    );
    feather(
      arm,
      i,
      [x, 0.005, 0.081],
      [x + 0.059, -0.134, -0.08],
      [x + 0.333, -0.092, 0.042 - reach * 0.99],
      0.124,
      flights[j % flights.length]!,
    );
  }
  for (let j = 0; j < 4; j++) {
    const x = 0.024 + 0.116 * j;
    feather(
      arm,
      i,
      [x, 0.019, 0.095],
      [x + 0.062, -0.148, -0.076],
      [x + 0.34, -0.123, -0.151 - 0.024 * j],
      0.098,
      armored ? gold : pearl,
    );
  }
  for (let j = 0; j < 4; j++) {
    const x = 0.024 + j * 0.119;
    feather(
      arm,
      i,
      [x, 0.068, 0.042],
      [x + 0.047, 0.153, -0.167],
      [x + 0.364, 0.045, -0.213 - 0.051 * j],
      0.123,
      armored ? sun : pearl,
    );
  }
  // Splay the outer flight feathers and
  // curve the inner ones back into the trailing edge.
  for (let j = 0; j < pinions; j++) {
    const f = j / (pinions - 1);
    const reach = 1.053 - 0.163 * f - 0.489 * f * f + 0.018 * Math.sin(j * 2.23);
    const y = 0.029 - 0.094 * f;
    feather(
      fan,
      i,
      [-0.09, y, -0.38 * f],
      [0.532 - 0.25 * f, y + 0.039, -0.104 - 0.584 * f],
      [
        reach,
        y + 0.128 * (1 - f) + 0.026 * Math.sin(j * 1.75),
        0.169 - 0.904 * f - 0.012 * Math.sin(j * 1.96),
      ],
      0.115 + 0.036 * (3 - stage),
      flights[j % flights.length]!,
      true,
    );
    if (j < pinions - 1) {
      feather(
        fan,
        i,
        [-0.085, y - 0.028, 0.047 - 0.308 * f],
        [0.198, y - 0.114, 0.155 - 0.62 * f],
        [0.398 - 0.181 * f * f, y - 0.116, 0.047 - 0.496 * f],
        0.111 + 0.022 * (3 - stage),
        armored ? sun : pearl,
      );
    }
  }
  const wing = arm.attach(body, [0.185 * i, 0.104, 0.214]);
  wing.name = i > 0 ? "WingLeft" : "WingRight";
  const wrist = new Group();
  wrist.position.set(0.527 * i, 0.059, 0.031);
  wrist.scale.x = 0.31 + 0.23 * stage;
  const { skin, bones } = articulate(
    fan,
    [
      [0, 0, 0],
      [0.38 * i, 0, 0],
    ],
    (x, _y, z) => smoothstep(Math.hypot(x, z), 0.34, 1.06),
    1.32,
  );
  skin.name = wing.name + "Remiges";
  wrist.add(skin);
  wing.add(wrist);
  return { i, wing, wrist, flex: bones[1]!, skeleton: skin.skeleton };
}
