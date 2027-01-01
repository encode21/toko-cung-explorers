import {
  BufferGeometry,
  type Quaternion,
  LatheGeometry,
  Vector2,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from "three";
import type { VehicleSeatDefinition } from "../../vehicles/definitions";
import { LOCK_DEGREES } from "../../vehicles/car-controls";

// Loft elliptical sections along the palm and curled fingers. Millimetres in a
// grip frame: +X outboard, +Y along the rim, +Z towards the windscreen.
type Section = [x: number, y: number, z: number, width: number, height: number];
function handGeometry() {
  const vertices: number[] = [],
    tones: number[] = [],
    faces: number[] = [];
  function loft(sections: Section[], across = new Vector3(0, 1, 0), warmth = 0) {
    const path = new CatmullRomCurve3(sections.map(([x, y, z]) => new Vector3(x, y, z)));
    const sides = 16,
      steps = (sections.length - 1) * 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const point = path.getPoint(t);
      const tangent = path.getTangent(t);
      const side = new Vector3().crossVectors(across, tangent).normalize();
      const up = new Vector3().crossVectors(tangent, side);
      const j = Math.min(Math.floor(i / 3), sections.length - 2);
      const a = sections[j]!,
        b = sections[j + 1]!;
      const width = MathUtils.lerp(a[3], b[3], i / 3 - j);
      const height = MathUtils.lerp(a[4], b[4], i / 3 - j);
      const start = vertices.length / 3;
      for (let k = 0; k < sides; k++) {
        const angle = (2 * Math.PI * k) / sides;
        const p = point
          .clone()
          .addScaledVector(side, width * Math.cos(angle))
          .addScaledVector(up, height * Math.sin(angle));
        vertices.push(p.x * 0.001, p.y * 0.001, p.z * 0.001);
        // Contact shade around the rim and a warmer fingertip falloff.
        const gap = Math.hypot(p.x, p.z);
        const shade = 0.62 + 0.38 * MathUtils.smoothstep(gap, 19, 42);
        tones.push(shade, shade * (1 - warmth * t), shade * (1 - warmth * t));
        if (i) {
          const here = start + k,
            next = start + ((k + 1) % sides);
          faces.push(here - sides, next - sides, here, here, next - sides, next);
        }
      }
    }
  }
  loft([
    [40, -43, -100, 0, 0],
    [38, -39, -88, 31, 32],
    [33, -29, -70, 34, 39],
    [28, -17, -54, 36, 44],
    [26, -7, -38, 32, 47],
    [29, -2, -21, 24, 48],
    [35, 0, -5, 18, 46],
    [36, 0, 9, 14, 44],
    [32, 0, 19, 4, 37],
    [31, 0, 21, 0, 0],
  ]);
  // Index to little finger. The fingertips curl behind the inside of the rim.
  for (let i = 0; i < 4; i++) {
    const y = 34 - i * 22,
      r = [12, 12, 11, 9.5][i]!;
    const tip = [1, 0, 2, 6][i]!;
    loft(
      [
        [34, y, -16, 0, 0],
        [39, y, -5, r + 2, r],
        [38, y, 11, r + 2, r],
        [31, y + 1, 25, r + 1, r],
        [13, y + 1, 34, r, r - 1],
        [-6, y + 2, 35, r, r - 1],
        [-23, y + 2, 27, r - 1, r - 2],
        [-28, y, 15 + tip, r - 1, r - 2],
        [-27, y, 9 + tip, r - 3, r - 4],
        [-26, y, 6 + tip, 0, 0],
      ],
      undefined,
      0.16,
    );
  }
  // The thumb rests across the near side instead of following the fingers.
  loft(
    [
      [23, -16, -53, 0, 0],
      [13, 0, -47, 19, 22],
      [2, 19, -41, 18, 20],
      [-13, 34, -32, 16, 17],
      [-20, 46, -28, 14, 14],
      [-23, 58, -22, 13, 13],
      [-24, 65, -16, 11, 11],
      [-24, 69, -12, 7, 8],
      [-24, 71, -10, 0, 0],
    ],
    new Vector3(1, 0, 0),
    0.11,
  );
  // Slightly raised nail plate on the driver's side of the thumb.
  const nailStart = tones.length;
  loft(
    [
      [-21, 58, -35, 0, 0],
      [-22, 60, -34, 1.6, 5.5],
      [-23, 65, -31, 2.2, 7.5],
      [-24, 70, -26, 2.2, 7],
      [-24, 73, -22, 1, 5],
      [-24, 74, -21, 0, 0],
    ],
    new Vector3(1, 0, 0),
  );
  for (let i = nailStart; i < tones.length; i += 3) {
    tones[i] = 1.22;
    tones[i + 1] = 1.04;
    tones[i + 2] = 1.08;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(tones, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export function createDriverHands(radius: number, skin: string, sleeve: string) {
  const root = new Group();
  const grip = handGeometry();
  const skinMaterial = new MeshStandardMaterial({ color: skin, roughness: 0.76 });
  const palmMaterial = skinMaterial.clone();
  palmMaterial.vertexColors = true;
  const jacket = new MeshStandardMaterial({ color: sleeve, roughness: 0.92 });
  const cuff = jacket.clone();
  cuff.color.multiplyScalar(0.62);
  const section = (profile: [number, number][]) =>
    new LatheGeometry(
      profile.map(([z, r]) => new Vector2(r, z)),
      20,
    ).rotateX(Math.PI / 2);
  const wrist = section([
    [-0.061, 0],
    [-0.04, 0.031],
    [0.05, 0.034],
    [0.25, 0.037],
  ]);
  const sleeveShape = section([
    [0.14, 0.035],
    [0.16, 0.044],
    [0.19, 0.051],
    [0.25, 0.048],
    [0.46, 0.055],
    [0.82, 0.068],
    [1.85, 0.07],
  ]);
  const band = section([
    [-0.03, 0.029],
    [-0.022, 0.042],
    [-0.015, 0.044],
    [0.0, 0.044],
    [0.006, 0.042],
    [0.017, 0.042],
    [0.026, 0.043],
    [0.12, 0.043],
    [0.145, 0.047],
    [0.17, 0.04],
  ]);
  const arms = [1, -1].map((side) => {
    const hand = new Mesh(grip, palmMaterial);
    hand.name = side > 0 ? "left-grip" : "right-grip";
    hand.scale.x = side;
    const arm = new Group();
    arm.add(new Mesh(wrist, skinMaterial), new Mesh(sleeveShape, jacket), new Mesh(band, cuff));
    arm.scale.z = 0.43;
    root.add(hand, arm);
    return { side, hand, arm };
  });
  const direction = new Vector3();
  const forward = new Vector3(0, 0, 1);
  return {
    root,
    pose(input: number) {
      // Viewed along +Z, positive roll turns the top of the wheel to the right.
      const lock = MathUtils.degToRad(LOCK_DEGREES) * MathUtils.clamp(input, -1, 1);
      for (const { side, hand, arm } of arms) {
        const angle = lock + side * 0.49;
        hand.position.set(side * radius * Math.cos(angle), side * radius * Math.sin(angle), 0);
        // Roll the wrist as the leading hand climbs, pivoting about the tangent
        // through the grip. This keeps the thumb wrapped and the elbow low.
        const roll = 0.12 + 1.02 * MathUtils.smoothstep(side * lock, 0.08, 1.86);
        hand.rotation.set(0, side * roll, angle, "ZYX");
        arm.position
          .set(side * 0.037, -0.04, -0.087)
          .applyQuaternion(hand.quaternion)
          .add(hand.position);
        // The elbow stays beside the seat while the wrist travels around the column.
        direction.set(side * 0.315, -0.31 + hand.position.y * 0.25, -0.42).sub(arm.position);
        arm.quaternion.setFromUnitVectors(forward, direction.normalize());
      }
      return lock;
    },
    holdBars(grips: VehicleSeatDefinition["grips"], throttle: number, fork?: Quaternion) {
      for (const { side, hand, arm } of arms) {
        // The bike faces +Z. Only the rider's right wrist twists about its grip.
        hand.position.fromArray(grips[side < 0 ? 0 : 1]);
        hand.rotation.set(
          side < 0 ? -0.32 * throttle : 0,
          side * 0.16,
          (side * Math.PI) / 2,
          "YXZ",
        );
        if (fork) hand.quaternion.premultiply(fork);
        arm.position
          .set(side * 0.037, -0.04, -0.087)
          .applyQuaternion(hand.quaternion)
          .add(hand.position);
        direction.set(side * 0.41, hand.position.y - 0.14, hand.position.z - 0.5).sub(arm.position);
        arm.quaternion.setFromUnitVectors(forward, direction.normalize());
      }
    },
    dispose() {
      grip.dispose();
      wrist.dispose();
      sleeveShape.dispose();
      band.dispose();
      skinMaterial.dispose();
      palmMaterial.dispose();
      jacket.dispose();
      cuff.dispose();
    },
  };
}
