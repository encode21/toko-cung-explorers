import * as T from "three";
import { createAwanGlasses } from "@/game/avatar/awan-glasses";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { displayHair, hairRig, products } from "./products.mjs";
import { createWing } from "./wing.mjs";
import { WARDROBE } from "@/identity/wardrobe";
import { applyOutfitPose } from "./pose.mjs";
import { changeSet, isPlayerItemFor } from "@/identity/player-wardrobe";
import { canWear, compatibleLook } from "@/identity/garment-variants";
import { availableStyles, mixLook, modelGender } from "./queue.mjs";
import { fabricPath, trimPath, usesCollection } from "@/game/avatar/collection-mesh";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { auditViews } from "./audit.mjs";
import { trialScale } from "@/game/avatar/trial-proportions";
import { createTrialOutfit } from "@/game/avatar/trial-outfit";
import { lightCharacter } from "@/game/avatar/trial-lighting";
import { createTrialProportions } from "@/game/avatar/trial-proportions";
import { applyTrialSkin } from "@/game/avatar/trial-skin";

const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
const ctx = document.querySelector("canvas").getContext("2d");
const rigs = {},
  swatches = new Map();
const textureLoader = new T.TextureLoader();
const slots = ["top", "bottom", "footwear", "neck", "bag"];
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function init(model) {
  if (!model) return;
  const files = { aether: "aether-valeriy-v1", oguri: "oguri-v3", source: "chibi-v4" };
  if (!rigs[model])
    rigs[model] = await loader.loadAsync("/assets/characters/" + files[model] + ".glb");
  return rigs[model];
}
function fabric([url]) {
  if (!url) return;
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
  if (!skin || (!mask && slot !== "set")) throw Error("Missing garment mask for " + slot);
  const groups = g.groups.length
    ? [...g.groups]
    : [{ start: 0, count: g.index.count, materialIndex: 0 }];
  const kept = [];
  g.clearGroups();
  // The original sets have a skin mask only. In the newer collection
  // slot zero also includes the liner that belongs to the player's body.
  const keep = (i) =>
    !skin.getX(i) &&
    (slot === "set" ? !mask || mask.getX(i) > 0 : mask.getX(i) === slots.indexOf(slot) + 1);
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
  return camera;
}
function studio() {
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight("#eef6ff", "#baa58d", 2));
  for (const [x, y, z, intensity] of [
    [3, 4, 4, 2],
    [-3, 2, -2, 0.6],
  ]) {
    const light = new T.DirectionalLight(0xffffff, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  return scene;
}
async function draw({
  model,
  styles,
  tPose = false,
  styled = false,
  audit,
  run = false,
  walk = false,
  side = false,
  build = "regular",
  slot,
  id,
}) {
  const gender = modelGender(model);
  styles ??= [id];
  const w = audit === "detail" ? 640 : audit === "mix" ? 516 : tPose ? 1376 : slot ? 360 : 320,
    h = audit === "detail" ? 600 : audit === "mix" ? 480 : tPose ? 1280 : slot ? 360 : 614;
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
  ctx.canvas.width = tPose ? 2 * w : styles.length * w;
  ctx.canvas.height = tPose ? h : angles.length * h;
  if (!slot) {
    ctx.fillStyle = tPose ? "#fcf2f4" : "#98b4cd";
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  renderer.setSize(w, h);
  if (slot === "eyewear") {
    const scene = studio();
    scene.add(createAwanGlasses(model));
    frame(scene, w, h, -0.29, 0.085);
    return renderer.domElement.toDataURL("image/png");
  }
  if (slot === "hair" || slot === "back") {
    const scene = studio();
    const hair = slot === "hair";
    if (!hair || !id) await init(hair ? model : "source");
    scene.add(
      hair
        ? displayHair(await hairRig(loader, rigs, model, id), model)
        : createWing(rigs.source.scene, id),
    );
    frame(scene, w, h, hair ? -0.29 : 0, hair ? 0.085 : 0);
    return renderer.domElement.toDataURL("image/png");
  }
  const allowed = availableStyles(gender);
  if ((slot === "set" || slots.slice(0, 3).includes(slot)) && !canWear(id, gender))
    throw Error("Incompatible " + gender + " thumbnail " + id);

  for (const [i, style] of styles.entries()) {
    const base = {
      ...DEFAULT_EXPLORER,
      build,
      colors: { ...DEFAULT_EXPLORER.colors, skin: "#f6d7bd" },
      gender,
    };
    const stock = style === "stock" || style === "000";
    let look;
    if (/^\d{3}$/.test(style)) look = mixLook(base, style);
    else if (stock) look = changeSet(base);
    else if (style === "mix") look = mixLook(base, "321");
    else if (slot === "neck" || slot === "bag")
      look = { ...allowed.get("basic-casual"), [slot]: id, colors: base.colors };
    else {
      const approved = allowed.get(style);
      if (!approved) throw Error("Incompatible or missing " + gender + " variant " + style);
      const set = WARDROBE.find(
        (item) => item.slot === "set" && item.collection === style && item.id === "set-" + style,
      );
      look =
        slot === "set"
          ? changeSet({ ...DEFAULT_EXPLORER, gender }, set)
          : {
              ...approved,
              build,
              colors: set && tPose ? { ...approved.colors, skin: base.colors.skin } : base.colors,
            };
    }
    if (!compatibleLook(look) || look.gender !== gender)
      throw Error("Invalid " + gender + " outfit " + style);
    const styling = styled
      ? WARDROBE.filter(
          (item) => item.collection === style && ["neck", "bag", "hair"].includes(item.slot),
        )
      : [];
    let hair;
    for (const item of styling) {
      if (!isPlayerItemFor(item, gender)) throw Error("Incompatible styling " + item.id);
      if (item.slot === "hair") hair = item.id;
      else look = { ...look, [item.slot]: item.id };
    }
    const [rig] = await Promise.all([
      hair ? hairRig(loader, rigs, model, hair) : init(model),
      init("source"),
    ]);
    const avatar = clone(rig.scene);
    const scene = studio();
    scene.add(avatar);
    const night = { value: 0 };
    const restoreSkin = applyTrialSkin(avatar, model, look.colors.skin);
    const restoreLights = lightCharacter(avatar, rig.scene, night);
    const fabrics = {
      top: await fabric(fabricPath(model, look, "top")),
      bottom: await fabric(fabricPath(model, look, "bottom")),
      trim: await fabric(trimPath(look)),
    };
    const printed = usesCollection(look);
    const undress = createTrialOutfit(
      avatar,
      model,
      printed ? null : rigs.source.scene,
      look,
      rig.scene,
      night,
      fabrics,
    );
    const marks = avatar.getObjectByName("SharedOutfit")?.geometry.attributes.garmentSlot?.array;
    if (
      !undress ||
      (printed && slot !== "set" && (!marks || ![1, 2, 3].every((n) => marks.includes(n))))
    )
      throw Error("Missing garment on " + model + " " + style);
    for (const item of styling)
      if (item.slot !== "hair" && !marks?.includes(slots.indexOf(item.slot) + 1))
        throw Error("Missing accessory " + item.id);
    const action = tPose ? "T" : run ? "Run" : walk ? "Walk" : "Idle";
    if (!tPose) {
      const mixer = new T.AnimationMixer(avatar);
      mixer.clipAction(rig.animations.find((c) => c.name === action)).play();
      mixer.update(run ? 0.11 : 0.2);
    }
    const proportions = createTrialProportions(avatar, model);
    proportions.apply(look, action);
    if (tPose) {
      // No idle or arm-clearance pass. Rotate the same clothed clone under
      // fixed lights and keep one orthographic scale for the two projections.
      applyOutfitPose(avatar, model, "T");
      if (audit) {
        avatar.scale.setScalar(trialScale(model, look));
        auditViews(scene, avatar, renderer, ctx, fabrics, audit === "detail");
      } else {
        const camera = frame(scene, w, h, 0, 0);
        ctx.drawImage(renderer.domElement, 0, 0);
        avatar.rotateOnWorldAxis(new T.Vector3(0, 1, 0), Math.PI);
        [camera.left, camera.right] = [-camera.right, -camera.left];
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        ctx.drawImage(renderer.domElement, w, 0);
      }
    } else {
      if (slot) isolate(avatar, slot);
      for (const [j, angle] of angles.entries()) {
        frame(scene, w, h, T.MathUtils.degToRad(angle), pitch);
        ctx.drawImage(renderer.domElement, w * i, h * j);
      }
    }
    proportions.restore();
    undress();
    restoreLights();
    restoreSkin?.();
    avatar.traverse((m) => m.skeleton?.dispose());
  }
  return audit === "mix"
    ? ctx.canvas.toDataURL("image/webp", 0.93)
    : ctx.canvas.toDataURL("image/png");
}
window.collections = { init, draw, products };
