// node scripts/build-player-body.mjs [player-body.blend]
// Bake the two subdivision control cages against the standing reference of
// each rig. This is an offline step, never sample a running player's pose.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
const { lerp, smoothstep, clamp } = T.MathUtils;
const studio = resolve(process.argv[2] ?? "art/characters/body/player-body.blend");
function extract() {
  const dir = mkdtempSync(join(tmpdir(), "player-body-"));
  try {
    execFileSync(
      process.env.BLENDER || "blender",
      [
        "-b",
        "--factory-startup",
        studio,
        "--python-exit-code",
        "1",
        "--python-expr",
        `import bpy,json
result=[]
for label in ('Pria','Wanita'):
    mesh=bpy.data.objects['Tubuh '+label].data
    def points(vertices):return [[v.co.x,v.co.z,-v.co.y] for v in vertices]
    pose=mesh.shape_keys.key_blocks['Pose A']
    result.append([points(mesh.vertices),[list(f.vertices) for f in mesh.polygons],points(pose.data)])
with open('mesh.json','w') as f:json.dump(result,f)`,
      ],
      { cwd: dir },
    );
    return JSON.parse(readFileSync(join(dir, "mesh.json"), "utf8"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
async function bake(vertices, pose, female) {
  const file = female ? "oguri-v3" : "aether-valeriy-v1";
  const bytes = readFileSync("public/assets/characters/" + file + ".glb");
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({
      name: "SkipTextures",
      loadMaterial: async () => new T.MeshBasicMaterial(),
    }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
  const body = scene.getObjectByName(female ? "Object_710" : "Object_7"),
    rig = body.skeleton;
  scene.scale.setScalar(1.8471 / (female ? 1.652806 : 1.80596));
  const mixer = new T.AnimationMixer(scene);
  mixer.clipAction(animations.find((clip) => clip.name === "Idle")).play();
  mixer.setTime(0.2);
  scene.updateMatrixWorld(true);
  const names = [],
    joints = [];
  function joint(m, w, side = "") {
    const name = female ? w + (side ? "_" + side[0] : "") : "mixamorig" + side + m;
    if (names.includes(name)) return joints[names.indexOf(name)];
    const i = rig.bones.findIndex((b) => b.name.replace(/_0\d+$/, "") === name);
    if (i < 0 || !rig.boneInverses[i].determinant()) throw Error("Bad joint: " + name);
    const data = {
      index: names.length,
      p: rig.bones[i].getWorldPosition(new T.Vector3()),
      m: rig.bones[i].matrixWorld.clone().multiply(rig.boneInverses[i]),
    };
    names.push(name);
    joints.push(data);
    return data;
  }
  const hips = joint("Hips", "Hip"),
    waist = joint("Spine", "Waist"),
    spine = joint("Spine1", "Spine"),
    chest = joint("Spine2", "Chest"),
    neck = joint("Neck", "Neck");
  const unit = female ? 18000 : 1500;
  const out = Buffer.alloc(11 * vertices.length);
  function write(i, p, a, b = a, weight = 0) {
    const t = Math.round(255 * clamp(weight, 0, 1)) / 255;
    // Invert the blended transform (not a blend of the inverses).
    const transform = new T.Matrix4().fromArray(
      a.m.elements.map((v, j) => lerp(v, b.m.elements[j], t)),
    );
    if (Math.abs(transform.determinant()) < 1e-7) throw Error("Collapsed bind " + i);
    p.applyMatrix4(transform.invert());
    if (!p.toArray().every(Number.isFinite)) throw Error("Bad vertex " + i);
    const offset = i * 11;
    p.toArray().forEach((v, k) => out.writeInt16LE(Math.round(v * unit), offset + 2 * k));
    out[offset + 6] = a.index;
    out[offset + 7] = b.index;
    out[offset + 8] = Math.round(t * 255);
    out.writeInt16LE(Math.round(vertices[i][1] * 1000), offset + 9);
  }
  // Pose A has open arms. Undo just the upper-arm swing in world space.
  // Keep the chest end of the armhole still and ease the outside into the
  // existing sleeve/forearm bind. No second lift of the head or neck.
  const shoulders = new Map();
  for (const s of [-1, 1]) {
    const side = s > 0 ? "Left" : "Right";
    const arm = joint("Arm", "Arm", side),
      elbow = joint("ForeArm", "Elbow", side);
    const undo = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(s * 0.622, -0.782, 0).normalize(),
      elbow.p.clone().sub(arm.p).normalize(),
    );
    shoulders.set(s, { arm, undo });
  }
  for (let i = 0; i < vertices.length; i++) {
    const [x, y, z] = vertices[i],
      p = new T.Vector3(x, y, z),
      s = i < 2476 ? 1 : -1,
      side = s > 0 ? "Left" : "Right";
    const local = i < 668 ? -1 : (i - 668) % 1808;
    if (local < 0 || (local >= 705 && local < 825)) {
      const height = (y - 1.045) / 0.455;
      p.y = lerp(hips.p.y, neck.p.y, height);
      p.z += lerp(hips.p.z, neck.p.z, height);
      const studio = new T.Vector3(...pose[i]);
      studio.y += neck.p.y - (female ? 1.524 : 1.519);
      studio.z += lerp(hips.p.z, neck.p.z, height);
      if (local >= 705) {
        const { arm, undo } = shoulders.get(s);
        const ring = Math.floor((local - 705) / 24);
        const w = Math.max(
          smoothstep(ring, 0, 4),
          smoothstep(Math.abs(studio.x), female ? 0.121 : 0.136, female ? 0.19 : 0.212),
        );
        p.x -= s * w * (female ? 0.014 : 0.008);
        studio.sub(arm.p).applyQuaternion(new T.Quaternion().slerp(undo, w)).add(arm.p);
        p.lerp(studio, 1 - smoothstep(ring, 2, 5));
        write(i, p, chest, arm, w);
        continue;
      }
      p.lerp(studio, smoothstep(y, 1.25, 1.435) * (1 - smoothstep(y, 1.495, 1.55)));
      if (height < 0.26) write(i, p, hips, waist, smoothstep(height, 0, 0.26));
      else if (height < 0.54) write(i, p, waist, spine, smoothstep(height, 0.26, 0.54));
      else if (height < 0.83) write(i, p, spine, chest, smoothstep(height, 0.54, 0.83));
      else write(i, p, chest, neck, smoothstep(height, 0.94, 1.1));
    } else if (local < 705) {
      const thigh = joint("UpLeg", "Thigh", side),
        knee = joint("Leg", "Knee", side),
        ankle = joint("Foot", "Ankle_offset", side);
      const upper = y > 0.53,
        t = upper ? (y - 0.53) / 0.47 : (y - 0.09) / 0.44;
      const center = upper
        ? knee.p.clone().lerp(thigh.p, t)
        : ankle.p.clone().lerp(knee.p, Math.max(0, t));
      const authoredX = upper
        ? lerp(female ? 0.092 : 0.098, 0.086, t)
        : lerp(female ? 0.105 : 0.113, female ? 0.092 : 0.098, clamp(t, 0, 1));
      p.x += center.x - s * authoredX;
      p.y = y < 0.09 ? (y * ankle.p.y) / 0.09 : center.y;
      p.z += center.z - lerp(-0.017, 0.014, smoothstep(y, 0.16, 0.56));
      // The ankle control sits higher in the heeled rig. Slip the end
      // of the shin down to the inside of a flat shoe on both bodies.
      if (y < 0.22) p.y = lerp(0.058, center.y, smoothstep(y, 0.09, 0.22));
      if (y > 0.77) write(i, p, thigh, hips, smoothstep(y, 0.79, 0.99));
      else if (y > 0.3) write(i, p, knee, thigh, smoothstep(y, 0.43, 0.63));
      else write(i, p, ankle, knee, smoothstep(y, 0.08, 0.25));
    } else {
      const arm = joint("Arm", "Arm", side),
        elbow = joint("ForeArm", "Elbow", side),
        wrist = joint("Hand", "Wrist", side);
      const wy = female ? 0.98 : 0.976,
        ey = female ? 1.216 : 1.211;
      const restWrist = new T.Vector3(s * (female ? 0.238 : 0.255), wy, female ? 0.019 : 0.023);
      if (local < 1113) {
        const high = y >= ey,
          t = high ? (y - ey) / (1.442 - ey) : (y - wy) / (ey - wy);
        const restElbow = new T.Vector3(s * (female ? 0.196 : 0.21), ey, female ? -0.019 : -0.022);
        const offset = high
          ? restElbow.lerp(new T.Vector3(s * (female ? 0.17 : 0.19), 1.442, -0.008), t)
          : restWrist.lerp(restElbow, t);
        p.sub(offset).add(high ? elbow.p.clone().lerp(arm.p, t) : wrist.p.clone().lerp(elbow.p, t));
        if (high) p.x += s * t * (female ? 0.036 : 0.03);
        const u = high ? 0.5 * (1 - t) : 1 - 0.5 * t;
        if (u > 0.85) write(i, p, elbow, wrist, smoothstep(u, 0.85, 1.05));
        else write(i, p, arm, elbow, smoothstep(u, 0.36, 0.64));
      } else {
        p.sub(restWrist);
        p.x += s * 0.015 * smoothstep(-p.y, 0, 0.093);
        p.add(wrist.p);
        if (local < 1287) {
          write(i, p, wrist);
          continue;
        }
        const finger = Math.floor((local - 1287) / 109);
        const label = ["Pinky", "Ring", "Middle", "Index", "Thumb"][finger];
        const j = (n) => joint("Hand" + label + n, label + "_0" + n, side);
        const ring = Math.floor(((local - 1287) % 109) / 12);
        if (ring < 2) write(i, p, wrist, j(1), ring === 0 ? 0.65 : 1);
        else if (ring < 4) write(i, p, j(1), j(2), ring === 2 ? 0.23 : 0.82);
        else write(i, p, j(2), j(3), smoothstep(ring, 4, 6));
      }
    }
  }
  // The sleeve socket comes from Pose A, the arm from the relaxed cage.
  // Their last two rings can double back when the arm goes horizontal.
  // Respace only the four intermediate rings, keeping their skin weights.
  const columns = 24;
  const steps = 5;
  for (const s of [1, -1]) {
    const { arm } = shoulders.get(s);
    const elbow = joint("ForeArm", "Elbow", s > 0 ? "Left" : "Right");
    const level = new T.Quaternion().setFromUnitVectors(
      elbow.p.clone().sub(arm.p).normalize(),
      new T.Vector3(s, 0, 0),
    );
    const pivot = new T.Matrix4().makeTranslation(arm.p);
    const horizontal = pivot
      .clone()
      .multiply(new T.Matrix4().makeRotationFromQuaternion(level))
      .multiply(pivot.invert());
    const flat = joints.map((j) =>
      j === arm || j === elbow ? { ...j, m: horizontal.clone().multiply(j.m) } : j,
    );
    const influences = (i) => [flat[out[i * 11 + 6]], flat[out[i * 11 + 7]], out[i * 11 + 8] / 255];
    function sample(i) {
      const [a, b, t] = influences(i);
      const point = new T.Vector3(...[0, 2, 4].map((k) => out.readInt16LE(11 * i + k) / unit));
      return point.applyMatrix4(
        new T.Matrix4().fromArray(a.m.elements.map((v, k) => lerp(v, b.m.elements[k], t))),
      );
    }
    for (let col = 0; col < columns; col++) {
      const root = 668 + (s > 0 ? 0 : 1808) + 705 + col;
      const start = sample(root);
      const end = sample(root + steps * columns);
      for (let row = 1; row < steps; row++) {
        const i = root + row * columns;
        const t = row / steps;
        const p = start.clone().lerp(end, t);
        // Retain a slope at the armpit and level off before the upper arm.
        p.y = lerp(start.y, end.y, smoothstep(t, -0.16, 0.91));
        write(i, p, ...influences(i));
      }
    }
  }
  return { unit, names, vertices: out.toString("base64") };
}
const [[male, faces, malePose], [female, other, femalePose]] = extract();
if (
  malePose.length !== male.length ||
  femalePose.length !== female.length ||
  male.length !== 4284 ||
  female.length !== 4284 ||
  faces.length !== 4282 ||
  faces.some((f) => f.length !== 4) ||
  JSON.stringify(faces) !== JSON.stringify(other)
)
  throw Error("Check studio mesh topology and vertex order");
const indices = Buffer.alloc(faces.length * 8);
faces.flat().forEach((v, i) => indices.writeUInt16LE(v, i * 2));
const data = {
  quads: indices.toString("base64"),
  male: await bake(male, malePose, false),
  female: await bake(female, femalePose, true),
};
writeFileSync("src/game/avatar/player-body.json", JSON.stringify(data, null, 2) + "\n");
