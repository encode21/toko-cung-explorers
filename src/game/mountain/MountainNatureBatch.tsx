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
  const instances = useMemo(() => {
    const object = new THREE.Object3D();
    return items.map((item) => {
      object.position.set(...item.p);
      object.scale.set(...item.s);
      object.rotation.set(item.rx ?? 0, item.ry ?? 0, item.rz ?? 0);
      object.updateMatrix();
      return { matrix: object.matrix.clone(), color: new THREE.Color(item.color) };
    });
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
    const object = new THREE.Object3D(),
      color = new THREE.Color();
    items.forEach((p, i) => {
      object.position.set(...p.p);
      object.scale.set(...p.s);
      object.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
      object.updateMatrix();
      mesh.current!.setMatrixAt(i, object.matrix);
      mesh.current!.setColorAt(i, color.set(p.color));
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
    if (mesh.current!.instanceColor) mesh.current!.instanceColor.needsUpdate = true;
    mesh.current!.computeBoundingSphere();
  }, [items, mesh]);
  useFrame(({ clock, camera }) => {
    if (distance && mesh.current && clock.elapsedTime >= nextCull.current) {
      nextCull.current = clock.elapsedTime + 0.75;
      const range = distance * (useRenderBudget.getState().tier === "LOW" ? 0.65 : 1);
      mesh.current.worldToLocal(localCamera.copy(camera.position));
      let visible = 0;
      items.forEach((item, index) => {
        const separation = Math.hypot(item.p[0] - localCamera.x, item.p[2] - localCamera.z);
        if (
          separation > range ||
          separation < minimumDistance * (useRenderBudget.getState().tier === "LOW" ? 0.65 : 1)
        )
          return;
        mesh.current!.setMatrixAt(visible, instances[index]!.matrix);
        mesh.current!.setColorAt(visible, instances[index]!.color);
        visible++;
      });
      mesh.current.count = visible;
      mesh.current.instanceMatrix.needsUpdate = true;
      if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
      mesh.current.computeBoundingSphere();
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
