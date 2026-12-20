import {
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  type Object3D,
} from "three";

// Seven segments, clockwise from the top, with the centre bar last.
const masks = [0x3f, 6, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 7, 0x7f, 0x6f];
const segments = [
  [0, 1],
  [-1, 0.5],
  [-1, -0.5],
  [0, -1],
  [1, -0.5],
  [1, 0.5],
  [0, 0],
] as const;

export function r34Gauges(body: Object3D) {
  const tach = body.getObjectByName("r34-tach-pivot");
  const display = body.getObjectByName("r34-digital");
  if (!tach || !display) return;
  // The blank SPEED panel faces -Z, so the right-hand digit is at negative X.
  const digits = new InstancedMesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ color: "#e0fbff", side: DoubleSide, toneMapped: false }),
    21,
  );
  digits.name = "r34-kmh";
  digits.frustumCulled = false;
  digits.position.set(-0.516, 1.087, 0.791);
  digits.rotation.x = 0.343;
  display.add(digits);
  const matrix = new Matrix4();
  let last = -1;
  const update = (speed: number, rpm: number) => {
    // The donor needle starts between 0 and 1. Match the HUD's 0–8,000 rpm range.
    tach.rotation.z = (-20 + Math.min(1, Math.max(0, rpm)) * 204) * (Math.PI / 180);
    const kmh = Math.min(999, Math.round(Math.abs(speed) * 3.6));
    if (kmh === last) return;
    last = kmh;
    digits.count = 0;
    for (let place = 0; place < 3; place++) {
      const value = Math.floor(kmh / 10 ** place);
      if (place && !value) break;
      const mask = masks[value % 10]!;
      segments.forEach(([x, y], bit) => {
        if (!(mask & (1 << bit))) return;
        matrix.makeScale(x ? 0.0018 : 0.009, x ? 0.0078 : 0.0017, 1);
        matrix.setPosition((place - 1) * 0.015 + x * 0.005, y * 0.009, 0);
        digits.setMatrixAt(digits.count++, matrix);
      });
    }
    digits.instanceMatrix.needsUpdate = true;
  };
  update(0, 0);
  return {
    update,
    dispose() {
      tach.rotation.z = 0;
      digits.removeFromParent();
      digits.dispose();
      digits.geometry.dispose();
      digits.material.dispose();
    },
  };
}
