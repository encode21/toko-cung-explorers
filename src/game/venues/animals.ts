import {
  Group,
  Mesh,
  MeshStandardMaterial,
  BufferGeometry,
  SphereGeometry,
  Float32BufferAttribute,
  Vector3,
  Quaternion,
  CylinderGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type XYZ = [number, number, number];
const black = "#242123",
  ivory = "#fff3dc",
  brown = "#653e28";
const coats = ["#f3eee0", "#878481", "#cf722d", "#90411f", "#7c7957", "#26272a"];
// Build once, merging the markings into each articulated part.
export function animalRig(kind: number, low: boolean) {
  const root = new Group(),
    body = new Group(),
    head = new Group(),
    trunkPivot = new Group(),
    tail = new Group();
  root.add(body);
  body.add(head, tail);
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
  const groups = new Map<Group, BufferGeometry[]>();
  const shape = (parent: Group, g: BufferGeometry, color: string) => {
    const c = material.color.clone().set(color);
    const a = g.index ? g.toNonIndexed() : g;
    a.deleteAttribute("uv");
    const values = new Float32Array(a.attributes["position"]!.count * 3);
    for (let i = 0; i < values.length; i += 3) c.toArray(values, i);
    a.setAttribute("color", new Float32BufferAttribute(values, 3));
    if (!groups.has(parent)) groups.set(parent, []);
    groups.get(parent)!.push(a);
  };
  const oval = (p: Group, pos: XYZ, r: XYZ, c: string, angle = 0) => {
    const g = new SphereGeometry(1, low ? 8 : 14, low ? 6 : 10);
    shape(
      p,
      g
        .scale(...r)
        .rotateZ(angle)
        .translate(...pos),
      c,
    );
  };
  const limb = (p: Group, from: XYZ, to: XYZ, base: number, tip: number, c: string) => {
    const start = new Vector3(...from),
      end = new Vector3(...to);
    const mid = start.clone().lerp(end, 0.5),
      dir = end.sub(start);
    const g = new CylinderGeometry(tip, base, dir.length(), low ? 7 : 11);
    shape(
      p,
      g
        .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()))
        .translate(mid.x, mid.y, mid.z),
      c,
    );
  };
  const color = coats[kind]!,
    legs: Group[] = [],
    wings: Group[] = [];
  const eye = (x: number, y: number, z: number, r: number) => {
    for (const s of [-1, 1]) {
      oval(head, [x, y, s * z], [r, r * 1.08, r], black);
      oval(
        head,
        [x + r * 0.58, y + r * 0.4, s * (z + r * 0.62)],
        [r * 0.29, r * 0.29, r * 0.29],
        ivory,
      );
    }
  };
  if (kind === 0) {
    oval(body, [0, 0.21, 0], [0.54, 0.31, 0.31], color);
    limb(body, [-0.36, 0.26, 0], [-0.76, 0.37, 0], 0.18, 0.035, "#444444");
    limb(body, [0.33, 0.28, 0], [0.26, 0.64, 0], 0.18, 0.097, ivory);
    limb(body, [0.26, 0.62, 0], [0.36, 0.83, 0], 0.1, 0.12, ivory);
    head.position.set(0.36, 0.83, 0);
    oval(head, [0, 0, 0], [0.17, 0.16, 0.13], color);
    oval(head, [0.39, -0.1, 0], [0.34, 0.115, 0.094], "#eaba60", -0.16);
    limb(head, [0.1, 0, 0], [0.75, -0.104, 0], 0.07, 0.026, "#ee9152");
    eye(0.073, 0.04, 0.114, 0.024);
    for (const s of [-1, 1]) {
      const wing = new Group();
      wings.push(wing);
      body.add(wing);
      wing.position.set(0, 0.4, s * 0.18);
      oval(wing, [-0.06, -0.09, s * 0.13], [0.43, 0.15, 0.14], color);
      for (let i = 0; i < 6; i++)
        oval(
          wing,
          [-0.44 + i * 0.105, -0.12, s * 0.27],
          [0.21, 0.045, 0.065],
          i < 3 ? "#453e38" : ivory,
          0.35,
        );
    }
  } else if (kind === 3) {
    oval(body, [0, 1, 0], [0.38, 0.64, 0.38], color);
    oval(body, [0, 1.31, 0], [0.34, 0.39, 0.55], "#ae5026");
    head.position.set(0.05, 1.62, 0);
    oval(head, [0, 0, 0], [0.33, 0.37, 0.37], color);
    oval(head, [0.24, 0.02, 0], [0.18, 0.28, 0.33], "#4c3025");
    oval(head, [0.37, -0.102, 0], [0.16, 0.14, 0.19], "#775643");
    eye(0.4, 0.103, 0.126, 0.037);
    for (const s of [-1, 1]) {
      const arm = new Group();
      arm.position.set(0, 1.4, s * 0.42);
      body.add(arm);
      wings.push(arm);
      limb(arm, [0, 0, 0], [0.14, 0.48, s * 0.25], 0.19, 0.14, color);
      limb(arm, [0.14, 0.48, s * 0.25], [0, 1.03, s * 0.08], 0.15, 0.085, color);
      oval(arm, [0, 1.03, s * 0.08], [0.14, 0.13, 0.09], black);
      limb(body, [0, 0.62, s * 0.2], [0.34, 0.44, s * 0.41], 0.18, 0.16, color);
      limb(body, [0.34, 0.44, s * 0.41], [0.15, 0.08, s * 0.38], 0.16, 0.085, color);
      oval(body, [0.25, 0.07, s * 0.38], [0.18, 0.08, 0.104], black);
    }
  } else {
    const elephant = kind === 1,
      tiger = kind === 2,
      dragon = kind === 4;
    const [y, l, w, h] = elephant
      ? ([1.65, 1.53, 0.85, 1] as const)
      : tiger
        ? ([0.85, 1, 0.315, 0.38] as const)
        : dragon
          ? ([0.34, 0.91, 0.28, 0.255] as const)
          : ([1.02, 1.13, 0.48, 0.57] as const);
    oval(body, [0, y, 0], [l, h, w], color);
    oval(body, [-0.6 * l, y, 0.0], [0.55 * l, h * 0.94, w * 0.95], color);
    head.position.set(l * 0.87, y + h * 0.25, 0);
    tail.position.set(-l, y, 0);
    if (elephant) {
      oval(head, [0.2, 0.09, 0], [0.72, 0.75, 0.68], color);
      for (const s of [-1, 1]) {
        oval(head, [-0.07, 0.03, 0.6 * s], [0.5, 0.665, 0.18], "#777271", 0.26);
        oval(head, [0.015, 0.02, 0.76 * s], [0.26, 0.34, 0.04], "#a6867b", 0.26);
        limb(head, [0.57, -0.29, 0.31 * s], [1.13, -0.54, 0.37 * s], 0.095, 0.048, ivory);
        limb(head, [1.13, -0.54, 0.37 * s], [1.35, -0.48, 0.37 * s], 0.048, 0.009, ivory);
      }
      eye(0.765, 0.026, 0.39, 0.05);
      head.add(trunkPivot);
      trunkPivot.position.x = 0.69;
      const trunk: XYZ[] = [
        [0, 0, 0],
        [0.22, -0.54, 0],
        [0.3, -1.12, 0],
        [0.49, -1.54, 0],
        [0.8, -1.39, 0],
      ];
      for (let i = 1; i < trunk.length; i++) {
        limb(trunkPivot, trunk[i - 1]!, trunk[i]!, 0.29 - i * 0.042, 0.25 - i * 0.042, color);
        const r = 0.25 - i * 0.042;
        oval(trunkPivot, trunk[i]!, [r, r, r], color);
      }
      limb(tail, [0, 0.15, 0], [-0.43, -1.26, 0], 0.061, 0.029, color);
      oval(tail, [-0.44, -1.28, 0], [0.05, 0.18, 0.057], black);
    } else if (tiger) {
      oval(head, [0.14, 0.085, 0], [0.36, 0.34, 0.34], color);
      for (const s of [-1, 1]) {
        oval(head, [0, 0.365, s * 0.22], [0.11, 0.114, 0.088], black);
        oval(head, [0.36, -0.006, s * 0.113], [0.162, 0.125, 0.13], ivory);
        oval(head, [0.2, 0.01, s * 0.244], [0.17, 0.162, 0.1], ivory);
        for (let i = 0; i < 10; i++) {
          const x = -0.85 + i * 0.178;
          const edge = Math.sqrt(1 - x * x);
          limb(
            body,
            [x, y + h * edge * 0.9, s * w * edge * 0.43],
            [x + 0.085, y - 0.085, s * w * edge],
            0.052,
            0.014,
            black,
          );
          oval(body, [x, y + 0.285 * edge, s * 0.178 * edge], [0.044, 0.084, 0.116], black, 0.34);
        }
        for (let i = 0; i < 3; i++)
          oval(head, [0.11 + 0.093 * i, 0.356 - 0.043 * i, s * 0.12], [0.032, 0.044, 0.107], black);
      }
      eye(0.425, 0.16, 0.149, 0.042);
      oval(head, [0.506, 0.047, 0], [0.046, 0.052, 0.078], black);
      for (let i = 0; i < 11; i++) {
        const p = (j: number): XYZ => [-j * 0.118, -Math.sin(j * 0.26) * 0.43, 0];
        limb(tail, p(i), p(i + 1), 0.058, 0.055, i % 2 ? color : black);
      }
    } else if (dragon) {
      limb(head, [-0.22, -0.1, 0], [0.4, 0.096, 0], 0.22, 0.14, color);
      oval(head, [0.54, 0.09, 0], [0.35, 0.135, 0.17], "#908c67");
      oval(head, [0.65, 0.037, 0], [0.246, 0.03, 0.17], "#393226");
      eye(0.51, 0.155, 0.152, 0.029);
      limb(tail, [0.29, 0.02, 0], [-1.6, -0.29, 0], 0.22, 0.009, color);
      for (let i = 0; i < 22; i++)
        oval(
          body,
          [Math.cos(i * 2) * 0.69, y + 0.155, Math.sin(i * 2) * 0.18],
          [0.067, 0.055, 0.046],
          i % 2 ? brown : "#ac9d74",
        );
    } else {
      oval(body, [-0.13, 1.04, 0], [0.71, 0.574, 0.493], "#e0dbd0");
      oval(head, [0.075, 0, 0], [0.51, 0.286, 0.31], color, -0.39);
      limb(head, [0.32, -0.08, 0], [0.68, -0.325, 0], 0.223, 0.091, color);
      for (const s of [-1, 1]) {
        oval(head, [-0.055, 0.29, s * 0.19], [0.082, 0.142, 0.082], ivory, 0.23);
        oval(head, [-0.02, 0.28, s * 0.19], [0.08, 0.114, 0.081], black, 0.23);
      }
      eye(0.349, 0.023, 0.219, 0.035);
    }
    for (const f of [-1, 1])
      for (const s of [-1, 1]) {
        const leg = new Group();
        body.add(leg);
        legs.push(leg);
        leg.position.set(f * l * 0.61, y - h * 0.31, s * w * 0.62);
        const len = leg.position.y,
          r = elephant ? 0.225 : tiger ? 0.105 : dragon ? 0.083 : 0.14;
        const knee: XYZ = [f * (dragon ? 0.23 : 0.07), -len * 0.51, s * (dragon ? 0.25 : 0.03)];
        const ankle: XYZ = [dragon ? -0.08 : 0, -len + 0.076, dragon ? s * 0.38 : 0];
        limb(leg, [0, 0, 0], knee, r * 1.45, r, color);
        limb(leg, knee, ankle, r, r * 0.8, color);
        oval(leg, knee, [r * 1.04, r * 1.02, r * 1.04], color);
        oval(
          leg,
          [0.044, -len + 0.079, ankle[2]],
          [r * 1.32, 0.108, r * 1.02],
          tiger ? "#eebf88" : color,
        );
      }
  }
  const meshes: Mesh[] = [];
  for (const [parent, gs] of groups) {
    const mesh = new Mesh(mergeGeometries(gs), material);
    mesh.castShadow = !low;
    parent.add(mesh);
    meshes.push(mesh);
    gs.forEach((g) => g.dispose());
  }
  function animate(t: number) {
    const cycle = t * (kind === 2 ? 0.27 : 0.38);
    const phase = cycle % (Math.PI * 2);
    const move = Math.max(0, Math.sin(phase));
    const walk = kind === 0 || kind === 3 ? 1 : Math.min(1, move * 4);
    // Integrate the positive half-wave so resting and feeding animals stay still.
    const progress = 2 * Math.floor(cycle / (Math.PI * 2)) + 1 - Math.cos(Math.min(Math.PI, phase));
    const a = kind === 0 ? t * 0.24 : kind === 3 ? t * 0.34 : progress * 0.82;
    root.position.set(
      Math.sin(a) * 6,
      kind === 0 ? 0.12 : kind === 3 ? 1.95 : 0,
      kind === 3 ? 0 : Math.cos(a) * 3.6,
    );
    root.rotation.y = Math.atan2(Math.sin(a) * 3.6, Math.cos(a) * 6);
    body.position.y = 0.032 * Math.sin(t * 2.7);
    head.rotation.z = 0.055 * Math.sin(t * 2) - (kind === 1 || kind === 5 ? 0.23 : 0) * (1 - walk);
    head.rotation.y = 0.2 * Math.sin(t * 1.1);
    tail.rotation.y = 0.51 * Math.sin(t * 1.66);
    legs.forEach(
      (p, i) => (p.rotation.z = (i === 0 || i === 3 ? 1 : -1) * Math.sin(t * 4.3) * 0.29 * walk),
    );
    if (kind === 0)
      wings.forEach(
        (p, i) =>
          (p.rotation.x =
            (i ? 1 : -1) * Math.max(0, Math.sin(t * 0.71)) * Math.abs(Math.sin(t * 4.4)) * 1.35),
      );
    if (kind === 1) {
      trunkPivot.rotation.z = 0.18 * Math.sin(2 * t) + (1 - walk) * 0.65 * (1 + Math.sin(1.5 * t));
      trunkPivot.rotation.x = 0.19 * Math.sin(t);
    }
    if (kind === 2) body.scale.y = 0.7 + 0.3 * walk;
    if (kind === 3) {
      // Climb a support at the ends of the branch and hang while crossing.
      const end = Math.max(0, (Math.abs(Math.sin(a)) - 0.9) * 10);
      root.position.x = Math.sin(a) * 5.4;
      root.position.y -= 1.72 * end;
      root.rotation.y = Math.PI / 2;
      body.rotation.x = 0.17 * Math.sin(t * 2);
      wings.forEach((p, i) => (p.rotation.x = (i ? 1 : -1) * Math.sin(t * 2) * 0.35));
    }
  }
  return {
    root,
    animate,
    dispose() {
      meshes.forEach((m) => m.geometry.dispose());
      material.dispose();
    },
  };
}
