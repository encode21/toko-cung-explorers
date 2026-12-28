/** @jsxImportSource @/game/jsx */
import { useMemo, useEffect } from "react";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { Ocean } from "../swimming/Ocean";
import { Reefs } from "./Reefs";
import { beachWash } from "../swimming/shoreline";
import { WATER_BODIES } from "../swimming/model";
import { WaterMaterial } from "../swimming/WaterMaterial";
import { LOW_QUALITY } from "../engine/quality";
import { POOL_Y, SERIBU_SEA, seribuFloorY, shoreDistance, SX } from "./model";
import { trees } from "./foliage";
import { drawShore } from "./plan";

const reach = 160;
const pools = [
  [-29, 22, 21, 13],
  [24, -22, 10, 16],
].map(([x, z, rx, rz]) => ({
  kind: "pond" as const,
  x: SX + x!,
  z: z!,
  rx: rx!,
  rz: rz!,
  depth: 1.65,
  surface: POOL_Y,
  bounds: { minX: SX + x! - rx!, maxX: SX + x! + rx!, minZ: z! - rz!, maxZ: z! + rz! },
}));
const poolColors: [string, string] = ["#86f4e8", "#38d8e1"];
const shore: [number, number, number, number] = [SX - reach, SX + reach, -reach, reach];

function ground() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#66b4b2";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / (2 * reach), canvas.height / (2 * reach));
  ctx.translate(reach, reach);
  drawShore(ctx);
  // Baked contact shadows keep vegetation grounded even with mobile shadows disabled.
  for (const [x, z] of trees) {
    const shadow = ctx.createRadialGradient(x, z, 0, x, z, 2.35);
    shadow.addColorStop(0, "rgba(57,35,5,.42)");
    shadow.addColorStop(1, "rgba(57,35,5,0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(x - 2.35, z - 2.35, 4.7, 4.7);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = beachWash(
    new T.MeshStandardMaterial({ map: texture, roughness: 0.9, vertexColors: true }),
    SERIBU_SEA,
  );
  const segments = LOW_QUALITY ? 192 : 256;
  const mesh = new T.PlaneGeometry(2 * reach, 2 * reach, segments, segments).rotateX(-Math.PI / 2);
  const pos = mesh.getAttribute("position");
  const tint = new Float32Array(pos.count * 3);
  // R stores signed shore distance like the Mandalika ocean, G measures reef depth.
  const pixels = new Uint8Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + SX,
      z = pos.getZ(i);
    const d = shoreDistance(x, z);
    pos.setY(i, seribuFloorY(x, z));
    pixels[i * 2] = T.MathUtils.clamp(Math.round(64 + 2 * d), 0, 255);
    pixels[i * 2 + 1] = T.MathUtils.clamp(Math.round(d * 4.5), 0, 255);
    const mottling =
      0.96 +
      0.042 * Math.sin(3 * x + z) * Math.cos(z * 5 - x) +
      0.034 * Math.cos(0.45 * x + z * 0.62);
    tint.fill(mottling, i * 3, i * 3 + 3);
  }
  mesh.setAttribute("color", new T.BufferAttribute(tint, 3));
  mesh.computeVertexNormals();
  const depthMap = new T.DataTexture(pixels, segments + 1, segments + 1, T.RGFormat);
  depthMap.magFilter = depthMap.minFilter = T.LinearFilter;
  depthMap.needsUpdate = true;
  return {
    mesh,
    texture,
    material,
    depthMap,
    vertices: pos.array as Float32Array,
    indices: Uint32Array.from(mesh.index!.array),
  };
}

export function IslandGround() {
  const bed = useMemo(ground, []);
  useEffect(
    () => () => {
      bed.texture.dispose();
      bed.material.dispose();
      bed.depthMap.dispose();
      bed.mesh.dispose();
    },
    [bed],
  );
  return (
    <>
      <Reefs />
      <Ocean
        name="Laut Jawa"
        position={[SX, SERIBU_SEA, 0]}
        body={WATER_BODIES[0]!}
        shore={shore}
        depthMap={bed.depthMap}
        lagoon
      />
      {pools.map((pool) => (
        <mesh key={pool.x} position={[pool.x, pool.surface, pool.z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[pool.rx * 2, pool.rz * 2]} />
          <WaterMaterial body={pool} colors={poolColors} />
        </mesh>
      ))}
      <group position={[SX, 0, 0]}>
        <mesh geometry={bed.mesh} material={bed.material} receiveShadow />
        <RigidBody type="fixed" colliders={false}>
          <TrimeshCollider args={[bed.vertices, bed.indices]} friction={0.5} />
          {[-153, 153].map((edge) => (
            <group key={edge}>
              <CuboidCollider position={[edge, 4, 0]} args={[0.5, 11, 154]} />
              <CuboidCollider position={[0, 4, edge]} args={[154, 11, 0.5]} />
            </group>
          ))}
        </RigidBody>
      </group>
    </>
  );
}
