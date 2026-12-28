import { useGLTF } from "@react-three/drei";
import { useLayoutEffect } from "react";
import { Mesh, Texture, type Object3D } from "three";
import { CONSTRAINED } from "./quality";

export function disposeModel(source: Object3D) {
  source.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const material of [o.material].flat()) {
      for (const map of Object.values(material)) {
        if (!(map instanceof Texture)) continue;
        map.dispose();
        // Safari can keep a decoded bitmap long after its last reference.
        if (typeof ImageBitmap !== "undefined" && map.image instanceof ImageBitmap)
          map.image.close();
      }
      material.dispose();
    }
  });
}

const models = new Map<string, { users: number; timer?: ReturnType<typeof setTimeout> }>();

/** Only for GLBs whose consumers all participate, including the yacht in the travel film. */
export function useSceneryModel(url: string, release = true) {
  const model = useGLTF(url);
  useLayoutEffect(() => {
    if (!CONSTRAINED || !release) return;
    const entry = models.get(url) ?? { users: 0 };
    clearTimeout(entry.timer);
    entry.users++;
    models.set(url, entry);
    return () => {
      if (--entry.users) return;
      // Keep the source across a short return trip or the hand-off to the next scene.
      entry.timer = setTimeout(() => {
        models.delete(url);
        useGLTF.clear(url);
        disposeModel(model.scene);
      }, 15_000);
    };
  }, [model, release, url]);
  return model;
}
