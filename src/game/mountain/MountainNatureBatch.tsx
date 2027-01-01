/** @jsxImportSource @/game/jsx */
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { OutdoorPart } from "@/game/world/OutdoorBatch";
import { cellView, gridCells } from "@/game/world/batch-culler";
import { useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { ridgeFog } from "../time/atmosphere";
import { sceneLighting } from "../time/lighting";
import { growFoliage } from "../world/foliage-contact";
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
  skyExposure = 1,
  snow = false,
  rustle = false,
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
  /** Less skylight reaches plants under a closed canopy. */
  skyExposure?: number;
  /** City winter: white on top of the foliage. */
  snow?: boolean;
  /** Plants at walking height that brush against the player. */
  rustle?: boolean;
}) {
  const [mesh, attachMesh] = useOwnedInstancedMesh();
  const nextCull = useRef(0);
  const view = useRef<ReturnType<typeof cellView>>(null);
  const localCamera = useMemo(() => new THREE.Vector3(), []);
  const scale = useRef(1);
  const source = useMemo(() => {
    const object = new THREE.Object3D(),
      color = new THREE.Color();
    // Neighbours share a cell, so a cell outside the view can be skipped as one run.
    const cells = gridCells(items, 32);
    const sorted = cells.flat();
    const matrices = new Float32Array(items.length * 16),
      colors = new Float32Array(items.length * 3);
    sorted.forEach((item, i) => {
      object.position.set(...item.p);
      object.scale.set(...item.s);
      object.rotation.set(item.rx ?? 0, item.ry ?? 0, item.rz ?? 0);
      object.updateMatrix();
      object.matrix.toArray(matrices, i * 16);
      color.set(item.color).toArray(colors, i * 3);
    });
    const [x, , z] = items[0]?.p ?? [0, 0, 0];
    return {
      cells,
      sorted,
      matrices,
      colors,
      /** Item drawn in each instance slot. */
      shown: new Int32Array(items.length).fill(-1),
      // Batches of the same items must switch together; other batches take another frame.
      phase: 0.75 * (Math.abs(x * 0.37 + z * 0.11) % 1),
    };
  }, [items]);
  useEffect(() => {
    if (!rustle) return;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    return growFoliage(source.cells, geometry.boundingBox!.max.x * 0.8);
  }, [rustle, geometry, source]);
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
        ridgeFog(shader);
        if (leafMap) {
          // Two-sided leaves transmit skylight even inside the shaded crown.
          shader.uniforms["leafSky"] = uniforms.sky;
          shader.uniforms["leafSun"] = { value: sceneLighting.direction };
          shader.fragmentShader =
            "uniform float leafSky; uniform vec3 leafSun;\n" + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `outgoingLight = max(outgoingLight, leafSky * (diffuseColor.rgb * .38 + vec3(.018,.052,.009)));
             // Transmitted light on the upper sprays. Limit the grazing
             // specular of a reversed, double-sided leaf to its own pigment.
             if(morning>.0){
               float back=pow(max(0.,dot(-normalize(vViewPosition)*mat3(viewMatrix),leafSun)),2.);
               float edge=smoothstep(.22,.94,vMapUv.y);
               float sunlit=smoothstep(.02,.27,diffuseColor.g);
               vec3 pigment=diffuseColor.rgb*vec3(1.28,.95,.82);
               vec3 green=min(outgoingLight,pigment*1.3+vec3(.04,.033,.016));
               green+=sunlit*(.17+.83*back)*(.12+.88*edge)*vec3(.153,.125,.032);
               outgoingLight=mix(outgoingLight,green,morning);
             }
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
    view.current = null;
    nextCull.current = 0;
  }, [source, mesh, geometry, material]);
  useFrame(({ clock, camera, gl }) => {
    const m = distance ? mesh.current : null;
    const due = clock.elapsedTime >= nextCull.current;
    const { matrices, colors, shown, phase, cells, sorted } = source;
    // Near and far batches must agree on the distance, so turning reuses the last timed position.
    if (m && due) {
      nextCull.current = (Math.floor((clock.elapsedTime - phase) / 0.75) + 1) * 0.75 + phase;
      scale.current = useRenderBudget.getState().tier === "LOW" ? 0.65 : 1;
      m.worldToLocal(localCamera.copy(camera.position));
      view.current ??= cellView(m, cells, m.matrixWorld);
    }
    const turned = !!m && !!view.current?.update(camera, gl.shadowMap.enabled);
    if (m && view.current && (due || turned)) {
      let visible = 0,
        changed = false;
      for (const run of view.current.runs) {
        if (!run.drawn) continue;
        for (let index = run.first; index < run.first + run.count; index++) {
          const [x, , z] = sorted[index]!.p;
          const separation = Math.hypot(x - localCamera.x, z - localCamera.z);
          if (separation > distance * scale.current || separation < minimumDistance * scale.current)
            continue;
          if (shown[visible] !== index) {
            changed = true;
            shown[visible] = index;
            m.instanceMatrix.array.set(
              matrices.subarray(index * 16, index * 16 + 16),
              visible * 16,
            );
            m.instanceColor!.array.set(colors.subarray(index * 3, index * 3 + 3), visible * 3);
          }
          visible++;
        }
      }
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
    uniforms.sky.value = skyExposure * (1 - 0.77 * sceneLighting.street);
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
