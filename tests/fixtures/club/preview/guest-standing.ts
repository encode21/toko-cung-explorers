import * as THREE from "three";

// The original scan is seated. Reuse its bodice, stockings, face, hair and
// clasped hands. A continuous dark pleated skirt covers the folded lap.
function makeSkirt() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const steps = 96;
  const rows = [
    // height, width, depth, centre z, pleat, brightness
    [1.01, 0.107, 0.096, 0.016, 0, 0.56],
    [0.982, 0.123, 0.113, 0.01, 0, 0.78],
    [0.96, 0.141, 0.122, 0.006, 0.002, 0.85],
    [0.923, 0.167, 0.139, 0.002, 0.003, 0.98],
    [0.85, 0.184, 0.149, -0.002, 0.004, 1.11],
    [0.75, 0.184, 0.146, -0.005, 0.006, 1.0],
    [0.615, 0.19, 0.144, 0.0, 0.01, 0.86],
    [0.48, 0.203, 0.155, 0.004, 0.015, 0.94],
    [0.404, 0.217, 0.166, 0.007, 0.017, 0.91],
    [0.393, 0.219, 0.168, 0.008, 0.017, 0.63],
    [0.387, 0.22, 0.168, 0.008, 0.017, 1.35],
    [0.38, 0.222, 0.169, 0.008, 0.017, 0.52],
    [0.364, 0.224, 0.17, 0.008, 0.017, 0.66],
    [0.355, 0.222, 0.167, 0.008, 0.017, 0.42],
    [0.355, 0.015, 0.014, 0.008, 0, 0.25],
  ] as const;
  const satin = new THREE.Color("#282533");
  for (let j = 0; j < rows.length; j++) {
    const [y, w, d, z, r, b] = rows[j]!;
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI * 2) / steps,
        fold = Math.cos(a * 16);
      const hem =
        (1 - THREE.MathUtils.smoothstep(y, 0.355, 0.6)) *
        (0.008 * fold + 0.009 * Math.sin(a * 3 + 0.5));
      positions.push(
        (w * (0.88 + 0.12 * THREE.MathUtils.smoothstep(y, 0.385, 0.995)) + r * fold) * Math.sin(a),
        y + hem,
        z + (d + r * fold) * Math.cos(a),
      );
      const light =
        b * (0.86 + 0.2 * Math.cos(a + 0.5) + r * 16 * (0.9 * fold + 0.4 * Math.sin(a * 16)));
      colors.push(satin.r * light, satin.g * light, satin.b * light);
      if (j) {
        const p = (j - 1) * steps + i,
          q = (j - 1) * steps + ((i + 1) % steps);
        indices.push(p, p + steps, q, q, p + steps, q + steps);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
}
const skirt = makeSkirt();

export function standGuest(mesh: THREE.SkinnedMesh) {
  const pos = mesh.geometry.getAttribute("position");
  const smooth = THREE.MathUtils.smoothstep;
  const soles: [number, number] = [Infinity, Infinity];
  const joints = mesh.geometry.getAttribute("skinIndex"),
    weights = mesh.geometry.getAttribute("skinWeight");
  const base = mesh.skeleton.bones.length;
  const legs = [-1, 1].map((side) => {
    const knee = new THREE.Bone(),
      ankle = new THREE.Bone();
    knee.position.set(side * 0.084, 0.41, 0);
    ankle.position.y = -0.28;
    mesh.skeleton.bones[0]!.add(knee);
    knee.add(ankle);
    return { knee, ankle, side };
  });
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const right = x > 0,
      side = right ? 1 : 0;
    if (y < 0.427 && z > 0.268) {
      // Align the foot with the ground, and bring the calves underneath the hips.
      const angle = 0.61 * (1 - smooth(y, 0.09, 0.18)),
        ankleZ = right ? 0.36 : 0.38;
      const dz = z - ankleZ,
        dy = y - 0.14;
      z = ankleZ + dz * Math.cos(angle) - dy * Math.sin(angle);
      y = 0.14 + dy * Math.cos(angle) + dz * Math.sin(angle);
      x -= right ? 0.064 : -0.052;
      z -= ankleZ + (right ? 0.046 : 0.009);
      const joint = base + 2 * side;
      const shoe = 1 - smooth(y, 0.11, 0.17);
      joints.setXYZW(i, joint, joint + 1, 0, 0);
      weights.setXYZW(i, 1 - shoe, shoe, 0, 0);
      if (y < 0.17) soles[side] = Math.min(soles[side], y);
    } else {
      // Preserve the hands at the front seam while tucking the original
      // lap behind the skirt. All calculations happen in bind-pose metres.
      const handWidth = 0.038 + 0.066 * smooth(y, 0.55, 0.687);
      const hands =
        (1 - smooth(Math.abs(x), handWidth, handWidth + 0.018)) *
        smooth(z, 0.139, 0.201) *
        (1 - smooth(z, 0.313, 0.341)) *
        smooth(y, 0.453, 0.477);
      const body = Math.max(hands, smooth(y, 0.615, 0.712));
      const thigh = smooth(z, 0.28, 0.37);
      const rest = (1 - smooth(y, 0.49, 0.666)) * hands;
      x *= 0.71 + 0.29 * body;
      y += 0.31 - thigh * (1 - body) * 0.285;
      z = (z - 0.06 - 0.067 * rest) * body + (1 - body) * (0.25 * z - 0.047);
    }
    pos.setXYZ(i, x, y, z);
  }
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0.36) pos.setY(i, y - soles[pos.getX(i) > 0 ? 1 : 0] * (1 - smooth(y, 0.13, 0.35)));
  }
  pos.needsUpdate = true;
  const spine = mesh.skeleton.bones[1]!,
    neck = mesh.skeleton.bones[2]!;
  const headScale = neck.scale.clone();
  neck.scale.setScalar(1);
  spine.position.y += 0.31;
  spine.position.z -= 0.06;
  // Recalculate joint inverses at unit scale, then restore the preview's
  // head size so the neck is not scaled twice.
  const skeleton = new THREE.Skeleton([
    ...mesh.skeleton.bones,
    ...legs.flatMap(({ knee, ankle }) => [knee, ankle]),
  ]);
  mesh.skeleton.dispose();
  mesh.bind(skeleton);
  neck.scale.copy(headScale);
  const hem = skirt.clone();
  hem.name = "StandingSkirt";
  mesh.add(hem);
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
  mesh.updateMatrixWorld(true);
  mesh.computeBoundingSphere();
  return (timeSeconds: number, speed: number) => {
    const gait = Math.min(1, Math.abs(speed));
    const stride = gait * Math.sin(timeSeconds * 9),
      rise = gait * Math.cos(timeSeconds * 9);
    for (const { knee, ankle, side } of legs) {
      const angle = -side * stride * 0.28;
      knee.rotation.x = angle;
      knee.position.z = side * stride * 0.067;
      // Counter-rotate at the ankle, keeping the support foot at ground level.
      knee.position.y = 0.41 - 0.28 * (1 - Math.cos(angle)) + 0.065 * Math.max(0, side * rise);
      ankle.rotation.x = -angle;
    }
    hem.rotation.y = 0.065 * stride;
    hem.rotation.z = 0.025 * rise;
    hem.position.x = 0.024 * rise;
  };
}
