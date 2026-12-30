import { Mesh, type BufferGeometry, type Material } from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const waiting: { run: () => void; priority: number }[] = [];
let active = 0,
  requests = 0,
  hits = 0;
function pump() {
  while (active < 4 && waiting.length) waiting.shift()!.run();
}
export function loadPetFile(url: string, priority = 1, needed = () => true) {
  return schedulePetAsset(priority, () => loader.loadAsync(url), needed);
}
export function schedulePetAsset<T>(priority: number, load: () => Promise<T>, needed = () => true) {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      if (!needed()) {
        reject(new Error("Pet no longer visible"));
        return;
      }
      active++;
      requests++;
      load()
        .then(resolve, reject)
        .finally(() => {
          active--;
          pump();
        });
    };
    waiting.push({ run, priority });
    waiting.sort((a, b) => a.priority - b.priority);
    pump();
  });
}

type Entry = { refs: number; load: Promise<GLTF>; asset?: GLTF };
const cache = new Map<string, Entry>();
const failures = new Map<string, number>();
// Keep near and far buffers for all 15 converted species during a camera sweep.
export const petCacheLimit = 32;
function evict(keep: number) {
  for (const [url, item] of cache) {
    if (cache.size <= keep) break;
    if (item.refs || !item.asset) continue;
    cache.delete(url);
    const geometries = new Set<BufferGeometry>(),
      materials = new Set<Material>();
    for (const scene of item.asset.scenes)
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          geometries.add(o.geometry);
          for (const mat of [o.material].flat()) materials.add(mat);
        }
      });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  }
}
export function clearIdlePets() {
  evict(0);
}
export function petAssetStats() {
  let refs = 0;
  for (const item of cache.values()) refs += item.refs;
  return { entries: cache.size, active, queued: waiting.length, refs, hits, requests };
}
export function acquirePet(url: string, priority: number) {
  let item = cache.get(url);
  if (item) {
    hits++;
    cache.delete(url);
  } else {
    async function request() {
      if ((failures.get(url) ?? 0) > Date.now()) throw new Error("Pet asset cooling down");
      const needed = () => !!item?.refs;
      try {
        return await loadPetFile(url, priority, needed);
      } catch (error) {
        if (!needed()) throw error;
        await new Promise((resolve) => setTimeout(resolve, 600));
        try {
          return await loadPetFile(url, priority, needed);
        } catch (retry) {
          if (needed()) failures.set(url, Date.now() + 60000);
          throw retry;
        }
      }
    }
    const load = Promise.resolve()
      .then(request)
      .then(
        (asset) => {
          item!.asset = asset;
          failures.delete(url);
          evict(petCacheLimit);
          return asset;
        },
        (error) => {
          cache.delete(url);
          throw error;
        },
      );
    item = { refs: 0, load };
  }
  cache.set(url, item);
  const entry = item;
  entry.refs++;
  let released = false;
  return {
    load: entry.load,
    release() {
      if (released) return;
      released = true;
      entry.refs--;
      if (!entry.refs) evict(petCacheLimit);
    },
  };
}
