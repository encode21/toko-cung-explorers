// Contact sheet of head close-ups: one rig rendered into a grid of viewports.
import * as T from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  createExplorerRig,
  EXPLORER_SCALE,
  EXPLORER_URL,
} from "../../../src/game/avatar/explorer-rig";
import { preloadPaintedHair } from "../../../src/game/avatar/salon/painted";
import { explorerClips } from "../../../src/game/avatar/explorer-clips";
import { DEFAULT_EXPLORER, normalizeExplorer } from "../../../src/identity/explorer";

import type { RenderTier } from "../../../src/game/engine/quality";
import type { HairStyle, Expression } from "../../../src/identity/avatar";

const thumbnail = new URLSearchParams(location.search).has("thumbnail");
const cutout = thumbnail || new URLSearchParams(location.search).has("outfit");
const renderer = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  alpha: cutout,
});
renderer.setSize(innerWidth, innerHeight);
renderer.autoClear = false;
document.body.append(renderer.domElement);
const scene = new T.Scene();
scene.add(new T.HemisphereLight("#eef6ff", "#baa58d", 2));
const key = new T.DirectionalLight("#ffffff", 2);
scene.add(key);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const [asset, base] = await Promise.all([
  loader.loadAsync(EXPLORER_URL),
  loader.loadAsync("/assets/characters/base-avatar-v2.glb"),
  // Single-frame captures must use the same finished atlas as the shop.
  preloadPaintedHair(),
]);
const rig = createExplorerRig(asset.scene, explorerClips(asset.animations, base.animations));
scene.add(rig.scene);
const head = rig.scene.getObjectByName("Head")!;
rig.actions.get("Idle")!.play();
rig.mixer.update(0.2);
const camera = new T.PerspectiveCamera(30, 1, 0.1, 30);
type Cell = Record<string, boolean | string | number | Record<string, string>>;
// Show the actual sculpt and normals without dyes, vertex tint or silk shading.
// The rest of the rig stays in its normal materials to expose any scalp gaps.
const clay = new T.MeshStandardMaterial({ color: 0x999999, roughness: 1, side: T.DoubleSide });
function renderClay(hair: string) {
  const saved = new Map<T.Mesh, T.Material | T.Material[]>();
  try {
    for (const group of head.children) {
      if (group.userData["hairStyle"] !== hair) continue;
      group.traverseVisible((part) => {
        if (!(part instanceof T.Mesh)) return;
        saved.set(part, part.material);
        part.material = clay;
      });
    }
    if (!saved.size) throw new Error("No visible geometry for " + hair);
    renderer.render(scene, camera);
  } finally {
    saved.forEach((material, mesh) => (mesh.material = material));
  }
}
Object.assign(window, {
  hairSheet: {
    ready: true,
    render(cells: Cell[], columns: number, background = "#a99088") {
      const size = Math.floor(innerWidth / columns);
      renderer.setScissorTest(false);
      renderer.setClearColor(background, cutout ? 0 : 1);
      renderer.clear();
      renderer.setScissorTest(true);
      cells.forEach((cell, i) => {
        rig.apply(
          normalizeExplorer({
            ...DEFAULT_EXPLORER,
            headwear: "none",
            back: "none",
            ...cell,
            colors: {
              ...DEFAULT_EXPLORER.colors,
              hair: "#6b4630",
              skin: "#eac09a",
              ...(typeof cell.palette === "object" ? cell.palette : {}),
            },
          }),
          false,
          {
            hair: (cell.hair ?? "short") as "short",
            expression: (cell.expression ?? "smile") as Expression,
          },
        );
        rig.updateProportions("Idle");
        rig.updateHair?.(1 / 30, 0, (cell["tier"] ?? "HIGH") as RenderTier);
        const trail = !!cell.aura && cell.aura !== "none";
        rig.updateEffects(1 / 30, "HIGH", false, trail);
        rig.scene.getObjectByName("VisualAge")!.visible = !trail;
        if (
          String(cell.hair).startsWith("salon-") &&
          !head.children.some((part) => part.visible && part.userData["hairStyle"] === cell.hair)
        )
          throw new Error("Salon style unavailable: " + cell.hair);
        if (thumbnail) {
          // Neutral head on transparency. This page never renders the body or expression.
          for (const part of head.parent!.children) part.visible = part === head;
          for (const part of head.children)
            if (
              !part.userData["hairStyle"] &&
              part.name !== "Head_skin" &&
              !part.name.startsWith("EarFold_")
            )
              part.visible = false;
        }
        scene.updateMatrixWorld(true);
        const target = head.getWorldPosition(new T.Vector3());
        target.y += Number(cell.lift ?? 0.06);
        if (typeof cell.focus === "number") target.set(0, cell.focus, 0);
        if (trail) target.set(-0.55, 1.13, -0.17);
        const distance = Number(cell.distance ?? 2.4);
        const angle = (Number(cell.angle ?? 0) * Math.PI) / 180;
        camera.position
          .copy(target)
          .add(
            new T.Vector3(
              Math.sin(angle) * distance,
              Number(cell.height ?? 0.3),
              Math.cos(angle) * distance,
            ),
          );
        camera.lookAt(target);
        key.position.copy(camera.position).add(new T.Vector3(1.5, 2.5, 0.5));
        const x = (i % columns) * size,
          y = innerHeight - (Math.floor(i / columns) + 1) * size;
        renderer.setViewport(x, y, size, size);
        renderer.setScissor(x, y, size, size);
        if (cell["isolate"]) {
          // Thumbnail of only the actual garment, using the same pose and dyes.
          const hidden: T.Mesh[] = [];
          rig.scene.traverseVisible((node) => {
            if (!(node instanceof T.Mesh)) return;
            const slot = cell["isolate"];
            if (
              ["eyewear", "expression", "hair"].includes(String(slot)) &&
              (node.name === "Head_skin" || node.name.startsWith("EarFold_"))
            )
              return;
            for (let ancestor: T.Object3D | null = node; ancestor; ancestor = ancestor.parent) {
              if (slot === "gown" && ["top", "bottom"].includes(ancestor.userData["wardrobeSlot"]))
                return;
              if (slot === "hair" && ancestor.userData["hairStyle"] === cell.hair) return;
              if (slot === "expression" && ancestor.userData["collectionFace"] === cell.expression)
                return;
              if (
                ancestor.userData["wardrobeSlot"] === cell["isolate"] ||
                ancestor.parent?.name === "Socket_" + cell["isolate"]
              )
                return;
            }
            hidden.push(node);
          });
          for (const mesh of hidden) mesh.visible = false;
          renderer.render(scene, camera);
          for (const mesh of hidden) mesh.visible = true;
        } else if (cell["clay"]) renderClay(String(cell.hair));
        else renderer.render(scene, camera);
      });
    },
  },
});

// Comparison and timing tools use the exact GLB, lens and lamps from the contact sheet.
// Views run on a separate page from the timed workload, with one clean pose per style.
type BenchmarkCut = { id: HairStyle; label: string; shade: string };
type SalonView = {
  label: string;
  yaw: number;
  pitch: number;
  distance: number;
  gameplay?: boolean;
};
function dressedRig(cut: BenchmarkCut, age: "child" | "adult") {
  const model = createExplorerRig(asset.scene, explorerClips(asset.animations, base.animations));
  model.apply(
    normalizeExplorer({
      ...DEFAULT_EXPLORER,
      age,
      headwear: "none",
      back: "none",
      colors: { ...DEFAULT_EXPLORER.colors, hair: cut.shade, skin: "#eac09a" },
    }),
    false,
    { hair: cut.id, expression: "smile" },
  );
  return model;
}

function renderAngles(cut: BenchmarkCut, age: "child" | "adult", views: SalonView[]) {
  rig.scene.visible = false;
  const model = dressedRig(cut, age);
  scene.add(model.scene);
  try {
    model.actions.get("Idle")!.play();
    model.mixer.update(0.2);
    model.updateProportions("Idle");
    model.updateHair!(1 / 30, 0, "HIGH");
    scene.updateMatrixWorld(true);
    const skull = model.scene.getObjectByName("Head")!;
    const center = skull.getWorldPosition(new T.Vector3());
    if (!skull.children.some((part) => part.visible && part.userData["hairStyle"] === cut.id))
      throw new Error("Missing hairstyle: " + cut.id);
    const side = innerWidth / 4;
    const rowHeight = innerHeight / 2;
    renderer.setScissorTest(false);
    renderer.setClearColor("#a99088");
    renderer.clear();
    renderer.setScissorTest(true);
    views.forEach((view, i) => {
      if (view.gameplay) model.updateHair!(1 / 30, 0, "MEDIUM");
      const focus = center.clone();
      if (view.gameplay) focus.set(0, 1 / EXPLORER_SCALE, 0);
      else focus.y += 0.115;
      const yaw = T.MathUtils.degToRad(view.yaw);
      const horizontal = Math.cos(view.pitch);
      const offset = new T.Vector3(
        Math.sin(yaw) * horizontal,
        Math.sin(view.pitch),
        Math.cos(yaw) * horizontal,
      );
      camera.position
        .copy(focus)
        .addScaledVector(offset, view.gameplay ? view.distance / EXPLORER_SCALE : view.distance);
      camera.fov = view.gameplay ? 58 : 30;
      camera.updateProjectionMatrix();
      camera.lookAt(focus);
      key.position.copy(camera.position).add(new T.Vector3(1.5, 2.5, 0.5));
      const x = (i % 4) * side,
        y = innerHeight - Math.floor(i / 4) * rowHeight - side;
      renderer.setViewport(x, y, side, side);
      renderer.setScissor(x, y, side, side);
      renderer.render(scene, camera);
    });
  } finally {
    scene.remove(model.scene);
    model.dispose();
    rig.scene.visible = true;
    camera.fov = 30;
    camera.updateProjectionMatrix();
  }
}

function profileTier(cuts: BenchmarkCut[], tier: RenderTier, warmup: number, frames: number) {
  const gl = renderer.getContext();
  const sample = new Uint8Array(4);
  const dt = 1 / 60;
  const lens = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 30);
  lens.position.set(0, 1.38, 5.6);
  lens.lookAt(0, 0.84, 0);
  key.position.copy(lens.position).add(new T.Vector3(1.5, 2.5, 0.5));
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.setClearColor("#a99088");
  rig.scene.visible = false;
  const actors = cuts.map((cut, i) => {
    const model = dressedRig(cut, "adult");
    model.actions.get("Walk")!.play();
    const pivot = new T.Group();
    pivot.add(model.scene);
    pivot.position.x = (i - 2) * 1.24;
    pivot.scale.setScalar(EXPLORER_SCALE);
    scene.add(pivot);
    return { model, pivot };
  });
  function frame(index: number) {
    for (let i = 0; i < actors.length; i++) {
      const { model, pivot } = actors[i]!;
      pivot.rotation.y = 2 * Math.PI * (index / frames + i / actors.length);
      model.mixer.update(dt);
      model.updateProportions("Walk");
      model.updateHair!(dt, 4.2, tier);
    }
    renderer.clear();
    renderer.render(scene, lens);
    // Some headless drivers queue even after finish(). Reading one pixel forces a
    // completed frame. Both synchronization costs are included in elapsed time.
    gl.finish();
    gl.readPixels(innerWidth >> 1, innerHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
  }
  try {
    for (let i = -warmup; i < 0; i++) frame(i);
    const elapsed = new Float64Array(frames);
    for (let i = 0; i < frames; i++) {
      const start = performance.now();
      frame(i);
      elapsed[i] = performance.now() - start;
    }
    const { calls, triangles } = renderer.info.render;
    // Freeze this exact pose. Measure the real WebGL draw delta of each hair group
    // without counting the character, outfit, face, or any other actor.
    const hair = actors.map(({ model }, i) => {
      const id = cuts[i]!.id;
      const group = model.scene
        .getObjectByName("Head")!
        .children.find((part) => part.visible && part.userData["hairStyle"] === id);
      if (!group) throw new Error("Missing hair group: " + id);
      const materials = new Set<T.Material>();
      group.traverseVisible((part) => {
        if (part instanceof T.Mesh) {
          const list = Array.isArray(part.material) ? part.material : [part.material];
          for (const mat of list) if (mat.visible) materials.add(mat);
        }
      });
      group.visible = false;
      renderer.clear();
      renderer.render(scene, lens);
      group.visible = true;
      const drawCalls = calls - renderer.info.render.calls;
      const hairTriangles = triangles - renderer.info.render.triangles;
      if (drawCalls < 1 || hairTriangles < 1 || materials.size < 1)
        throw new Error("No visible hair draws: " + id);
      return { id, triangles: hairTriangles, drawCalls, materials: materials.size };
    });
    renderer.clear();
    renderer.render(scene, lens);
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
      throw new Error("WebGL profiling error");
    return { elapsedMs: Array.from(elapsed), scene: { drawCalls: calls, triangles }, hair };
  } finally {
    for (const { model, pivot } of actors) {
      scene.remove(pivot);
      model.dispose();
    }
    rig.scene.visible = true;
  }
}

function driverInfo() {
  const gl = renderer.getContext();
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  return {
    renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
    version: gl.getParameter(gl.VERSION),
    antialias: gl.getContextAttributes()?.antialias,
    width: gl.drawingBufferWidth,
    height: gl.drawingBufferHeight,
    pixelRatio: renderer.getPixelRatio(),
    shadows: renderer.shadowMap.enabled,
  };
}

Object.assign(window, { salonBenchmark: { renderAngles, profileTier, driverInfo } });
