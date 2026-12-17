import { BufferGeometry, Float32BufferAttribute, RingGeometry, TorusGeometry } from "three";

// Paired rain grooves follow the curved tire surface and spin with the axle.
function tread() {
  const vertices: number[] = [];
  for (let i = 0; i < 32; i++) {
    for (const side of [-1, 1]) {
      for (const a of [0.08, 0.56, 1.04]) {
        for (const [u, v] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 0],
          [1, 1],
          [0, 1],
        ] as const) {
          const angle = a + u * 0.48;
          const t = (i * Math.PI) / 16 + angle * 0.1 - side * v * 0.023;
          const radius = 0.39 + 0.114 * Math.cos(angle);
          vertices.push(radius * Math.cos(t), radius * Math.sin(t), side * 0.114 * Math.sin(angle));
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export const motorcycleGeometries = {
  motoTire: new TorusGeometry(0.39, 0.11, 16, 48),
  motoTread: tread(),
  motoRim: new TorusGeometry(0.46, 0.04, 8, 32),
  motoDisc: new RingGeometry(0.32, 0.5, 32),
} as const;
export type MotorcycleShape = keyof typeof motorcycleGeometries;
