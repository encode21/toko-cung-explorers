import { BufferGeometry, Float32BufferAttribute, type Mesh } from "three";

// One small set of surfaces (knees, curved necks and tails) bends nonlinearly.
// Keep their vertex edits private and reapply the last sample on an LOD swap.
export const deformers = new WeakMap<Mesh, () => void>();
export function deformable(mesh: Mesh, bind: () => (a: number, b: number, c: number) => void) {
  let fn = bind(),
    x = 0,
    y = 0,
    z = 0;
  deformers.set(mesh, () => {
    fn = bind();
    fn(x, y, z);
  });
  return (a = 0, b = 0, c = 0) => {
    x = a;
    y = b;
    z = c;
    fn(x, y, z);
  };
}
export function deformSurface(mesh: Mesh, source: BufferGeometry) {
  const geometry = new BufferGeometry();
  geometry.setIndex(source.index!.clone());
  for (const key of ["position", "normal", "color"]) {
    const a = source.getAttribute(key);
    const attr = new Float32BufferAttribute(new Float32Array(a.count * 3), 3);
    for (let i = 0; i < a.count; i++) attr.setXYZ(i, a.getX(i), a.getY(i), a.getZ(i));
    geometry.setAttribute(key, attr);
  }
  mesh.geometry.dispose();
  mesh.geometry = geometry;
  mesh.layers.enable(0);
  mesh.receiveShadow = true;
  deformers.get(mesh)!();
}
