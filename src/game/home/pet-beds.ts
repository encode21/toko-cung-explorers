import type { FurnitureMesh, Point } from "./furniture-mesh.ts";

const tau = 2 * Math.PI;
const sides = [-1, 1];
const silk = "#fff9ee";

// Closed rings with soft square corners. Lift the back of the tray independently of the base.
function tray(
  m: FurnitureMesh,
  width: number,
  depth: number,
  profile: [number, number, number][],
  color: string,
) {
  const corner = (t: number): number => Math.sign(t) * Math.abs(t) ** 0.26;
  m.surface(
    32,
    profile.length - 1,
    (u, v) => {
      const [inset, base, rise] = profile[Math.round(v * (profile.length - 1))]!;
      const x = corner(Math.sin(tau * u)),
        z = corner(Math.cos(tau * u));
      return [x * (width - inset), base + (rise * (1 - z)) / 2, z * (depth - inset)];
    },
    color,
  );
}

function quilt(m: FurnitureMesh, large: boolean) {
  const width = large ? 0.81 : 0.436,
    depth = large ? 0.609 : 0.39;
  const base = large ? 0.304 : 0.145;
  const cloth = large ? "#fff4da" : "#8087db";
  const thread = large ? "#dbbc94" : "#b6c7ff";
  const fabric = (u: number, v: number, offset = 0): Point => {
    const x = u * 2 - 1,
      z = v * 2 - 1;
    const tuck = (q: number) => Math.max(0, (Math.abs(q) - 0.857) * 7);
    const cut = (tuck(x) + tuck(z)) ** 2;
    const bump = large ? 0.034 * (x * x + z * z) : 0.016 * (1 - x * x) * (1 - z * z);
    const y = base + bump - ((large ? 0.041 : 0.019) * cut) / 2;
    return [width * x * (1 - 0.017 * cut), y + offset, depth * z * (1 - 0.017 * cut)];
  };
  m.surface(14, 14, fabric, cloth);
  // Stitch each check along the same grid as the draped cover.
  for (let i = 1; i < 7; i++) {
    const half = i % 2 || large ? 0.012 : 0.028;
    const at = (u: number) => i / 7 + (2 * u - 1) * half;
    m.surface(2, 14, (u, v) => fabric(at(u), v, 0.0025), thread);
    m.surface(14, 2, (u, v) => fabric(u, at(v), 0.0035), thread);
  }
  for (const edge of [0, 1]) {
    for (const vertical of [false, true]) {
      const side = (u: number, v: number): Point => {
        const [x, y, z] = vertical ? fabric(edge, u) : fabric(u, edge);
        const bow = 1 + (large ? 0.022 : 0.014) * Math.sin(v * Math.PI) - 0.04 * v;
        return [x * bow, y * (1 - v) + (large ? 0.211 : 0.06) * v, z * bow];
      };
      m.surface(14, 3, side, cloth);
      for (let i = 1; i < 7; i++) {
        const half = i % 2 || large ? 0.012 : 0.028;
        m.surface(
          1,
          3,
          (u, v) => {
            const [x, y, z] = side(i / 7 + (2 * u - 1) * half, v);
            return [x * 1.005, y, z * 1.005];
          },
          thread,
        );
      }
    }
  }
}
function basket(m: FurnitureMesh) {
  tray(
    m,
    0.83,
    0.63,
    [
      [0.63, 0, 0],
      [0.09, 0, 0],
      [0.06, 0.026, 0],
      [0.01, 0.205, 0],
      [0.012, 0.224, 0],
      [0.63, 0.224, 0],
    ],
    "#ae713f",
  );
  tray(
    m,
    0.845,
    0.645,
    [
      [0.04, 0.16, 0],
      [0.009, 0.17, 0],
      [0, 0.2, 0],
      [0.012, 0.235, 0],
      [0.058, 0.238, 0],
    ],
    "#834821",
  );

  for (const sign of sides) {
    for (const center of [-0.5, 0, 0.5]) {
      for (const shift of [-0.055, 0, 0.055]) {
        m.rod(
          [center + shift, 0.17, 0.633 * sign],
          [center + shift + 0.03, 0.233, 0.637 * sign],
          0.026,
          "#d39a60",
          6,
        );
        m.rod(
          [0.836 * sign, 0.17, center * 0.65 + shift],
          [0.836 * sign, 0.232, center * 0.65 + shift + 0.03],
          0.026,
          "#d39a60",
          6,
        );
      }
    }
  }
  quilt(m, true);
}

function boneBed(m: FurnitureMesh) {
  const red = "#84374e";
  m.box(0, 0.044, 0, 0.84, 0.084, 0.75, red, 0.023);
  tray(
    m,
    0.51,
    0.46,
    [
      [0.21, 0, 0],
      [0.04, 0, 0],
      [0.01, 0.025, 0],
      [0, 0.047, 0],
      [0, 0.15, 0.19],
      [0.075, 0.15, 0.19],
      [0.08, 0.055, 0],
    ],
    red,
  );
  tray(
    m,
    0.512,
    0.462,
    [
      [0.08, 0.149, 0.19],
      [0.08, 0.176, 0.19],
      [0.067, 0.193, 0.19],
      [0.015, 0.193, 0.19],
      [0, 0.178, 0.19],
      [0, 0.149, 0.19],
    ],
    silk,
  );
  quilt(m, false);
  m.box(0, 0.084, 0.46, 0.146, 0.044, 0.018, silk);
  for (const x of sides)
    for (const y of sides)
      m.oval(x * 0.067, 0.084 + y * 0.022, 0.462, 0.061, 0.061, 0.024, silk, undefined, 8);
}

function paw(m: FurnitureMesh, ash: boolean) {
  const plush = ash ? "#67627d" : "#ffdf94";
  const pad = ash ? "#452f37" : "#854737";
  m.surface(
    24,
    12,
    (u, v) => {
      const angle = Math.PI * v;
      const soft = (n: number) => Math.sign(n) * Math.abs(n) ** 0.69;
      return [
        0.458 * soft(Math.sin(angle) * Math.sin(u * tau)),
        0.123 + 0.123 * soft(Math.cos(angle)),
        0.124 + 0.316 * soft(Math.sin(angle) * Math.cos(u * tau)),
      ];
    },
    plush,
  );
  for (const sign of sides) {
    m.oval(sign * 0.178, 0.119, -0.212, 0.4, 0.238, 0.522, plush, [0, -sign * 0.14, 0], 16);
    m.oval(sign * 0.37, 0.114, -0.058, 0.365, 0.228, 0.42, plush, [0, -sign * 0.41, 0], 16);
    m.oval(sign * 0.131, 0.233, -0.195, 0.114, 0.038, 0.146, pad, [0, -sign * 0.22, 0], 12);
    m.oval(sign * 0.297, 0.218, -0.096, 0.124, 0.045, 0.142, pad, [0, -sign * 0.48, 0], 12);
  }
  // Continuous stitched pad with three soft lobes.
  m.surface(
    32,
    5,
    (u, v) => {
      const a = u * tau;
      const r = (1 - 0.16 * Math.cos(3 * a)) * (1 - v);
      return [
        0.237 * r * Math.sin(a),
        0.207 + 0.065 * Math.sqrt(1 - (1 - v) ** 3),
        0.088 + 0.158 * r * Math.cos(a),
      ];
    },
    pad,
  );
}

function cave(m: FurnitureMesh, mint: boolean) {
  const cover = mint ? "#79e0bc" : "#abc44a",
    liner = mint ? "#c5f3bf" : "#ccdf73";
  const seat = mint ? "#406b73" : "#627532";
  const arch = (u: number, inside: boolean): [number, number] => {
    const angle = Math.PI * u;
    return [
      (inside ? 0.445 : 0.495) * Math.cos(angle),
      0.336 + Math.sin(angle) * (inside ? 0.45 : 0.496),
    ];
  };
  const contour: [number, number][] = [
    [0.495, 0.002],
    [0.495, 0.336],
  ];
  for (let i = 1; i <= 24; i++) contour.push(arch(i / 24, false));
  contour.push([-0.495, 0.002]);
  m.panel(contour, -0.42, 0.055, cover);
  // Bridge the rounded tray corners to the straight back of the hood.
  for (const sign of sides) {
    m.box(sign * 0.466, 0.079, -0.307, 0.057, 0.156, 0.185, cover, 0.005);
  }
  m.surface(
    24,
    1,
    (u, v) => {
      const [x, y] = arch(u, true);
      return [x, y * (1 - v) + 0.15 * v, -0.39];
    },
    liner,
  );
  for (const inside of [false, true]) {
    const point = (u: number, v: number): Point => {
      const [x, y] = arch(u, inside);
      return [x, y, -0.393 + v * (0.515 + 0.106 * Math.sin(Math.PI * u))];
    };
    m.surface(24, 3, point, inside ? liner : cover);
    for (const sign of sides) {
      m.surface(
        2,
        6,
        (u, v) => [
          sign * (inside ? 0.445 : 0.495),
          0.155 + 0.181 * v,
          -0.393 + (0.515 + 0.15 * (1 - v) ** 3) * u,
        ],
        inside ? liner : cover,
      );
    }
  }
  for (const sign of sides)
    m.surface(
      1,
      6,
      (u, v) => [sign * (0.445 + 0.05 * u), 0.155 + 0.181 * v, 0.122 + 0.15 * (1 - v) ** 3],
      cover,
    );
  m.surface(
    24,
    1,
    (u, v) => {
      const [x, y] = arch(u, v === 1);
      return [x, y, 0.122 + 0.106 * Math.sin(Math.PI * u)];
    },
    cover,
  );
  m.box(0, 0.055, 0, 0.887, 0.106, 0.771, cover, 0.045);
  tray(
    m,
    0.495,
    0.451,
    [
      [0.21, 0, 0],
      [0.026, 0, 0],
      [0.002, 0.018, 0],
      [0, 0.15, 0],
      [0.005, 0.16, 0],
      [0.043, 0.16, 0],
      [0.05, 0.14, 0],
      [0.05, 0.042, 0],
    ],
    cover,
  );
  m.box(0, 0.121, 0, 0.872, 0.114, 0.788, seat, 0.066);
  for (const x of sides)
    for (const z of sides) m.pillow(0.213 * x, 0.146, 0.19 * z, 0.44, 0.095, 0.404, seat);
  m.box(0, 0.078, 0.451, 0.16, 0.074, 0.012, "#fff2d8", 0.006);
}

function roundBed(m: FurnitureMesh, green: boolean) {
  const peel = green ? "#08ca75" : "#ee886b",
    rim = green ? "#16e984" : "#ffa183";
  const flesh = green ? "#edee85" : "#fff3ba",
    foot = green ? "#116251" : "#974330";
  for (const x of sides)
    for (const z of sides) m.disc(0.228 * x, 0.046, 0.228 * z, 0.073, 0.092, 0.073, foot, 10);
  m.disc(0, 0.133, 0, 0.887, 0.116, 0.887, peel, 32);
  m.disc(0, 0.232, 0, 0.769, 0.151, 0.769, flesh, 32);
  const edge = (u: number, v: number): Point => {
    const angle = 0.321 * Math.PI + u * 1.358 * Math.PI;
    const radius = 0.412 + 0.033 * Math.cos(tau * v);
    return [Math.sin(angle) * radius, 0.251 + 0.131 * Math.sin(tau * v), Math.cos(angle) * radius];
  };
  m.surface(26, 12, edge, peel);
  for (const end of [0, 1])
    m.surface(
      12,
      1,
      (u, v) => {
        const [x, y, z] = edge(end, u);
        return v
          ? [(x * 0.412) / Math.hypot(x, z), 0.251, (z * 0.412) / Math.hypot(x, z)]
          : [x, y, z];
      },
      peel,
    );
  const piping = (r: number, y: number, a: number, b: number, color: string, diameter: number) => {
    const points = Array.from({ length: 30 }, (_, i): Point => {
      const t = (a + ((b - a) * i) / 29) * Math.PI;
      return [Math.sin(t) * r, y, Math.cos(t) * r];
    });
    m.tube(points, diameter, color, 8);
    for (const p of [points[0]!, points[29]!])
      m.oval(...p, diameter, diameter, diameter, color, undefined, 8);
  };
  piping(0.415, 0.366, 0.32, 1.68, rim, 0.089);
  piping(0.383, 0.306, 0, 2, green ? "#aaba4a" : "#fbb685", 0.016);
  for (let i = 0; i < 8; i++) {
    const t = (tau * i) / 8;
    m.oval(
      0.144 * Math.sin(t),
      0.308,
      0.144 * Math.cos(t),
      0.022,
      0.008,
      0.069,
      green ? "#d0ce57" : "#f8d58c",
      [0, t, 0],
      8,
    );
  }
}

function bowBed(m: FurnitureMesh) {
  const chocolate = "#38242e",
    ribbon = "#674135";
  const arc = (u: number, r: number, h: number): Point => {
    const t = u * tau;
    return [r * Math.sin(t), 0.28 - 0.099 * Math.cos(t) + h, r * Math.cos(t)];
  };
  m.disc(0, 0.063, 0, 0.79, 0.126, 0.79, chocolate, 36);
  const profile: [number, number][] = [
    [0.38, 0.056],
    [0.398, 0.04],
    [0.458, -0.016],
    [0.41, 0.005],
    [0.35, 0.01],
    [0.34, 0.01],
  ];
  m.surface(
    36,
    profile.length - 1,
    (u, v) => {
      const [r, h] = profile[Math.round(v * (profile.length - 1))]!;
      const [x, y, z] = arc(u, r, h);
      return [x, v < 0.4 || v === 1 ? h : y, z];
    },
    chocolate,
  );
  m.disc(0, 0.139, 0, 0.724, 0.107, 0.724, "#845046", 36);
  const fur = (u: number, v: number): Point => {
    const at = 0.04 + u * 0.92;
    const thickness = Math.min(1, 0.55 + Math.min(u, 1 - u) * 6);
    return arc(
      at,
      0.424 + thickness * 0.092 * Math.cos(tau * v),
      thickness * 0.116 * Math.sin(tau * v),
    );
  };
  m.surface(36, 12, fur, "#ffebde");
  for (const i of [0, 1])
    m.surface(12, 1, (u, v) => (v ? arc(0.04 + i * 0.92, 0.424, 0) : fur(i, u)), "#ffebde");
  m.pillow(0, 0.355, -0.214, 0.49, 0.406, 0.127, chocolate, [-0.259, 0, 0]);
  for (const s of sides) {
    const y = 0.383 - s * 0.044;
    const stamp = (x: number, h: number, r: number) => {
      m.oval(
        s * 0.078 + x,
        h,
        -0.149 - (h - 0.355) * 0.27,
        r,
        r,
        0.024,
        "#ffdca3",
        [-0.259, 0, 0],
        10,
      );
    };
    stamp(0, y, 0.078);
    for (const i of [-1, 0, 1]) stamp(i * 0.036, y + (i ? 0.045 : 0.061), 0.024);
    m.pillow(0.107 * s, 0.178, 0.432, 0.171, 0.177, 0.082, ribbon, [0, s * 0.31, 0]);
  }
  m.box(0, 0.169, 0.464, 0.111, 0.1, 0.082, ribbon, 0.022);
}

function flower(m: FurnitureMesh) {
  for (let i = 0; i < 5; i++) {
    const t = (i * tau) / 5;
    m.oval(
      Math.sin(t) * 0.288,
      0.101,
      Math.cos(t) * 0.288,
      0.478,
      0.202,
      0.445,
      "#5ad4bc",
      [0, t, 0],
      16,
    );
  }
  m.oval(0, 0.13, 0, 0.54, 0.211, 0.54, "#ecffad", undefined, 20);
}

export const petBeds: Record<string, (m: FurnitureMesh) => void> = {
  petkasurbesar: basket,
  petkrem: (m) => paw(m, false),
  petabu: (m) => paw(m, true),
  petguamint: (m) => cave(m, true),
  petguahijau: (m) => cave(m, false),
  petacar: (m) => roundBed(m, true),
  petpersik: (m) => roundBed(m, false),
  petpita: bowBed,
  pettulang: boneBed,
  petbunga: flower,
};
