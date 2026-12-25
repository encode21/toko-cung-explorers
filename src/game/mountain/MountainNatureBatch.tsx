/** @jsxImportSource @/game/jsx */
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { OutdoorPart } from "@/game/world/OutdoorBatch";
import { useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { sceneLighting } from "../time/lighting";
import { reducedMotion } from "@/game/vehicles/visual";
import { snowTop } from "../world/snow";
import { mountainSurfaceMaterial } from "./MountainMaterials";

export function MountainNatureBatch({
  items,
  geometry,
  wind = false,
  name,
  shadows = false,
  surface,
  distance = 0,
  minimumDistance = 0,
  leafMap,
  snow = false,
}: {
  items: OutdoorPart[];
  geometry: THREE.BufferGeometry;
  wind?: boolean;
  name: string;
  shadows?: boolean;
  surface?: "rock" | "bark";
  distance?: number;
  minimumDistance?: number;
  leafMap?: THREE.Texture;
  /** City winter: white on top of the foliage. */
  snow?: boolean;
}) {
  const [mesh, attachMesh] = useOwnedInstancedMesh();
  const nextCull = useRef(0);
  const localCamera = useMemo(() => new THREE.Vector3(), []);
  const source = useMemo(() => {
    const object = new THREE.Object3D(),
      color = new THREE.Color();
    const matrices = new Float32Array(items.length * 16),
      colors = new Float32Array(items.length * 3);
    items.forEach((item, i) => {
      object.position.set(...item.p);
      object.scale.set(...item.s);
      object.rotation.set(item.rx ?? 0, item.ry ?? 0, item.rz ?? 0);
      object.updateMatrix();
      object.matrix.toArray(matrices, i * 16);
      color.set(item.color).toArray(colors, i * 3);
    });
    const [x, , z] = items[0]?.p ?? [0, 0, 0];
    return {
      matrices,
      colors,
      /** Item drawn in each instance slot. */
      shown: new Int32Array(items.length).fill(-1),
      // Batches of the same items must switch together; other batches take another frame.
      phase: 0.75 * (Math.abs(x * 0.37 + z * 0.11) % 1),
    };
  }, [items]);
  const uniforms = useMemo(
    () => ({ time: { value: 0 }, strength: { value: 0 }, sky: { value: 1 } }),
    [],
  );
  const material = useMemo(() => {
    if (surface) return mountainSurfaceMaterial(surface, !!geometry.getAttribute("color"));
    const m = new THREE.MeshStandardMaterial({
      roughness: 1,
      side: THREE.DoubleSide,
      vertexColors: !!geometry.getAttribute("color"),
      ...(leafMap ? { map: leafMap, alphaTest: 0.34 } : {}),
    });
    if (wind || leafMap) {
      m.onBeforeCompile = (shader) => {
        if (leafMap) {
          // Two-sided leaves transmit skylight even inside the shaded crown.
          shader.uniforms["leafSky"] = uniforms.sky;
          shader.fragmentShader = "uniform float leafSky;\n" + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `outgoingLight = max(outgoingLight, leafSky * (diffuseColor.rgb * .38 + vec3(.018,.052,.009)));
             #include <opaque_fragment>`,
          );
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <normal_fragment_begin>",
            "#include <normal_fragment_begin>\nnormal *= faceDirection;",
          );
          // Smaller mips average the gaps away and thin the crown. Restore the coverage.
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <alphatest_fragment>",
            `vec2 leafTexel = vMapUv * vec2(textureSize(map, 0));
             float leafMip = .5 * log2(max(dot(dFdx(leafTexel), dFdx(leafTexel)), dot(dFdy(leafTexel), dFdy(leafTexel))));
             diffuseColor.a *= 1. + .14 * max(0., leafMip);
             #include <alphatest_fragment>`,
          );
        }
        if (!wind) return;
        shader.uniforms["natureTime"] = uniforms.time;
        shader.uniforms["natureStrength"] = uniforms.strength;
        shader.vertexShader =
          "uniform float natureTime; uniform float natureStrength;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nfloat phase=instanceMatrix[3].x*.71+instanceMatrix[3].z*.33;transformed.x+=sin(natureTime*1.8+phase)*natureStrength*min(position.y*position.y,2.0);",
        );
      };
      m.customProgramCacheKey = () => `nature-foliage-${!!leafMap}-${wind}`;
    }
    return snow ? snowTop(m, 0, leafMap ? 0.5 : 0.8) : m;
  }, [surface, geometry, wind, uniforms, leafMap, snow]);
  useEffect(() => () => material.dispose(), [material]);
  useLayoutEffect(() => {
    const m = mesh.current!;
    m.instanceMatrix.array.set(source.matrices);
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor = new THREE.InstancedBufferAttribute(source.colors.slice(), 3);
    m.computeBoundingSphere();
    source.shown.fill(-1);
    nextCull.current = 0;
  }, [source, mesh, geometry, material]);
  useFrame(({ clock, camera }) => {
    if (distance && mesh.current && clock.elapsedTime >= nextCull.current) {
      const { matrices, colors, shown, phase } = source;
      nextCull.current = (Math.floor((clock.elapsedTime - phase) / 0.75) + 1) * 0.75 + phase;
      const scale = useRenderBudget.getState().tier === "LOW" ? 0.65 : 1;
      const m = mesh.current;
      m.worldToLocal(localCamera.copy(camera.position));
      let visible = 0,
        changed = false;
      items.forEach((item, index) => {
        const separation = Math.hypot(item.p[0] - localCamera.x, item.p[2] - localCamera.z);
        if (separation > distance * scale || separation < minimumDistance * scale) return;
        if (shown[visible] !== index) {
          changed = true;
          shown[visible] = index;
          m.instanceMatrix.array.set(matrices.subarray(index * 16, index * 16 + 16), visible * 16);
          m.instanceColor!.array.set(colors.subarray(index * 3, index * 3 + 3), visible * 3);
        }
        visible++;
      });
      // Sending every instance again on each pass caused a regular hitch on tablets.
      if (changed || m.count !== visible) {
        m.count = visible;
        if (visible) m.computeBoundingSphere();
        for (const buffer of [m.instanceMatrix, m.instanceColor!]) {
          buffer.clearUpdateRanges();
          buffer.addUpdateRange(0, visible * buffer.itemSize);
          buffer.needsUpdate = true;
        }
      }
    }
    uniforms.sky.value = 1 - 0.77 * sceneLighting.street;
    uniforms.time.value = clock.elapsedTime;
    uniforms.strength.value = wind && !reducedMotion() ? 0.055 : 0;
  });
  return (
    <instancedMesh
      ref={attachMesh}
      name={name}
      args={[geometry, material, items.length]}
      castShadow={shadows}
      receiveShadow
      dispose={null}
    />
  );
}
