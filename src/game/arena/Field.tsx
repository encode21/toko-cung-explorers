/** @jsxImportSource @/game/jsx */
import { useLayoutEffect } from "react";
import { useTexture } from "@react-three/drei";
import { Mesh, MeshStandardMaterial, RepeatWrapping } from "three";
import { useSceneryModel } from "../engine/model-memory";

/** The Blender model of a map fought on foot, see art/arena/fields.py. Only the chosen one loads. */
export function Field({ id, visible = true }: { id: string; visible?: boolean }) {
  const { scene } = useSceneryModel("/assets/arena/field-" + id + ".glb");
  const stone = useTexture("/assets/mountain/rock-face.webp");
  useLayoutEffect(() => {
    const grain = stone.clone();
    grain.wrapS = grain.wrapT = RepeatWrapping;
    grain.needsUpdate = true;
    const material = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      flatShading: true,
    });
    // The model has no texture coordinates, so the grain is laid on from the nearest axis.
    material.onBeforeCompile = (shader) => {
      shader.uniforms["grain"] = { value: grain };
      shader.vertexShader =
        "varying vec3 spot;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nspot = (modelMatrix * vec4(position, 1.)).xyz;",
        );
      shader.fragmentShader =
        "uniform sampler2D grain;\nvarying vec3 spot;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
      vec3 side = abs(cross(dFdx(spot), dFdy(spot)));
      vec2 at = side.y > max(side.x, side.z) ? spot.xz : side.x > side.z ? spot.zy : spot.xy;
      float grit = texture2D(grain, at * .29).g * 1.3 + texture2D(grain, at * 1.2).g * .6;
      diffuseColor.rgb *= clamp(.62 + grit, .72, 1.3);`,
        );
    };
    const meshes: [Mesh, Mesh["material"]][] = [];
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      meshes.push([o, o.material]);
      o.material = material;
      o.castShadow = o.receiveShadow = true;
    });
    return () => {
      for (const [mesh, original] of meshes) mesh.material = original;
      material.dispose();
      grain.dispose();
    };
  }, [scene, stone]);
  return <primitive object={scene} visible={visible} dispose={null} />;
}
