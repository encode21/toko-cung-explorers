/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import * as T from "three";

export const URL = "/assets/airport/airport.glb";
/** GLTFLoader strips dots from node names. */
const find = (root: T.Object3D, name: string) => root.getObjectByName(name.replaceAll(".", ""));

/** Copy a node with its world matrix baked into the geometry so it can be moved as one piece. */
function bake(node: T.Object3D) {
  node.updateWorldMatrix(true, true);
  const out = new T.Group();
  node.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    // Meshopt leaves normalized integers behind; unpack them before applying the matrix.
    const g = new T.BufferGeometry().setIndex(m.geometry.index);
    for (const key of ["position", "normal", "uv"]) {
      const a = m.geometry.getAttribute(key);
      if (!a) continue;
      const v = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) {
        v[i * a.itemSize] = a.getX(i);
        v[i * a.itemSize + 1] = a.getY(i);
        if (a.itemSize > 2) v[i * a.itemSize + 2] = a.getZ(i);
      }
      g.setAttribute(key, new T.BufferAttribute(v, a.itemSize));
    }
    out.add(new T.Mesh(g.applyMatrix4(m.matrixWorld), m.material));
  });
  return out;
}

/** One pack node (plus its collision proxy) moved so its footprint centre lands on x, z. */
export function Piece({
  name,
  collider,
  at,
  yaw = 0,
  y = 0,
  solid = true,
  hide = false,
}: {
  name: string;
  collider?: string;
  at: [number, number];
  yaw?: number;
  y?: number;
  solid?: boolean;
  hide?: boolean;
}) {
  const { scene } = useGLTF(URL);
  const { visual, hull, centre } = useMemo(() => {
    const visual = bake(find(scene, name)!);
    const box = new T.Box3().setFromObject(visual);
    const centre = box.getCenter(new T.Vector3());
    visual.traverse((o) => {
      const m = o as T.Mesh;
      if (m.isMesh) {
        m.castShadow = m.receiveShadow = true;
        const mat = (m.material as T.MeshStandardMaterial).clone();
        mat.transparent = false;
        mat.depthWrite = true;
        mat.alphaTest = 0;
        m.material = mat;
      }
    });
    const hull = solid && collider ? bake(find(scene, collider)!) : null;
    hull?.traverse((o) => ((o as T.Mesh).visible = false));
    return { visual, hull, centre };
  }, [scene, name, collider, solid]);
  return (
    <group position={[at[0], y, at[1]]} rotation-y={yaw}>
      <group position={[-centre.x, 0, -centre.z]}>
        <primitive object={visual} visible={!hide} />
        {hull && (
          <RigidBody type="fixed" colliders="trimesh">
            <primitive object={hull} />
          </RigidBody>
        )}
      </group>
    </group>
  );
}
