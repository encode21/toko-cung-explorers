import { FurnitureMesh } from "../home/furniture-mesh";

// A single batched charcoal grill, with a pair of teak shelves and grilled corn.
function buildGrill() {
  const m = new FurnitureMesh();
  const enamel = "#136861",
    iron = "#263443",
    wood = "#bf7444",
    chrome = "#a7bcc0";
  m.box(0, 0.69, 0, 1.26, 0.34, 0.76, enamel, 0.085);
  m.box(0, 0.87, 0, 1.29, 0.06, 0.78, iron, 0.03);
  m.box(0, 0.9, 0, 1.16, 0.025, 0.66, "#c04a21");
  m.box(0, 0.22, 0, 1.12, 0.06, 0.62, iron);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) m.box(side * 0.49, 0.3, end * 0.25, 0.082, 0.6, 0.082, iron);
    m.box(side * 0.74, 0.79, 0, 0.38, 0.09, 0.53, chrome);
    for (const x of [0.73, 0.92]) m.box(side * x, 0.861, 0, 0.176, 0.065, 0.73, wood, 0.018);
    m.rod([side * 0.34, 0.7, 0.36], [side * 0.34, 0.7, 0.426], 0.119, chrome);
    m.rod([side * 0.34, 0.7, 0.424], [side * 0.34, 0.7, 0.45], 0.08, iron);
  }
  for (let i = -8; i <= 8; i++) m.box(i * 0.07, 0.919, 0, 0.036, 0.032, 0.69, iron);
  for (const x of [-0.34, 0, 0.34]) {
    m.rod([x, 1, -0.21], [x, 1, 0.21], 0.137, "#ffc238", 10);
    for (let i = -2; i <= 2; i++)
      m.rod([x, 1, i * 0.08], [x, 1, i * 0.08 + 0.02], 0.143, "#b95f22", 10);
    m.rod([x, 1, -0.36], [x, 1, -0.21], 0.024, wood);
  }
  m.disc(-0.82, 0.914, 0, 0.335, 0.044, 0.335, "#fff1de");
  for (const z of [-0.14, 0.12]) {
    m.disc(0.83, 1, z, 0.118, 0.214, 0.118, z < 0 ? "#d95134" : "#f0b132");
    m.disc(0.83, 1.143, z, 0.055, 0.077, 0.055, "#fff1de");
  }
  return m.finish();
}

export const grillGeometry = buildGrill();
