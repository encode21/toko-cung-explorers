import { collectionFace } from "./collection-face.mjs";
import { blinkTracks, eyelidShapes } from "./eyelids.mjs";
import * as T from "three";
import { dress, bakedGeometry } from "./body.mjs";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

function add(parent, name, geometry, material, data = {}) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.userData = data;
  parent.add(mesh);
  return mesh;
}

function curve(points, radius) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return new T.TubeGeometry(path, 18, radius, 8);
}

function oval(pos, size, yaw = 0) {
  return new T.SphereGeometry(1, 24, 16)
    .scale(...size)
    .rotateY(yaw)
    .translate(...pos);
}

function face(head, materials, eyes) {
  const find = (name) => head.getObjectByName(name);
  const skin = find("Head_skin");
  const ray = new T.Raycaster();
  const surface = new T.Mesh(skin.geometry, skin.material);
  function onFace(x, y, depth) {
    ray.set(new T.Vector3(x, y, 1), new T.Vector3(0, 0, -1));
    return [x, y, ray.intersectObject(surface)[0].point.z + depth];
  }
  // The iris and catchlights move independently from the fixed lash line.
  const ink = materials.get("eyes");
  ink.color.set("#311e29");
  const mouth = materials.get("V3_Smile");
  mouth.color.set("#a44738");
  const blink = new T.Group();
  blink.name = "Eyelids";
  blink.position.y = 0.024;
  head.add(blink);
  const cheeks = [];
  const iris = new T.MeshBasicMaterial({ name: "Iris", vertexColors: true });
  for (const s of [-1, 1]) {
    const x = s * 0.137,
      y = blink.position.y;
    const eye = eyes[s];
    const pupil = find("Head_eyes_" + s);
    pupil.geometry = bakedGeometry(eye.sclera);
    const rims = new Map();
    const p = pupil.geometry.attributes.position;
    for (let i = eye.rimStart; i < eye.rimEnd; i++) {
      const u = (Math.abs(p.getX(i)) - 0.137) / 0.081;
      const arch = Math.max(0, 1 - u * u) ** 0.43;
      rims.set(i, (p.getY(i) - (0.024 + 0.008 * u + 0.059 * arch)) * 0.54);
    }
    pupil.geometry.userData.rims = rims;
    pupil.material = iris;
    // The new ear and its folded rim are one continuous shell.
    find("EarFold_" + s).removeFromParent();
    add(find("Head_V3_Eye_whites"), "Iris_" + s, bakedGeometry(eye.iris), iris, { eyeSide: s });
    find("Head_V3_Eye_whites_" + s).geometry = bakedGeometry(eye.lights);
    find("Brow_" + s).geometry = bakedGeometry(eye.brow);
    find("ClosedEye_" + s).geometry = curve(
      [
        onFace(x - 0.059, y - 0.01, 0.006),
        onFace(x, y + 0.022, 0.007),
        onFace(x + 0.059, y - 0.01, 0.006),
      ],
      0.008,
    );
    blink.attach(pupil);
    const blush = new T.PlaneGeometry(0.164, 0.092, 14, 8);
    const pos = blush.attributes.position,
      colors = [];
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i),
        v = pos.getY(i);
      pos.setXYZ(i, ...onFace(s * 0.196 + u, -0.065 + v, 0.002));
      const falloff = Math.max(0, 1 - (u / 0.082) ** 2 - (v / 0.046) ** 2);
      colors.push(1, 1, 1, 0.29 * falloff ** 2);
    }
    blush.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
    blush.computeVertexNormals();
    cheeks.push(blush);
  }
  blink.attach(find("Head_V3_Eye_whites"));
  collectionFace(head, onFace);
  eyelidShapes(head, onFace);
  const blush = find("Head_V3_Cheeks");
  blush.geometry = mergeGeometries(cheeks);
  blush.material = new T.MeshStandardMaterial({
    name: "Blush",
    color: 0xe24f45,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  find("Head_V3_Smile").geometry = curve(
    [-1, -0.5, 0, 0.5, 1].map((u) => onFace(0.039 * u, -0.12 + 0.011 * u * u, 0.0035)),
    0.0039,
  );
  find("Mouth_calm").geometry = curve(
    [onFace(-0.021, -0.108, 0.003), onFace(0, -0.103, 0.003), onFace(0.021, -0.108, 0.003)],
    0.004,
  );
  const grin = find("Mouth_grin");
  function patch(width, y, upper, lower, z) {
    const shape = new T.Shape()
      .moveTo(-width, y)
      .quadraticCurveTo(0, upper, width, y)
      .quadraticCurveTo(0, lower, -width, y);
    const g = new T.ShapeGeometry(shape, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...onFace(p.getX(i), p.getY(i), z));
    return g;
  }
  find("Grin_open").geometry = patch(0.056, -0.076, -0.091, -0.194, 0.009);
  find("Grin_teeth").geometry = patch(0.044, -0.081, -0.096, -0.114, 0.014);
  add(
    grin,
    "Tongue",
    patch(0.031, -0.119, -0.098, -0.145, 0.014),
    new T.MeshStandardMaterial({ name: "Tongue", color: 0xe57477 }),
  );
}

function tailor(root, materials, body) {
  const jacket = materials.get("jacket"),
    trim = materials.get("trim");
  // Preserve the headband's fit but taper tall ornaments below the lowest car roof.
  for (const id of ["rabbit-band", "mini-crown"]) {
    for (const part of root.getObjectByName(id).children) {
      const p = part.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y > 0.54) p.setY(i, 0.54 + (y - 0.54) * (id === "rabbit-band" ? 0.47 : 0.8));
      }
      part.geometry.computeVertexNormals();
    }
  }
  // The close crop exposes the hinges. Fit the temples from the rim to the ears.
  for (const id of ["round-glasses", "sunglasses"]) {
    const frame = root.getObjectByName(id + "_shoes").geometry;
    const p = frame.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      if (Math.abs(x) < 0.24) continue;
      const hinge = T.MathUtils.smoothstep(p.getZ(i), 0.045, 0.335);
      p.setX(i, x + Math.sign(x) * T.MathUtils.lerp(0.093, -0.028, hinge));
    }
    frame.computeVertexNormals();
  }
  const shades = root.getObjectByName("sunglasses");
  root.getObjectByName("round-glasses").position.y = -0.046;
  shades.scale.y = 1.3;
  shades.position.y = -0.067;
  const lenses = root.getObjectByName("sunglasses_eyes");
  const lens = new T.MeshBasicMaterial({ name: "OceanGlass", vertexColors: true });
  const positions = lenses.geometry.attributes.position,
    colors = [];
  for (let i = 0; i < positions.count; i++) {
    const tint = new T.Color("#bf82df").lerp(
      new T.Color("#1aabc4"),
      T.MathUtils.smoothstep(positions.getY(i), 0.015, 0.09),
    );
    colors.push(...tint.toArray());
  }
  lenses.geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  lenses.material = lens;
  const hoodie = root.getObjectByName("Wardrobe_top_hoodie_Body");
  hoodie.clear();
  const profile = [
    [0, 0.972],
    [0.219, 0.972],
    [0.245, 0.99],
    [0.248, 1.032],
    [0.261, 1.045],
    [0.27, 1.08],
    [0.263, 1.2],
    [0.249, 1.4],
    [0.259, 1.482],
    [0.244, 1.54],
    [0.185, 1.584],
    [0.11, 1.61],
    [0, 1.62],
  ];
  const torso = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    48,
  ).scale(1, 1, 0.72);
  const hood = bakedGeometry(body.hood);
  const pocket = new RoundedBoxGeometry(0.294, 0.152, 0.056, 4, 0.026);
  const p = pocket.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * (1 - 0.29 * T.MathUtils.smoothstep(p.getY(i), -0.05, 0.066));
    p.setXYZ(i, x, 1.145 + p.getY(i), 0.18 + p.getZ(i) - x * x * 1.35);
  }
  pocket.computeVertexNormals();
  torso.deleteAttribute("uv");
  pocket.deleteAttribute("uv");
  add(
    hoodie,
    "Wardrobe_top_hoodie_Body_jacket",
    mergeGeometries([torso.toNonIndexed(), hood.toNonIndexed(), pocket]),
    jacket,
  );
  const cords = [-1, 1].map((s) =>
    curve(
      [
        [0.057 * s, 1.58, 0.133],
        [0.073 * s, 1.53, 0.174],
        [0.08 * s, 1.428, 0.192],
        [0.076 * s, 1.36 + s * 0.021, 0.19],
      ],
      0.008,
    ),
  );
  add(hoodie, "Drawstrings", mergeGeometries(cords), trim);
  const skirt = root.getObjectByName("Wardrobe_bottom_skirt-leggings_Body_jacket");
  const hem = new T.LatheGeometry(
    [
      [0.225, 1.049],
      [0.29, 0.844],
      [0.319, 0.75],
      [0.323, 0.742],
      [0.33, 0.74],
      [0.337, 0.75],
      [0.31, 0.84],
      [0.267, 0.97],
      [0.224, 1.06],
    ].map(([r, y]) => new T.Vector2(r, y)),
    80,
  );
  const h = hem.attributes.position;
  for (let i = 0; i < h.count; i++) {
    const fold =
      1 +
      0.05 *
        Math.cos(16 * Math.atan2(h.getX(i), h.getZ(i))) *
        (1 - T.MathUtils.smoothstep(h.getY(i), 0.76, 1.03));
    h.setXYZ(i, h.getX(i) * fold, h.getY(i), h.getZ(i) * fold * 0.83);
  }
  hem.computeVertexNormals();
  // Keep the waistband on the hips and let each half of the hem move with its thigh.
  const tights = root.getObjectByName("Wardrobe_bottom_skirt-leggings_Body_V3Trousers");
  const pleats = tights.clone();
  pleats.name = "PleatedSkirt";
  pleats.geometry = hem;
  const joints = ["Body", "LeftLeg", "RightLeg"].map((name) =>
    tights.skeleton.bones.indexOf(root.getObjectByName(name)),
  );
  const indices = [],
    weights = [];
  for (let i = 0; i < h.count; i++) {
    const swing = 0.62 * (1 - T.MathUtils.smoothstep(h.getY(i), 0.73, 1.02));
    const right = T.MathUtils.smoothstep(h.getX(i), -0.16, 0.16);
    indices.push(...joints, 0);
    weights.push(1 - swing, swing * (1 - right), swing * right, 0);
  }
  hem.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  hem.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  skirt.parent.add(pleats);
  skirt.removeFromParent();
  // Buttoned knit waistband follows the top rather than intersecting the skirt.
  const varsity = root.getObjectByName("Wardrobe_top_varsity_Body");
  const hemBand = new T.LatheGeometry(
    [
      [0.246, 0.969],
      [0.27, 0.969],
      [0.274, 0.98],
      [0.265, 1.038],
      [0.242, 1.043],
    ].map(([r, y]) => new T.Vector2(r, y)),
    48,
  ).scale(1, 1, 0.78);
  add(varsity, "RibbedHem", hemBand, materials.get("shirt"));
  const beret = root.getObjectByName("beret");
  beret.clear();
  const dome = oval([0, 0, 0], [0.431, 0.187, 0.396])
    .rotateZ(-0.16)
    .translate(0.027, 0.389, -0.012);
  const brim = new T.TorusGeometry(0.366, 0.039, 10, 56)
    .rotateX(Math.PI / 2)
    .scale(1, 1.12, 0.9)
    .translate(0, 0.252, -0.016);
  add(
    beret,
    "WoolBeret",
    mergeGeometries([dome, brim, oval([0, 0.315, -0.015], [0.398, 0.119, 0.357])]),
    jacket,
  );
  const petals = Array.from({ length: 5 }, (_, i) => {
    const angle = (i * 2 * Math.PI) / 5;
    const x = 0.212 + 0.036 * Math.sin(angle),
      y = 0.36 + 0.036 * Math.cos(angle);
    return oval([x, y, 0.349 - (x - 0.212) * 0.47], [0.024, 0.024, 0.018]);
  });
  add(
    beret,
    "BeretPin",
    mergeGeometries([...petals, oval([0.212, 0.36, 0.362], [0.018, 0.018, 0.018])]),
    materials.get("shirt"),
  );
  const cap = root.getObjectByName("beanie");
  cap.clear();
  add(cap, "KnittedCap", oval([0, 0.352, -0.018], [0.38, 0.241, 0.332]), jacket);
  const band = new T.TorusGeometry(0.35, 0.048, 12, 52)
    .rotateX(Math.PI / 2)
    .scale(1, 1.19, 0.91)
    .translate(0, 0.23, -0.007);
  add(
    cap,
    "FoldedBand",
    mergeGeometries([band, oval([0, 0.592, -0.018], [0.07, 0.066, 0.07])]),
    trim,
  );
}

// Leave the pelvis in place as the chest turns. Shoes roll independently at the ankles.
function bake(root, clip, poses, feet) {
  const count = poses.Body.length / 4;
  const times = Array.from({ length: count }, (_, i) => (clip.duration * i) / (count - 1));
  const tracks = Object.entries(poses).map(
    ([bone, values]) => new T.QuaternionKeyframeTrack(bone + ".quaternion", times, values),
  );
  if (clip.name.endsWith("Idle")) tracks.push(...blinkTracks(root, clip.duration));
  const carry = clip.name.startsWith("Carry");
  if (carry) {
    for (const track of clip.tracks.filter((t) => /Arm|Elbow|Wrist/.test(t.name))) {
      const i = tracks.findIndex((t) => t.name === track.name);
      tracks[i] = track.clone().scale(clip.duration / track.times.at(-1));
    }
  }
  const body = root.getObjectByName("Body");
  const pivot = new T.Vector3(0, root.getObjectByName("LeftLeg").position.y, 0);
  const point = new T.Vector3();
  const positions = [];
  const mixer = new T.AnimationMixer(root);
  mixer
    .clipAction(new T.AnimationClip(clip.name, clip.duration, tracks))
    .setLoop(T.LoopOnce, 1)
    .play().clampWhenFinished = true;
  const run = clip.name.endsWith("Run");
  const walk = clip.name.endsWith("Walk");
  for (const time of times) {
    mixer.setTime(time);
    const phase = (time / clip.duration) * Math.PI * 2;
    body.position.copy(pivot).applyQuaternion(body.quaternion).negate().add(pivot);
    body.position.x -= (walk ? 0.045 : run ? 0.026 : 0.015) * Math.sin(phase);
    root.updateMatrixWorld(true);
    let floor = Infinity;
    for (const mesh of feet) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++)
        floor = Math.min(floor, point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).y);
    }
    // Continue the centre of mass along a smooth arc once the rear foot pushes off.
    const flight = -0.035 + 0.054 * Math.cos(phase * 2 + 1.74);
    const lift = run ? Math.max(0, flight - (body.position.y - floor)) : 0;
    positions.push(body.position.x, body.position.y - floor + lift, body.position.z);
  }
  body.position.set(0, 0, 0);
  mixer.stopAllAction();
  tracks.push(new T.VectorKeyframeTrack("Body.position", times, positions));
  return new T.AnimationClip(clip.name, clip.duration, tracks);
}

export function fitBody({ scene, materials }, { hand, head: sculpt, body }) {
  const head = scene.getObjectByName("Head");

  head.scale.setScalar(1.08);
  face(head, materials, sculpt.eyes);
  tailor(scene, materials, body);
  return dress(scene, materials, body, hand);
}

export function chibi({ scene }, clips, poses, feet) {
  return clips.map((clip) => {
    const name = clip.name.replace(/^Carry/, "");
    if (!poses[name]) return clip;
    const source = clips.find((c) => c.name === name);
    const fitted = new T.AnimationClip(clip.name, source.duration, clip.tracks);
    return bake(scene, fitted, poses[name], feet);
  });
}
