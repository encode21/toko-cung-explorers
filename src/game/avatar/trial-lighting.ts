import {
  MeshBasicMaterial,
  MeshLambertMaterial,
  SkinnedMesh,
  Vector3,
  type Object3D,
  type Scene,
} from "three";

// One live uniform per canvas. A wardrobe or arena rendered alongside the
// outdoor world keeps its own light, even when both use the same GLB.
const nights = new WeakMap<Scene, { value: number }>();
export function characterNight(scene: Scene) {
  let night = nights.get(scene);
  if (!night) {
    night = { value: 0 };
    nights.set(scene, night);
  }
  return night;
}

// A broad key from above the camera's left shoulder and a grazing light
// behind the opposite shoulder. Work in linear colour, before fog and tone
// mapping. The built-in skinned normals follow poses, including bent wrists.
export function lightCharacterMaterial(
  material: MeshBasicMaterial | MeshLambertMaterial,
  night: { value: number },
  faceCenter?: Vector3,
) {
  const outfit = material instanceof MeshLambertMaterial;
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => (faceCenter ? "face-light:" : "character-light:") + key;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms["characterNight"] = night;

    // The anime faces split vertices at the lips and nose. Round the light
    // across the centre of the face in bind space, before bone transforms.
    // Keep the original normals around the jaw and ears and all geometry intact.
    if (faceCenter) {
      shader.uniforms["faceCenter"] = { value: faceCenter };
      shader.vertexShader =
        "uniform vec3 faceCenter;\n" +
        shader.vertexShader.replace(
          "#include <morphnormal_vertex>",
          `#include <morphnormal_vertex>
          vec3 cheek = normalize((position - faceCenter) * vec3(1.0, 0.55, 1.0));
          objectNormal = mix(objectNormal, cheek, 0.93 * smoothstep(0.12, 0.78, cheek.z));`,
        );
    }

    // Lambert already provides the view vector and two-sided normals. Its
    // skin mask separates exposed arms and neck from fabric in the same draw.
    const varyings = outfit
      ? "varying float vOutfitSkin;\n"
      : "varying vec3 vCharacterNormal, vCharacterEye;\n";
    shader.vertexShader =
      varyings +
      (outfit ? "attribute float outfitSkin;\n" : "") +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        ${
          outfit
            ? "vOutfitSkin = outfitSkin;"
            : `vCharacterNormal = normalize(transformedNormal);
        vCharacterEye = -mvPosition.xyz;`
        }`,
      );
    // At the nose, some triangles face inward. The rounded facial normals
    // already point outwards on both sides of those triangles.
    const normal = outfit
      ? "normal"
      : faceCenter
        ? "normalize(vCharacterNormal)"
        : "normalize(vCharacterNormal) * (gl_FrontFacing ? 1.0 : -1.0)";
    shader.fragmentShader =
      "uniform float characterNight;\n" +
      varyings +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `{
          vec3 n = ${normal};
          vec3 eye = normalize(${outfit ? "vViewPosition" : "vCharacterEye"});
          float key = smoothstep(-0.48, 1.0, dot(n, vec3(-0.56, 0.52, 0.64)));
          ${faceCenter ? "key = mix(key, 0.85, 0.12 + 0.14 * characterNight);" : ""}
          float edge = 1.0 - min(1.0, abs(dot(n, eye)));
          float rim = edge * edge * smoothstep(-0.16, 0.68, dot(n, vec3(0.81, 0.49, -0.32)));

          vec3 base = diffuseColor.rgb;
          vec3 fill = mix(vec3(0.58, 0.58, 0.63), vec3(0.14, 0.18, 0.29), characterNight);
          vec3 warm = mix(vec3(0.62, 0.54, 0.46), vec3(0.39, 0.33, 0.30), characterNight);
          vec3 lit = base * (fill + key * warm);
          ${outfit ? "lit = mix(outgoingLight, lit, mix(0.48, 0.93, vOutfitSkin));" : ""}
          vec3 cool = vec3(0.55, 0.74, 1.0) * (0.105 + 0.24 * base);
          outgoingLight = lit + rim * cool + key * key * vec3(0.009, 0.008, 0.008);
        }
        #include <opaque_fragment>`,
      );
  };
}

/** Call after the instance's skin and hair dyes, before first render. Only
 * clone GLB materials still shared with the loader. Never touch held props. */
export function lightCharacter(scene: Object3D, bindScene: Object3D, night: { value: number }) {
  const restore: (() => void)[] = [];
  scene.traverse((mesh) => {
    if (!(mesh instanceof SkinnedMesh) || !(mesh.material instanceof MeshBasicMaterial)) return;
    const source = bindScene.getObjectByName(mesh.name);
    if (!(source instanceof SkinnedMesh)) return;
    const original = mesh.material;
    if (original === source.material) {
      const material = original.clone();
      mesh.material = material;
      restore.push(() => {
        mesh.material = original;
        material.dispose();
      });
    }
    const face = mesh.name === "Object_9" || mesh.name === "Object_713";
    const center = face ? source.geometry.boundingBox?.getCenter(new Vector3()) : undefined;
    lightCharacterMaterial(mesh.material, night, center);
  });
  return () => restore.forEach((reset) => reset());
}
