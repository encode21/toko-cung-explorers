import type { Material, Matrix4, MeshStandardMaterial } from "three";

/**
 * Lamps of a roofed LRT interior without real lights: surfaces inside the shell keep part of their
 * own colour in shade and at night. `node` maps quantized vertices to metres; `shell` limits the
 * glow to the station's vault and concourse so its outside still follows the sun.
 */
export function interiorGlow(source: Material, node: Matrix4, strength: number, shell: boolean) {
  const material = source.clone() as MeshStandardMaterial;
  material.onBeforeCompile = (shader) => {
    shader.uniforms["glowNode"] = { value: node };
    shader.uniforms["glow"] = { value: strength };
    shader.vertexShader =
      "uniform mat4 glowNode;\nvarying vec3 vGlow;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGlow = (glowNode * vec4(position, 1.0)).xyz;",
      );
    shader.fragmentShader =
      "uniform float glow;\nvarying vec3 vGlow;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        ${
          shell
            ? `float roof = length(vec2(vGlow.x / 7.9, max(0.0, vGlow.y - 14.5) / 5.3));
        float lit = step(roof, 1.0) * step(8.15, vGlow.y) * step(abs(vGlow.z), 32.5);
        lit *= vGlow.y < 11.4 ? step(abs(vGlow.x), 6.42) : step(abs(vGlow.x), 7.7);`
            : "float lit = 1.0;"
        }
        totalEmissiveRadiance += diffuseColor.rgb * glow * lit;`,
      );
  };
  material.customProgramCacheKey = () => "lrt-glow-" + shell;
  return material;
}
