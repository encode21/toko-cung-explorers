import { Color, Mesh, MeshBasicMaterial, type Object3D } from "three";

// Each GLB packs its skin and clothes in one atlas. Limit the tint to the
// skin islands in the original UV space, including mirrored/repeated islands.
const skinRegions = {
  aether: {
    // Arms, neck and ears, then the narrow strip of exposed waist.
    Object_7: `(uv.y < 0.184 && uv.x < 0.353)
      || (uv.x > 0.516 && uv.x < 0.636 && uv.y < 0.182)
      || (uv.x >= 0.636 && uv.x < 0.696 && uv.y < 0.086)`,
    Object_9: "uv.y > 0.16",
  },
  oguri: {
    Object_710: "uv.x > 0.74 && uv.y > 0.818",
    Object_711: "uv.x > 0.74 && uv.y > 0.818",
    Object_713: "uv.y < 0.87 || (uv.x > 0.45 && uv.x < 0.79)",
  },
};

export function applyTrialSkin(scene: Object3D, model: keyof typeof skinRegions, skin: string) {
  if (!/^#[0-9a-f]{6}$/i.test(skin)) return;
  const base = new Color(model === "aether" ? "#fde9d1" : "#ffebd9");
  const tone = new Color(skin);
  const tint = new Color(tone.r / base.r, tone.g / base.g, tone.b / base.b);
  const restore: (() => void)[] = [];
  for (const [name, region] of Object.entries(skinRegions[model])) {
    const mesh = scene.getObjectByName(name);
    if (
      !(mesh instanceof Mesh) ||
      !(mesh.material instanceof MeshBasicMaterial) ||
      !mesh.material.map
    )
      continue;
    // Skeleton clones share their original GLTF materials with all players.
    const original = mesh.material;
    const material = original.clone();
    const hands = model === "aether" && name === "Object_7";
    material.customProgramCacheKey = () =>
      hands ? "player-skin-bare-hands" : "player-skin-" + region;
    material.onBeforeCompile = (shader) => {
      shader.uniforms["skinTint"] = { value: tint };
      if (hands) {
        // Aether's gloves are painted onto the rigged hands. Bind-pose X
        // isolates both wrists and U excludes the sleeves. This also covers
        // the separate wrist patch after trimming the suit for a shop set.
        shader.uniforms["handSkin"] = { value: tone };
        shader.vertexShader =
          "varying float vBareHand;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
            vBareHand = 0.0;
            if (abs(position.x) > 5.0 && uv.x > 0.2) {
              // Subtle finger contours and cuff shadow on the unlit atlas.
              vBareHand = 0.68 + dot(normal.yz, vec2(0.19, 0.18))
                        + 0.07 * smoothstep(5.55, 6.15, abs(position.x));
            }`,
          );
        shader.fragmentShader =
          "uniform vec3 handSkin; varying float vBareHand;\n" + shader.fragmentShader;
      }
      shader.fragmentShader =
        "uniform vec3 skinTint;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
        {
          vec2 uv = fract(vMapUv);
          ${hands ? "if (vBareHand > 0.0) diffuseColor.rgb = handSkin * vBareHand; else" : ""}
          if (${region}) {
            vec3 texel = diffuseColor.rgb;
            // Preserve eye whites, brows, seams and other ink on the face.
            float weight = smoothstep(0.54, 0.80, texel.r)
                         * smoothstep(0.26, 0.52, texel.g)
                         * smoothstep(0.015, 0.12, texel.r - texel.b);
            diffuseColor.rgb = mix(texel, texel * skinTint, weight);
          }
        }`,
        );
    };
    mesh.material = material;
    restore.push(() => {
      mesh.material = original;
      material.dispose();
    });
  }
  return () => restore.forEach((reset) => reset());
}
