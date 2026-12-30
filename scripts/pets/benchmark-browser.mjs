// Vite entry point for benchmark-pets.mjs. No debug hooks are added to the game.
import {
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  OrthographicCamera,
  Scene,
  Skeleton,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { worldPetRig, companionRig } from "@rig";
import { mountType } from "@/game/pets/ride";

import { lineup as converted } from "./benchmark-lineup.mjs";
const mixed = [...converted, "celestial", "naga", "kirana", "nila"];
const now = () => performance.now();
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const sum = (a) => a.reduce((acc, x) => acc + x, 0);
const mean = (a) => (a.length ? sum(a) / a.length : null);
const renderer = new WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const gl = renderer.getContext();
const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
const gpu = gl.getExtension("WEBGL_debug_renderer_info");
window.device = {
  driver: gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
  timer: !!timer,
  dpr: devicePixelRatio,
};
const aspect = innerWidth / innerHeight;
const camera = new OrthographicCamera(-aspect, aspect, 1, -1, 0.1, 160);
camera.position.z = 60;
const scene = new Scene();
scene.background = new Color(0xdbe8f0);
const key = new DirectionalLight(0xfff5df, 1.65);
key.position.set(-3, 5, 4);
scene.add(key, new HemisphereLight(0xe5f4ff, 0xe8c4bc, 1.92));
let parsed, init, created;
const parse = GLTFLoader.prototype.parse;
GLTFLoader.prototype.parse = function (data, path, done, fail) {
  const start = now();
  return parse.call(
    this,
    data,
    path,
    (result) => {
      parsed.push(now() - start);
      done(result);
    },
    fail,
  );
};
const skeletonInit = Skeleton.prototype.init;
Skeleton.prototype.init = function (...args) {
  const start = now();
  const result = skeletonInit.apply(this, args);
  init.push(now() - start);
  return result;
};
const objects = [];
const still = { speed: 0, happy: Infinity, sit: 0, roll: 0, distance: 3 };
function clear() {
  for (const { holder, rig } of objects) {
    holder.removeFromParent();
    rig.dispose();
  }
  objects.length = 0;
}
async function populate(kinds, mount = false, preview = false) {
  const columns = Math.min(kinds.length, Math.ceil(Math.sqrt(kinds.length * aspect)));
  const rows = Math.ceil(kinds.length / columns);
  for (const [i, kind] of kinds.entries()) {
    const mounted = mount && !!mountType(kind),
      flying = mounted && mountType(kind) === "air";
    const start = now();
    const rig = (preview ? companionRig : worldPetRig)(kind, 3, 1, mounted);
    created.push(now() - start);
    const holder = new Group(),
      pose = { ...still, speed: flying ? 12 : 1.2 };
    holder.add(rig.root);
    holder.position.set(
      ((2 * ((i % columns) + 0.5)) / columns - 1) * aspect,
      1 - (2 * (Math.floor(i / columns) + 0.5)) / rows,
      0,
    );
    scene.add(holder);
    objects.push({ rig, holder, flying, pose });
  }
  await ready();
  for (const { rig, holder } of objects) {
    rig.animate(0, 1 / 60, still);
    rig.root.rotation.set(0.14, -0.58, 0);
    rig.root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(rig.root, true);
    if (box.isEmpty()) throw Error("Pet loaded with no visible geometry");
    const size = box.getSize(new Vector3());
    rig.root.position.sub(box.getCenter(new Vector3()));
    holder.scale.setScalar(1.77 * Math.min(aspect / (columns * size.x), 1 / (rows * size.y)));
  }
}
function ready() {
  return Promise.all(objects.map((o) => o.rig.ready));
}
function animate(i, distance) {
  for (const [j, { rig, pose, flying }] of objects.entries()) {
    pose.distance = typeof distance === "number" ? distance : distance(j);
    rig.animate(i / 60, 1 / 60, pose, flying);
  }
}
const repeated = (n, choose) => Array.from({ length: n }, (_, i) => choose(i));
function layout(name, count) {
  if (name === "gorilla") return Array(count).fill("gorila");
  if (name === "catalog") return ["husky"];
  if (name === "lod") return ["gorila", "naga_mecha", "shiba", "celestial"];
  return repeated(count, (i) => mixed[i % mixed.length]);
}

function resources(warm) {
  const entries = performance.getEntriesByType("resource");
  if (!warm) entries.push(...performance.getEntriesByType("navigation"));
  const fetched = entries.filter((e) => e.name.startsWith(location.origin + "/"));
  const glbs = fetched.filter((e) => /\.glb($|\?)/.test(e.name));
  return {
    requests: fetched.length,
    transferBytes: sum(fetched.map((e) => e.transferSize)),
    glbs: glbs.length,
    glbBytes: sum(glbs.map((e) => e.transferSize)),
    glbBodyBytes: sum(glbs.map((e) => e.encodedBodySize)),
  };
}

window.benchmark = async ({ name, count, frames, warm }) => {
  init = [];
  created = [];
  parsed = [];
  if (warm) performance.clearResourceTimings();
  const heapBefore = performance.memory?.usedJSHeapSize;
  const start = now();
  const kinds = layout(name, count);
  await populate(kinds, name === "mounted", name === "catalog");
  const loaded = now();
  renderer.render(scene, camera);
  await nextFrame();
  const firstFrame = now();
  const periods = [],
    cpu = [],
    animation = [],
    queries = [],
    gpuTimes = [],
    triangles = [],
    calls = [],
    geo = [],
    textures = [];
  const levels = new Set();
  let previous = firstFrame;
  let invalid = false;
  const glTimer = timer ? timer.TIME_ELAPSED_EXT : null;
  function collect() {
    if (!timer) return;
    if (gl.getParameter(timer.GPU_DISJOINT_EXT)) invalid = true;
    while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = queries.shift();
      gpuTimes.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query);
    }
  }
  for (let i = 0; i < frames; i++) {
    const t = now();
    const turn = Math.floor(i / 10);
    if (i && i % 10 === 0) {
      if (name === "swap" || name === "catalog") {
        clear();
        if (name === "swap" || turn % 2 === 0)
          await populate([converted[turn % converted.length]], false, name === "catalog");
      }
      if (name === "scene") {
        clear();
        await populate(turn % 2 ? ["panda", "shiba"] : kinds);
      }
    }
    const at = now();
    const distances = [3, 15, 27, 45, 27, 15];
    animate(
      i,
      name === "lod"
        ? distances[turn % 6]
        : name === "remote"
          ? (j) => ((j + turn) % 2 ? 3 : 42)
          : 3,
    );
    animation.push(now() - at);
    if ((name === "lod" || name === "remote") && i % 10 === 0) await ready();
    for (const { rig } of objects)
      if (rig.root.userData.lod != null) levels.add(rig.root.userData.lod);
    if (timer) {
      const query = gl.createQuery();
      gl.beginQuery(glTimer, query);
      queries.push(query);
    }
    renderer.render(scene, camera);
    if (timer) gl.endQuery(glTimer);
    cpu.push(now() - t);
    const { render, memory } = renderer.info;
    triangles.push(render.triangles);
    calls.push(render.calls);
    geo.push(memory.geometries);
    textures.push(memory.textures);
    await nextFrame();
    const stamp = now();
    periods.push(stamp - previous);
    previous = stamp;
    collect();
  }
  const heapAfter = performance.memory?.usedJSHeapSize;
  for (let i = 0; i < 10 && queries.length; i++) {
    await nextFrame();
    collect();
  }
  for (const q of queries) gl.deleteQuery(q);
  const network = resources(warm);
  clear();
  renderer.render(scene, camera);
  if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error("WebGL error");
  periods.sort((a, b) => a - b);
  const percentile = (p) => periods[Math.ceil(periods.length * p) - 1];
  return {
    name,
    count,
    warm,
    frames,
    initialMs: firstFrame - (warm ? start : 0),
    readyMs: loaded - start,
    instances: created.length,
    instanceMs: mean(created),
    skeletons: init.length,
    skeletonInitMs: mean(init),
    parses: parsed.length,
    parseMs: mean(parsed),
    animationMs: mean(animation),
    fps: 1000 / mean(periods),
    low1: 1000 / mean(periods.slice(-Math.ceil(frames * 0.01))),
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    updateRenderMs: mean(cpu),
    gpuMs: invalid ? null : mean(gpuTimes),
    gpuSamples: invalid ? 0 : gpuTimes.length,
    draws: mean(calls),
    triangles: mean(triangles),
    peakGeometries: Math.max(...geo),
    peakTextures: Math.max(...textures),
    retainedGeometries: renderer.info.memory.geometries,
    retainedTextures: renderer.info.memory.textures,
    heapBefore,
    heapAfter,
    levels: [...levels].sort(),
    ...network,
  };
};

window.compare = async () => {
  init = [];
  created = [];
  parsed = [];
  await populate(converted);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL("image/webp", 0.96);
};
