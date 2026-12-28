import { FurnitureMesh, type Point } from "../home/furniture-mesh.ts";

// Each section runs from the centre of the keel, over the rub rail, to the centre of the deck.
export function jetSkiGeometry(accent: string) {
  const m = new FurnitureMesh();
  const rubber = "#101321",
    carbon = "#262838",
    bevel = "#414658",
    vinyl = "#282934",
    steel = "#84929f";

  // Hard chines on the sides, swept bow, and a low step at the transom.
  function loft(rows: Point[][], colors: string[]) {
    for (const side of [-1, 1]) {
      const point = (row: number, col: number): Point => {
        const [x, y, z] = rows[row]![col]!;
        return [x * side, y, z];
      };
      colors.forEach((color, i) => {
        m.surface(
          1,
          rows.length - 1,
          (u, v) => point(Math.round(v * (rows.length - 1)), i + (side === 1 ? u : 1 - u)),
          color,
        );
      });
      for (const end of [0, rows.length - 1]) {
        m.surface(
          1,
          colors.length,
          (u, v) => {
            const p = point(end, Math.round(v * colors.length));
            return [(end === 0 ? 1 - u : u) * p[0], p[1], p[2]];
          },
          carbon,
        );
      }
    }
  }

  const sections: Point[] = [
    [-1.7, 0.49, 0.26],
    [-1.54, 0.59, 0.29],
    [-1.17, 0.65, 0.32],
    [-0.4, 0.69, 0.32],
    [0.26, 0.695, 0.36],
    [0.86, 0.61, 0.47],
    [1.31, 0.43, 0.54],
    [1.61, 0.2, 0.56],
    [1.73, 0.019, 0.54],
  ];
  loft(
    sections.map(([z, w, y]) => {
      const rake = Math.max(0, z - 0.5) * 0.39;
      return [
        [0, -0.23 + rake, z - rake],
        [w * 0.8, 0.035 + rake * 0.45, z - rake * 0.4],
        [w * 0.955, y - 0.14, z - 0.05],
        [w, y - 0.092, z],
        [w, y - 0.062, z],
        [w * 0.97, y, z],
        [w * 0.88, y + 0.024, z],
        [0, y + 0.024, z],
      ];
    }),
    [carbon, rubber, bevel, accent, rubber, carbon, vinyl],
  );

  // Narrow saddle with a raised pillion, mounted on the colour-matched cowling.
  const cowl: Point[] = [
    [-1.36, 0.19, 0.57],
    [-1.15, 0.27, 0.61],
    [-0.48, 0.3, 0.54],
    [0.06, 0.335, 0.57],
    [0.33, 0.51, 0.82],
    [0.67, 0.495, 0.84],
    [1.2, 0.326, 0.66],
    [1.61, 0.06, 0.56],
  ];
  loft(
    cowl.map(([z, w, h]) => {
      const y = 0.31 + Math.max(0, z - 0.16) * 0.165;
      return [
        [0, y, z],
        [w, y, z],
        [w * 0.94, h - 0.13, z],
        [w * 0.72, h - 0.04, z],
        [w * 0.58, h, z],
        [0, h + 0.023, z],
      ];
    }),
    [rubber, accent, carbon, accent, carbon],
  );
  const seat: Point[] = [
    [-1.48, 0.14, 0.81],
    [-1.27, 0.27, 0.75],
    [-0.96, 0.28, 0.705],
    [-0.74, 0.26, 0.76],
    [-0.61, 0.247, 0.75],
    [-0.44, 0.25, 0.627],
    [-0.04, 0.215, 0.64],
    [0.19, 0.18, 0.776],
    [0.3, 0.12, 0.79],
  ];
  loft(
    seat.map(([z, w, h]) => [
      [0, h - 0.21, z],
      [w * 0.91, h - 0.17, z],
      [w, h - 0.086, z],
      [w, h - 0.063, z],
      [w * 0.83, h, z],
      [0, h + 0.026, z],
    ]),
    [rubber, rubber, accent, carbon, vinyl],
  );

  for (const side of [-1, 1]) {
    m.box(0.452 * side, 0.36, -0.41, 0.213, 0.055, 1.28, rubber, 0.026);
    for (let i = 0; i < 8; i++)
      m.box(0.452 * side, 0.39, -0.95 + i * 0.14, 0.18, 0.013, 0.036, bevel);
    m.rod([side * 0.31, 0.514, -1.21], [side * 0.21, 0.65, -1.39], 0.055, bevel);
    m.rod([0, 1.04, 0.23], [side * 0.31, 1.047, 0.16], 0.049, steel);
    m.rod([side * 0.214, 1.045, 0.18], [side * 0.414, 1.067, 0.121], 0.079, rubber);
    m.rod([side * 0.4, 1.067, 0.124], [side * 0.427, 1.067, 0.117], 0.084, accent);
    m.rod([side * 0.156, 0.73, 1.04], [side * 0.046, 0.604, 1.515], 0.031, accent);
    for (let i = 0; i < 3; i++)
      m.box(
        side * (0.39 - i * 0.021),
        0.764 - i * 0.038,
        0.74 + i * 0.127,
        0.115,
        0.028,
        0.052,
        rubber,
        0,
        [0.32, 0, side * -0.57],
      );
  }
  m.box(0, 0.912, 0.33, 0.225, 0.38, 0.2, carbon, 0.048, [0.55, 0, 0]);
  m.box(0, 1.035, 0.225, 0.29, 0.143, 0.158, rubber, 0.049, [0.51, 0, 0]);
  m.box(0, 1.066, 0.157, 0.172, 0.073, 0.016, "#68c8cb", 0, [0.51, 0, 0]);
  m.box(0, 0.303, -1.52, 0.88, 0.065, 0.303, rubber, 0.02);
  m.rod([0, 0.5, -1.35], [0, 0.473, -1.56], 0.075, carbon);
  m.rod([-0.21, 0.473, -1.56], [0.21, 0.473, -1.56], 0.081, bevel);
  m.box(0, 0.211, -1.71, 0.23, 0.042, 0.044, "#e74343");
  return m.finish();
}
