import { Group, Matrix4, Mesh, MeshStandardMaterial, Vector4 } from "three";
import type { VehicleDefinition } from "./definitions";
import type { Dent } from "./collision";

/** Deform in chassis space so the body, trim, lights and plates fold together, even
 * when a batch contains many differently scaled instances. Keep shared assets pristine. */
export function crumple(shell: Group, definition: VehicleDefinition, dent: Dent) {
  const {
    collision: { half },
    wheels,
    wheelRadius,
  } = definition;
  const arches = new Vector4(
    Math.abs(wheels[0]![0]),
    wheelRadius,
    wheels[0]![2],
    wheels[wheels.length - 1]![2],
  );
  const inverse = new Matrix4();
  const contact = new Vector4(dent.x * half[0]!, dent.z * half[2]!, dent.power, half[1]!);
  const restore: (() => void)[] = [];
  const copies = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  shell.traverse((mesh) => {
    if (!(mesh instanceof Mesh) || Array.isArray(mesh.material) || mesh.material.isShaderMaterial)
      return;
    const source = mesh.material as MeshStandardMaterial;
    let copy = copies.get(source);
    if (!copy) {
      copy = source.clone();
      copies.set(source, copy);
      copy.onBeforeRender = function (...args) {
        inverse.copy(shell.matrixWorld).invert();
        if (!source.isMeshStandardMaterial) return;
        // StyledBatch attaches reflections on first draw, which can happen
        // after a damaged preview has already cloned the paint.
        source.onBeforeRender(...args);
        this.emissiveIntensity = source.emissiveIntensity;
        if (this.envMap !== source.envMap) {
          this.envMap = source.envMap;
          this.needsUpdate = true;
        }
      };
      copy.onBeforeCompile = (shader) => {
        shader.uniforms["carFromWorld"] = { value: inverse };
        shader.uniforms["arches"] = { value: arches };
        shader.uniforms["impact"] = { value: contact };
        shader.vertexShader =
          `uniform mat4 carFromWorld;
uniform vec4 impact, arches;
varying float crease;
` +
          shader.vertexShader.replace(
            "#include <project_vertex>",
            `
          mat4 carFromPart = carFromWorld * modelMatrix;
          #ifdef USE_INSTANCING
            carFromPart *= instanceMatrix;
          #endif
          vec3 body = (carFromPart * vec4(transformed, 1.0)).xyz;
          vec2 offset = body.xz - impact.xy;
          vec2 inward = -normalize(impact.xy + vec2(0.0001));
          float depth = dot(inward, offset);
          float side = dot(vec2(inward.y, -inward.x), offset);
          float falloff = 1.0 - smoothstep(0.06, 1.0, length(vec2(depth / 1.23, side / 1.64)));
          float crush = impact.z * falloff * smoothstep(0.08, 0.38, body.y)
            * (1.0 - smoothstep(1.55, 2.45, body.y / impact.w));
          float axle = min(abs(body.z - arches.z), abs(body.z - arches.w));
          float wheel = length(vec3(abs(body.x) - arches.x, body.y - arches.y, axle));
          crush *= smoothstep(arches.y + 0.04, arches.y + 0.24, wheel);
          float fold = sin(15.0 * depth + 4.0 * side + 6.0 * body.y) + 0.5 * sin(23.0 * side - 8.0 * depth);
          vec2 push = inward * crush * (0.54 + 0.075 * fold);
          vec3 buckle = vec3(push.x, crush * (0.14 * fold + 0.12 * smoothstep(0.45, 0.9, body.y)), push.y);
          transformed += inverse(mat3(carFromPart)) * buckle;
          crease = crush * (0.55 - 0.31 * fold);
          #include <project_vertex>`,
          );
        shader.fragmentShader =
          "varying float crease;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            "outgoingLight *= 1.0 - clamp(crease, 0.0, 0.85);\n#include <opaque_fragment>",
          );
      };
    }
    mesh.material = copy;
    restore.push(() => {
      if (mesh.material === copy) mesh.material = source;
    });
  });
  return () => {
    for (const reset of restore) reset();
    for (const copy of copies.values()) copy.dispose();
  };
}
