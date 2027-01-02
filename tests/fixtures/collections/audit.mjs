// Development-only projections. No fit-to-bounds step, even for a different outfit.
import * as T from "three";
import { applyPrints } from "@/game/avatar/collection-mesh";

export function auditViews(scene, avatar, renderer, ctx, fabrics, detail) {
  const { width, height } = renderer.domElement;
  function project(col, row, yaw = 0, pitch = 0, y = 0.92, half = 1.045, x = 0) {
    const r = (half * width) / height;
    const camera = new T.OrthographicCamera(-r, r, half, -half, 0.01, 30);
    const target = new T.Vector3(x, y, 0);
    camera.position.setFromSphericalCoords(8, Math.PI / 2 - pitch, yaw).add(target);
    if (pitch === Math.PI / 2) camera.up.set(0, 0, -1);
    camera.lookAt(target);
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, col * width, row * height);
  }
  if (!detail) {
    project(0, 0);
    project(1, 0, Math.PI);
    return;
  }
  ctx.canvas.width = width * 4;
  ctx.canvas.height = height * 3;
  ctx.fillStyle = "#e1eaf1";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  project(0, 0, 0);
  project(1, 0, Math.PI / 2);
  project(2, 0, Math.PI / 4);
  project(3, 0, 0, Math.PI / 2);
  const front = (col, row) => project(col, row, 0, 0, 1.365, 0.43, 0.238);
  front(0, 1);
  const garment = avatar.getObjectByName("SharedOutfit");
  const original = garment.material;
  const plain = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  if (garment.geometry.attributes.fabricUV) applyPrints(plain, fabrics);
  const flat = new T.MeshBasicMaterial({ color: 0x25344f, side: T.DoubleSide });
  const matte = new T.MeshStandardMaterial({
    color: 0xadbdca,
    side: T.DoubleSide,
    roughness: 0.75,
  });
  const wire = new T.MeshBasicMaterial({
    wireframe: true,
    color: 0x163451,
    side: T.DoubleSide,
  });
  // The starter costume has separate materials on the original GLB.
  const unlit = [];
  avatar.traverseVisible((m) => {
    if (!m.isMesh || m === garment || Array.isArray(m.material)) return;
    unlit.push([m, m.material]);
    m.material = new T.MeshBasicMaterial({
      map: m.material.map || null,
      color: m.material.color,
      side: m.material.side,
    });
  });
  garment.material = plain;
  front(1, 1);
  for (const [m, saved] of unlit) {
    m.material.dispose();
    m.material = saved;
  }
  garment.material = original;
  scene.overrideMaterial = flat;
  front(2, 1);
  scene.overrideMaterial = wire;
  front(3, 1);
  scene.overrideMaterial = matte;
  const key = scene.children.find((m) => m.isDirectionalLight),
    pos = key.position.clone();
  for (const sign of [-1, 1]) {
    key.position.set(sign * 5, 2, 1);
    front(sign < 0 ? 0 : 1, 2);
  }
  key.position.copy(pos);
  project(2, 2, 0.67, 0.36, 1.36, 0.43, 0.2);
  project(3, 2, Math.PI, 0, 1.365, 0.43, 0.238);
  scene.overrideMaterial = null;
  for (const m of [plain, flat, matte, wire]) m.dispose();
}
