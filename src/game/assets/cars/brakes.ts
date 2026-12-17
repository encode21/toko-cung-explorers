import type { VehicleKind } from "../../vehicles/definitions";
import {
  type BufferGeometry,
  Group,
  type Object3D,
  type Mesh,
  type MeshStandardMaterial,
  type Texture,
  Vector3,
} from "three";

// These three GLBs bake the rotor into the stock rim. Their full and
// lightweight meshes have the same clearance behind the spokes, measured
// from the rim center as a fraction of its width.
const backingDepth: Partial<Record<VehicleKind, number>> = {
  sedan: 0.263,
  "city-car": 0.115,
  sport: 0.045,
};
const shells = new WeakMap<BufferGeometry, BufferGeometry>();
export function removeStockRotor(
  stock: Mesh,
  model: VehicleKind,
  side: number,
  center: Vector3,
  diameter: number,
  width: number,
) {
  const depth = backingDepth[model];
  const { geometry } = stock;
  if (!depth || !geometry.index) return;
  let shell = shells.get(geometry);
  if (!shell) {
    // Only remove complete triangles inside the disc envelope. Keep the
    // barrel, front face and center hardware, and leave the source untouched.
    const position = geometry.getAttribute("position");
    const keep = new Uint8Array(position.count);
    const v = new Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(stock.matrix).sub(center);
      const radial = Math.hypot(v.y, v.z) / diameter;
      if (radial > 0.366 || side * v.x > depth * width || radial < 0.12) keep[i] = 1;
    }
    const { array } = geometry.index;
    const indices: number[] = [];
    for (let i = 0; i < array.length; i += 3) {
      const a = array[i]!,
        b = array[i + 1]!,
        c = array[i + 2]!;
      if (keep[a] || keep[b] || keep[c]) indices.push(a, b, c);
    }
    shell = geometry.clone().setIndex(indices);
    shells.set(geometry, shell);
  }
  stock.geometry = shell;
}

// The Sport housing and its lettering share a gold base-color map. Keep
// luminance detail and dark lettering while replacing only the gold paint.
function paintHousing(material: MeshStandardMaterial, color: string) {
  material.color.set(color);
  if (!material.map) return;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      "diffuseColor.rgb *= clamp(texture2D(map, vMapUv).r * 2.84, 0.0, 1.25);",
    );
  };
}

// Both kit GLBs are normalized to a unit rim, with the face pointing +X.
// The cached source owns its textures and geometry. Reuse the finishes on
// this vehicle's four wheels, but never share painted materials across cars.
export function makeBrakeKit(source: Group, color: string | undefined, envMap: Texture) {
  const template = source.clone(true);
  const finishes: MeshStandardMaterial[] = [];
  template.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const material = mesh.material.clone() as MeshStandardMaterial;
    if (color && material.userData["workshopPaint"]) paintHousing(material, color);
    material.envMap = envMap;
    mesh.material = material;
    mesh.castShadow = mesh.receiveShadow = true;
    finishes.push(material);
  });
  const rotor = template.getObjectByName("rotor")!;
  const caliper = template.getObjectByName("caliper")!;

  function mount(
    wheel: Object3D,
    brake: Object3D,
    diameter: number,
    width: number,
    center = new Vector3(),
  ) {
    const side = Math.sign(wheel.position.x);
    const depth = width / 0.34;
    // Allow room behind recessed spokes and inside the narrowest barrel.
    const scale = diameter * 0.965;
    const disc = rotor.clone(true);
    const housing = caliper.clone(true);
    for (const part of [disc, housing]) {
      part.scale.set(depth * 0.86, scale, scale);
      part.position.copy(center);
      part.position.x -= side * depth * 0.031;
      if (side < 0) part.rotation.y = Math.PI;
    }
    // Mount toward the middle of the car. Only the disc spins. Keep the
    // housing on the steering joint so it follows steering and suspension.
    if (wheel.position.z * side > 0) housing.rotateX(Math.PI);
    housing.rotateX((Math.sign(wheel.position.z) * side * Math.PI) / 8);
    wheel.add(disc);
    brake.clear().add(housing);
  }
  return { mount, dispose: () => finishes.forEach((material) => material.dispose()) };
}
