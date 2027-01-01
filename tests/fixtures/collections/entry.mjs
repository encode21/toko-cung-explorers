import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { createTrialOutfit } from "@/game/avatar/trial-outfit";
import { lightCharacter } from "@/game/avatar/trial-lighting";
import { createTrialProportions } from "@/game/avatar/trial-proportions";
import { applyTrialSkin } from "@/game/avatar/trial-skin";

const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
const ctx = document.querySelector("canvas").getContext("2d");
const rigs = {},
  swatches = new Map();
const textureLoader = new T.TextureLoader();
const slots = ["top", "bottom", "footwear"];
async function init() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(
    Object.entries({ aether: "aether-valeriy-v1", oguri: "oguri-v3", source: "chibi-v4" }).map(
      async ([id, name]) => {
        rigs[id] = await loader.loadAsync("/assets/characters/" + name + ".glb");
      },
    ),
  );
}
function fabric(style, model) {
  const url = "/assets/wardrobe/fabric/" + style + "-" + model + ".webp";
  if (!swatches.has(url))
    swatches.set(
      url,
      textureLoader.loadAsync(url).then((tex) => {
        tex.colorSpace = T.SRGBColorSpace;
        tex.flipY = false;
        return tex;
      }),
    );
  return swatches.get(url);
}

// Keep the original indices and material groups outside the selected part untouched.
function isolate(avatar, slot) {
  const garment = avatar.getObjectByName("SharedOutfit");
  avatar.traverse((m) => {
    if (m.isMesh && m !== garment) m.visible = false;
  });
  const g = garment.geometry;
  const mask = g.attributes.garmentSlot;
  const skin = g.attributes.outfitSkin;
  if (!mask) throw Error("Missing garmentSlot attribute");
  const groups = g.groups.length
    ? [...g.groups]
    : [{ start: 0, count: g.index.count, materialIndex: 0 }];
  const kept = [];
  g.clearGroups();
  const keep = (i) => mask.getX(i) === slots.indexOf(slot) + 1 && !skin.getX(i);
  for (const group of groups) {
    const start = kept.length;
    for (let i = group.start; i < group.start + group.count; i += 3) {
      const a = g.index.getX(i),
        b = g.index.getX(i + 1),
        c = g.index.getX(i + 2);
      if (keep(a) && keep(b) && keep(c)) kept.push(a, b, c);
    }
    if (kept.length > start) g.addGroup(start, kept.length - start, group.materialIndex);
  }
  if (!kept.length) throw Error("No triangles for " + slot);
  g.setIndex(kept);
}

// Measure posed, indexed vertices in camera space so a cropped garment cannot
// inherit its framing from the whole character's skinned bounding volume.
function frame(scene, w, h, yaw, pitch) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 30);
  const direction = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - pitch, yaw);
  camera.position.copy(direction).multiplyScalar(10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const bounds = new T.Box3(),
    p = new T.Vector3();
  scene.updateMatrixWorld(true);
  scene.traverseVisible((m) => {
    if (!m.isMesh) return;
    const g = m.geometry;
    const seen = new Uint8Array(g.attributes.position.count);
    for (let k = 0; k < (g.index?.count ?? seen.length); k++) {
      const i = g.index ? g.index.getX(k) : k;
      if (seen[i]) continue;
      seen[i] = 1;
      m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      bounds.expandByPoint(p);
    }
  });
  const center = bounds.getCenter(new T.Vector3()),
    size = bounds.getSize(new T.Vector3());
  const s = Math.max(size.x / w, size.y / h) * 0.54;
  if (!Number.isFinite(s) || s <= 0) throw Error("Invalid mesh bounds");
  camera.left = center.x - s * w;
  camera.right = center.x + s * w;
  camera.top = center.y + s * h;
  camera.bottom = center.y - s * h;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
async function draw({
  model,
  styles,
  run = false,
  walk = false,
  side = false,
  build = "regular",
  slot,
}) {
  const w = slot ? 360 : 320,
    h = slot ? 360 : 614;
  const angles = slot
    ? [slot === "footwear" ? -50 : -18]
    : run
      ? [43, -127]
      : side
        ? [90, -65]
        : walk
          ? [-20, 140]
          : [0, 180];
  const pitch = slot === "footwear" ? 0.36 : slot ? 0.13 : 0;
  ctx.canvas.width = styles.length * w;
  ctx.canvas.height = angles.length * h;
  if (!slot) {
    ctx.fillStyle = "#98b4cd";
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  renderer.setSize(w, h);
  const rig = rigs[model];
  for (const [i, style] of styles.entries()) {
    const [top, bottom, footwear] =
      style === "mix" ? ["mampang-65", "toko-cung-starter", "basic-casual"] : [style, style, style];
    const look = {
      ...DEFAULT_EXPLORER,
      build,
      colors: { ...DEFAULT_EXPLORER.colors, skin: "#f6d7bd" },
      top: top + "-top",
      bottom: bottom + "-bottom",
      footwear: footwear + "-footwear",
      gender: model === "oguri" ? "female" : "male",
    };
    const scene = new T.Scene();
    const avatar = clone(rig.scene);
    scene.add(avatar, new T.HemisphereLight("#eef6ff", "#baa58d", 2));
    for (const [x, y, z, intensity] of [
      [3, 4, 4, 2],
      [-3, 2, -2, 0.6],
    ]) {
      const light = new T.DirectionalLight(0xffffff, intensity);
      light.position.set(x, y, z);
      scene.add(light);
    }
    const night = { value: 0 };
    const restoreSkin = applyTrialSkin(avatar, model, look.colors.skin);
    const restoreLights = lightCharacter(avatar, rig.scene, night);
    const undress = createTrialOutfit(avatar, model, rigs.source.scene, look, rig.scene, night, {
      top: await fabric(top, model),
      bottom: await fabric(bottom, model),
    });
    const marks = avatar.getObjectByName("SharedOutfit")?.geometry.attributes.garmentSlot?.array;
    if (!marks || ![1, 2, 3].every((n) => marks.includes(n)))
      throw Error("Missing garment on " + model + " " + style);
    const mixer = new T.AnimationMixer(avatar);
    const action = run ? "Run" : walk ? "Walk" : "Idle";
    mixer.clipAction(rig.animations.find((c) => c.name === action)).play();
    mixer.update(run ? 0.11 : 0.2);
    const proportions = createTrialProportions(avatar, model);
    proportions.apply(look, action);
    if (slot && slot !== "set") isolate(avatar, slot);
    for (const [j, angle] of angles.entries()) {
      frame(scene, w, h, T.MathUtils.degToRad(angle), pitch);
      ctx.drawImage(renderer.domElement, w * i, h * j);
    }
    proportions.restore();
    undress();
    restoreLights();
    restoreSkin?.();
    avatar.traverse((m) => m.skeleton?.dispose());
  }
  return ctx.canvas.toDataURL("image/png");
}
window.collections = { init, draw };
