/** @jsxImportSource @/game/jsx */
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import { WaterMaterial } from "../swimming/WaterMaterial";
import { SUITE_BASIN } from "./model";

const { vertices, indices, minX, maxX, minZ, maxZ, surface, bottom } = SUITE_BASIN;
const length = maxX - minX,
  width = maxZ - minZ;
const water = {
  kind: "pond" as const,
  x: (minX + maxX) / 2,
  z: (minZ + maxZ) / 2,
  rx: length,
  rz: width,
  bounds: { minX, maxX, minZ, maxZ },
  surface,
  depth: surface - bottom,
};
const colors: [string, string] = ["#67ede6", "#099fca"];

// The same sloping faces support the player and carry the small ceramic tiles.
function makeBasin() {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(vertices, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  const uvs = new Float32Array((vertices.length / 3) * 2);
  for (let i = 0; i < vertices.length / 3; i++) {
    uvs[2 * i] = (vertices[i * 3]! - minX) / 0.34;
    uvs[2 * i + 1] = (vertices[i * 3 + 2]! - minZ) / 0.34;
  }
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}
function makeTile() {
  const pixels = new Uint8Array(16 * 16 * 4);
  for (let i = 0; i < 256; i++) {
    pixels.set(i % 16 === 0 || i < 16 ? [205, 243, 238, 255] : [46, 156, 176, 255], 4 * i);
  }
  const map = new DataTexture(pixels, 16, 16);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = map.minFilter = LinearFilter;
  map.colorSpace = SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}
const basin = makeBasin(),
  tiles = makeTile();
export function SuitePool() {
  return (
    <>
      <mesh geometry={basin} receiveShadow>
        <meshStandardMaterial map={tiles} roughness={0.43} />
      </mesh>
      <mesh position={[water.x, surface, water.z]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[length, width]} />
        <WaterMaterial body={water} colors={colors} />
      </mesh>
      <RigidBody type="fixed" colliders={false} userData={{ seribuStairs: true }}>
        <TrimeshCollider args={[vertices, indices]} friction={0.15} />
      </RigidBody>
    </>
  );
}
