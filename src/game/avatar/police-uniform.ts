import * as T from "three";

const VEST = "#b9e034";
const SILVER = "#eef1f3";
const NAVY = "#18233f";
const GOLD = "#e2b23c";
const cache = new Map<string, T.BufferGeometry>();
const cached = (key: string, make: () => T.BufferGeometry) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key)!;
};

/** The shirt's torso, pushed out a little so the sleeves and collar stay visible around it. */
function shell(torso: T.Mesh) {
  const from = torso.geometry.getAttribute("position");
  const g = new T.BufferGeometry();
  const p = new Float32Array(from.count * 3);
  const v = new T.Vector3();
  for (let i = 0; i < from.count; i++) {
    v.fromBufferAttribute(from, i).applyMatrix4(torso.matrix);
    v.set(v.x * 1.05, v.y, v.z * 1.09).toArray(p, i * 3);
  }
  g.setAttribute("position", new T.BufferAttribute(p, 3));
  g.setIndex(torso.geometry.index);
  g.computeVertexNormals();
  return g;
}
/** A strip that follows the vest between two heights and two angles (0 is the chest). */
function band(vest: T.BufferGeometry, y0: number, y1: number, from: number, to: number) {
  // Each ray is horizontal. Skip faces outside the strip before casting 100 rays
  // when the first officer comes into view on the road.
  const position = vest.getAttribute("position");
  const faces = vest.getIndex();
  const strip: number[] = [];
  for (let i = 0; i < (faces?.count ?? position.count); i += 3) {
    const a = faces ? faces.getX(i) : i;
    const b = faces ? faces.getX(i + 1) : i + 1;
    const c = faces ? faces.getX(i + 2) : i + 2;
    const ay = position.getY(a),
      by = position.getY(b),
      cy = position.getY(c);
    if (Math.max(ay, by, cy) >= y0 && Math.min(ay, by, cy) <= y1) strip.push(a, b, c);
  }
  const surface = new T.BufferGeometry().setAttribute("position", position).setIndex(strip);
  const target = new T.Mesh(surface, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const ray = new T.Raycaster();
  const steps = Math.ceil(Math.abs(to - from) / 0.13);
  const p: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    const out = new T.Vector3(Math.sin(a), 0, Math.cos(a));
    for (const [y, v] of [
      [y0, 0],
      [y1, 1],
    ] as const) {
      ray.set(new T.Vector3(out.x, y, out.z), out.clone().negate());
      const r = 1 - (ray.intersectObject(target)[0]?.distance ?? 0.75) + 0.008;
      p.push(out.x * r, y, out.z * r);
      uv.push(i / steps, v);
    }
    if (i < steps) index.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  }
  surface.dispose();
  target.material.dispose();
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
let label: T.CanvasTexture | undefined;
function lettering() {
  if (label) return label;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.fillStyle = NAVY;
  c.fillRect(0, 0, 512, 128);
  c.fillStyle = "#ffffff";
  c.font = "900 104px Arial, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("POLISI", 256, 69, 470);
  label = new T.CanvasTexture(canvas);
  label.colorSpace = T.SRGBColorSpace;
  label.anisotropy = 4;
  return label;
}

/** Hi-vis vest and white service cap over the officer's brown shirt. */
export function createPoliceUniform(scene: T.Object3D) {
  const torso = scene.getObjectByName("Wardrobe_top_overshirt_Body_TailoredTorso") as
    T.Mesh | undefined;
  const socket = scene.getObjectByName("Socket_headwear");
  if (!torso || !socket) return null;
  torso.updateMatrix();
  const materials: T.Material[] = [];
  const paint = (color: string, map?: T.Texture) => {
    const m = new T.MeshStandardMaterial({
      color,
      roughness: 0.8,
      side: T.DoubleSide,
      ...(map && { map }),
    });
    // The same soft fill the rest of the avatar has in the shadow of buildings.
    if (!map) m.emissive.set(color).multiplyScalar(0.12);
    materials.push(m);
    return m;
  };
  const vest = new T.Group();
  const cap = new T.Group();
  vest.name = "PoliceVest";
  cap.name = "PoliceCap";
  const add = (to: T.Group, g: T.BufferGeometry, m: T.Material) => {
    const mesh = new T.Mesh(g, m);
    mesh.castShadow = true;
    to.add(mesh);
    return mesh;
  };
  const silver = paint(SILVER),
    navy = paint(NAVY),
    white = paint("#f7f7f2"),
    gold = paint(GOLD);
  const body = cached("vest", () => shell(torso));
  add(vest, body, paint(VEST));
  for (const y of [1.09, 1.21])
    add(
      vest,
      cached("band" + y, () => band(body, y, y + 0.045, 0, Math.PI * 2)),
      silver,
    );
  add(
    vest,
    cached("zip", () => band(body, 1.0, 1.44, -0.035, 0.035)),
    navy,
  );
  // Letters are drawn only in the browser; the distant crowd model is baked without them.
  const text = typeof document === "undefined" ? navy : paint("#ffffff", lettering());
  add(
    vest,
    cached("chest", () => band(body, 1.32, 1.4, 0.16, 0.95)),
    text,
  );
  add(
    vest,
    cached("back", () => band(body, 1.31, 1.45, Math.PI - 0.85, Math.PI + 0.85)),
    text,
  );
  torso.parent!.add(vest);

  const cylinder = (key: string, ...a: ConstructorParameters<typeof T.CylinderGeometry>) =>
    cached(key, () => new T.CylinderGeometry(...a));
  const rim = add(cap, cylinder("rim", 0.405, 0.4, 0.1, 28), navy);
  rim.position.y = 0.25;
  add(cap, cylinder("flare", 0.5, 0.405, 0.12, 28), white).position.y = 0.36;
  const crown = add(
    cap,
    cached("crown", () => new T.SphereGeometry(0.5, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
    white,
  );
  crown.position.y = 0.42;
  crown.scale.y = 0.2;
  const brim = add(cap, cylinder("brim", 0.42, 0.46, 0.025, 20, 1, false, -1.05, 2.1), navy);
  brim.position.set(0, 0.2, 0.1);
  brim.rotation.x = 0.2;
  const badge = add(
    cap,
    cached("badge", () => new T.SphereGeometry(0.06, 12, 8)),
    gold,
  );
  badge.position.set(0, 0.35, 0.44);
  badge.scale.set(0.9, 1.15, 0.35);
  cap.scale.z = 0.95;
  socket.add(cap);
  return {
    /** After the wardrobe has chosen its own hat. */
    show(on: boolean) {
      vest.visible = cap.visible = on;
      if (on) socket.children.forEach((o) => (o.visible = o === cap));
    },
    dispose: () => materials.forEach((m) => m.dispose()),
  };
}
