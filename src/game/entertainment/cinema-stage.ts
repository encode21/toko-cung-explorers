import { FurnitureMesh } from "../home/furniture-mesh.ts";

// One static mesh for the three lobby figures. Local -Z faces the visitor.
export function cinemaStage() {
  const m = new FurnitureMesh();
  const cream = "#fff1d0",
    ink = "#241c2c",
    orange = "#ff9037",
    blue = "#3a96b9",
    yellow = "#ffcd57";
  for (const x of [-1.61, 0, 1.61]) {
    m.disc(x, 0.059, 0, 1.18, 0.118, 0.92, ink);
    m.disc(x, 0.118, 0, 1.135, 0.04, 0.878, yellow);
  }
  // Oyen, in front of the kite poster.
  const cat = 1.61;
  m.oval(cat, 0.487, 0, 0.56, 0.714, 0.52, orange);
  m.oval(cat, 0.46, -0.111, 0.398, 0.57, 0.382, cream);
  m.oval(cat, 0.962, 0, 0.887, 0.76, 0.719, orange, undefined, 18);
  m.oval(cat, 0.854, -0.249, 0.64, 0.418, 0.271, cream);
  m.oval(cat, 0.884, -0.378, 0.1, 0.056, 0.06, "#9b443a");
  m.tube(
    [
      [cat + 0.205, 0.245, 0.1],
      [cat + 0.48, 0.266, 0.11],
      [cat + 0.533, 0.492, 0.042],
      [cat + 0.5, 0.628, 0.03],
    ],
    0.133,
    orange,
  );
  m.oval(cat + 0.5, 0.628, 0.03, 0.135, 0.177, 0.133, cream);
  m.disc(cat, 0.624, 0, 0.573, 0.093, 0.55, "#e22e45");
  m.oval(cat, 0.586, -0.281, 0.127, 0.131, 0.075, yellow);
  for (const side of [-1, 1]) {
    m.panel(
      [
        [cat + side * 0.078, 1.149],
        [cat + side * 0.381, 1.47],
        [cat + side * 0.377, 1.023],
      ],
      0.012,
      0.227,
      orange,
    );
    m.panel(
      [
        [cat + side * 0.208, 1.19],
        [cat + side * 0.344, 1.374],
        [cat + side * 0.33, 1.136],
      ],
      -0.11,
      0.032,
      "#ee7858",
    );
    m.oval(cat + side * 0.166, 0.99, -0.331, 0.088, 0.115, 0.068, ink);
    m.oval(cat + side * 0.166 - 0.012, 1.011, -0.365, 0.028, 0.033, 0.016, cream);
    m.oval(cat + side * 0.182, 0.214, -0.105, 0.223, 0.172, 0.284, cream);
    m.oval(cat + side * 0.266, 0.456, -0.09, 0.138, 0.34, 0.172, orange, [0, 0, side * 0.3]);
  }
  // A little city robot with an illuminated visor.
  m.box(0, 0.608, 0, 0.533, 0.51, 0.427, blue, 0.07);
  m.box(0, 0.62, -0.22, 0.34, 0.228, 0.036, ink, 0.014);
  m.box(0, 0.613, -0.244, 0.238, 0.056, 0.019, yellow);
  m.box(0, 1.089, 0, 0.877, 0.614, 0.642, cream, 0.155);
  m.box(0, 1.073, -0.263, 0.807, 0.472, 0.24, ink, 0.104);
  m.rod([0, 1.39, 0], [0, 1.529, 0], 0.035, ink);
  m.oval(0, 1.547, 0, 0.13, 0.13, 0.13, "#ff5349");
  for (const s of [-1, 1]) {
    m.oval(0.153 * s, 1.095, -0.382, 0.092, 0.158, 0.044, "#62f5ef");
    m.oval(0.449 * s, 1.098, 0, 0.143, 0.313, 0.323, yellow);
    m.rod(
      [s * 0.262, 0.689, 0],
      [s > 0 ? 0.426 : -0.587, s > 0 ? 0.435 : 0.921, -0.11],
      0.111,
      ink,
    );
    m.oval(s > 0 ? 0.426 : -0.587, s > 0 ? 0.406 : 0.93, -0.11, 0.188, 0.219, 0.195, cream);
    m.box(0.16 * s, 0.252, -0.036, 0.259, 0.248, 0.394, cream, 0.045);
  }
  // A whale, with a little water plume.
  const x = -1.61;
  m.oval(x, 0.571, 0, 0.967, 0.858, 0.772, blue, undefined, 16);
  m.oval(x, 0.425, -0.063, 0.87, 0.538, 0.707, cream);
  m.oval(x, 0.566, -0.406, 0.145, 0.049, 0.03, ink);
  for (const s of [-1, 1]) {
    m.oval(x + 0.195 * s, 0.629, -0.346, 0.083, 0.105, 0.063, ink);
    m.oval(x + 0.285 * s, 0.555, -0.32, 0.093, 0.048, 0.04, "#ff9782");
    m.oval(x + 0.445 * s, 0.395, 0.02, 0.355, 0.155, 0.209, blue, [0, 0, -s * 0.48]);
    m.tube(
      [
        [x, 0.935, 0],
        [x + s * 0.057, 1.125, 0],
        [x + s * 0.147, 1.19, 0],
        [x + s * 0.237, 1.164, 0],
      ],
      0.061,
      "#4ed6ed",
    );
    m.oval(x + s * 0.251, 1.134, 0, 0.107, 0.135, 0.102, "#4ed6ed");
  }
  return m.finish();
}
