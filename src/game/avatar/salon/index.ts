import * as T from "three";
import { SALON_STYLES } from "../../../identity/avatar.ts";
import type { RenderTier } from "../../engine/quality.ts";
import { cut } from "./cut.ts";
import { movesWithHead, splitHairTip } from "../hair-motion.ts";
import { Groom, type Detail } from "./groom.ts";
import { paintedGeometry } from "./painted.ts";
import { createSilk } from "./silk.ts";

// Both shop entries use one two-block cut. The style ID, dye and response
// remain owned by the rig, even when two avatars use the same buffer.
export function salonModel(id: string) {
  return id === "salon-hawk" ? "salon-samurai" : id;
}

const ids = new Set(SALON_STYLES.map((item) => item.id));
const cache = new Map<string, { geometry: T.BufferGeometry; users: number }>();
const idle = new Set<string>();

// Shared immutable geometry. Keep a bounded pool of recent idle cuts to
// absorb camera movement across a tier boundary and repeated shop previews.
function borrow(key: string, style: string, hat: boolean, lod: Detail) {
  let entry = cache.get(key);
  if (!entry) {
    let geometry: T.BufferGeometry;
    if (
      style === "salon-lensa" ||
      style === "salon-awan" ||
      style === "salon-senja" ||
      style === "salon-illuga" ||
      style === "salon-aether-short"
    )
      geometry = paintedGeometry(style, hat, lod);
    else {
      const g = new Groom(hat, lod, style);
      cut(g, style.slice(6));
      geometry = g.finish();
    }
    if (movesWithHead(style)) geometry.morphAttributes = {};
    else if (lod !== 2) splitHairTip(geometry, style);
    entry = { geometry, users: 0 };
    cache.set(key, entry);
  }
  idle.delete(key);
  entry.users++;
  return entry.geometry;
}
function release(key: string) {
  const entry = cache.get(key);
  if (!entry || --entry.users) return;
  idle.add(key);
  if (idle.size <= 12) return;
  const oldest = idle.values().next().value!;
  cache.get(oldest)!.geometry.dispose();
  cache.delete(oldest);
  idle.delete(oldest);
}

export function salonHair(head: T.Object3D) {
  let key = "",
    style = "",
    hat = false,
    lod: Detail = 0;
  let mesh: T.Mesh | undefined;
  const group = new T.Group();
  const finishes: Partial<Record<Detail, ReturnType<typeof createSilk>>> = {};
  let color = "",
    complexion = "",
    shadow = false;
  const finish = () => (finishes[lod] ??= createSilk(lod));
  const clear = () => {
    group.removeFromParent();
    group.clear();
    release(key);
    key = style = "";
    mesh = undefined;
  };
  const mount = () => {
    const name = (hat ? "HairHat_" : "HairLocks_") + style;
    const model = salonModel(style);
    const next = model + (hat ? "/brim/" : "/full/") + lod;
    const geometry = borrow(next, model, hat, lod);
    release(key);
    key = next;
    const { material } = finish();
    if (!mesh) {
      mesh = new T.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.userData["hairFlow"] = "locks";
      group.add(mesh);
    } else {
      mesh.geometry = geometry;
      mesh.material = material;
      mesh.morphTargetInfluences = [];
      mesh.morphTargetDictionary = {};
      mesh.updateMorphTargets();
    }
    mesh.name = name;
    group.name = "HairStyle_" + style;
    group.userData["hairStyle"] = style;
    if (!group.parent) head.add(group);
  };
  return {
    apply(id: string, covered: boolean, shade: string, silhouette: boolean, skin: string) {
      if (!ids.has(id)) {
        if (style) clear();
        return;
      }
      if (style !== id || hat !== covered) {
        style = id;
        hat = covered;
        mount();
      }
      color = shade;
      complexion = skin;
      shadow = silhouette;
      finish().dye(style, color, shadow, complexion);
    },
    setTier(tier: RenderTier) {
      const next = tier === "HIGH" ? 0 : tier === "MEDIUM" ? 1 : 2;
      if (lod !== next) {
        lod = next;
        if (style) {
          mount();
          finish().dye(style, color, shadow, complexion);
        }
      }
    },
    dispose() {
      clear();
      for (const item of Object.values(finishes)) item.material.dispose();
    },
  };
}
