import {
  Matrix4,
  Vector3,
  Vector4,
  Group,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import type { VehicleDefinition } from "./definitions";
import { CRUSH_POWER, damageStage, type Dent } from "./collision.ts";

// A scuff removes paint only. Moderate dents push the panel in by a few
// centimetres before the stronger folding used for high-energy impacts.
export function panelCompression(power: number) {
  const stage = damageStage(power);
  if (stage === "lecet") return 0;
  if (stage === "penyok") return 0.037 + (power - 0.2) * 0.4;
  return 0.32 + (power - CRUSH_POWER) * 2;
}

// Workshop rims may use the same "paint" material name as the body. Exclude
// the whole assembly, including spinning parts, stationary brakes and upgrades.
function onWheel(node: Object3D, shell: Group) {
  for (let part: Object3D | null = node; part && part !== shell; part = part.parent) {
    if (
      /^(?:gt-wheel-|gt-caliper-|rim-pivot-|workshop-rim$|FrontWheel$|RearWheel$)/.test(part.name)
    )
      return true;
  }
  return false;
}

// The CPU chooses a mark on the fender when the impact is centered on a tire.
// The shader clips its ends to the opening, even on large procedural panels.
function scuffHeight({ wheels, collision }: VehicleDefinition, contact: Vector4) {
  let height = collision.half[1] * 0.96;
  for (const [x, radius, z] of wheels) {
    if (Math.abs(contact.x - x) > 0.35) continue;
    const rise = (radius + 0.1) ** 2 - (contact.y - z) ** 2;
    if (rise > 0) height = Math.max(height, radius + Math.sqrt(rise));
  }
  return height;
}

// Tire openings stay fixed to the body, independently of wheel travel and
// suspension changes. Front and rear axles can have different tracks and radii.
const wheelArches = `
uniform vec3 rearWheel, frontWheel;
float archClearance(vec3 p) {
  vec3 axle = p.z > 0.0 ? frontWheel : rearWheel;
  float lateral = max(0.0, abs(abs(p.x) - abs(axle.x)) - 0.20);
  return length(vec3(lateral, p.yz - axle.yz)) - axle.y;
}
`;

/** Deform in chassis space so the body, trim, lights and plates fold together, even
 * when a batch contains many differently scaled instances. Keep shared assets pristine.
 * `compile` builds the damaged shaders in the background; the dent shows once they are ready. */
export function crumple(
  shell: Group,
  definition: VehicleDefinition,
  dent: Dent,
  compile?: (panels: Group) => Promise<unknown>,
) {
  const {
    collision: { half },
    wheels,
  } = definition;
  const rearWheel = new Vector3(...wheels[0]!);
  const frontWheel = new Vector3(...wheels[wheels.length - 1]!);
  const inverse = new Matrix4();
  const contact = new Vector4(dent.x * half[0]!, dent.z * half[2]!, dent.power, half[1]!);
  const height = scuffHeight(definition, contact);
  const compression = panelCompression(dent.power);
  const damaged: { mesh: Mesh; source: MeshStandardMaterial; copy: MeshStandardMaterial }[] = [];
  const copies = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  shell.traverse((node) => {
    const mesh = node as Mesh;
    if (
      !mesh.isMesh ||
      Array.isArray(mesh.material) ||
      "isShaderMaterial" in mesh.material ||
      onWheel(mesh, shell)
    )
      return;
    const source = mesh.material as MeshStandardMaterial;
    const painted =
      source.name === "paint" || source.name === "autoPaint" || source.name === "livery";
    if (!painted && !compression) return;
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
        this.envMapIntensity = source.envMapIntensity;
        if (this.envMap !== source.envMap) {
          this.envMap = source.envMap;
          this.needsUpdate = true;
        }
      };
      // Three.js does not clone the paint's shader customization.
      copy.customProgramCacheKey = () => "crumple:" + source.customProgramCacheKey();
      copy.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile(shader, renderer);
        shader.uniforms["carFromWorld"] = { value: inverse };
        shader.uniforms["rearWheel"] = { value: rearWheel };
        shader.uniforms["frontWheel"] = { value: frontWheel };
        shader.uniforms["impact"] = { value: contact };
        shader.uniforms["scuffHeight"] = { value: painted ? height : 0 };
        shader.uniforms["compression"] = { value: compression };
        shader.vertexShader =
          `uniform mat4 carFromWorld;
${wheelArches}
uniform vec4 impact;
uniform float compression;
varying vec3 panel;
varying vec2 panelXZ;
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
          panel = vec3(side, body.y, depth);
          panelXZ = body.xz;
          float crush = compression * falloff * falloff * smoothstep(0.08, 0.38, body.y)
            * (1.0 - smoothstep(1.55, 2.45, body.y / impact.w));
          crush *= smoothstep(0.04, 0.24, archClearance(body));
          float fold = sin(15.0 * depth + 4.0 * side + 6.0 * body.y) + 0.5 * sin(23.0 * side - 8.0 * depth);
          vec2 push = inward * crush * (0.54 + 0.075 * fold);
          vec3 buckle = vec3(push.x, crush * (0.10 * fold + 0.12 * smoothstep(0.45, 0.9, body.y)), push.y);
          transformed += inverse(mat3(carFromPart)) * buckle;
          crease = crush * (0.55 - 0.31 * fold);
          #include <project_vertex>`,
          );
        shader.fragmentShader =
          `varying float crease;
          varying vec3 panel;
          varying vec2 panelXZ;
          ${wheelArches}
          uniform vec4 impact;
          uniform float scuffHeight;
          ` +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
            outgoingLight *= 1.0 - clamp(crease, 0.0, 0.85);
            // Body-space scratches meet across seams and stay put as the car moves.
            if (scuffHeight > 0.0) {
              float u = panel.x;
              float v = panel.y - scuffHeight - u * 0.095;
              float span = 0.36 + 0.28 * impact.z;
              float mask = 1.0 - smoothstep(0.38, 0.88, abs(panel.z));
              float gap = archClearance(vec3(panelXZ.x, panel.y, panelXZ.y));
              mask *= smoothstep(0.02, 0.055, gap);
              float grit = sin(71.0 * u + 312.0 * v) * sin(159.0 * u - 97.0 * v);
              float scar = v + 0.005 * sin(24.0 * u) + 0.003 * grit;
              float cut = min(
                abs(scar) + 0.036 * pow(abs(u) / span, 3.0),
                min(abs(scar + 0.057 - u * 0.052) + 0.06 * pow(abs(u + 0.09) / span, 3.0),
                    abs(scar - 0.041 + u * 0.023) + 0.1 * pow(abs(u - 0.12) / span, 3.0))
              );
              float aa = clamp(fwidth(v), 0.002, 0.014);
              float width = mix(0.003, 0.008, smoothstep(0.0, 0.45, impact.z));
              float scratch = mask * (1.0 - smoothstep(width, 2.0 * width + aa, cut));
              float chip = 1.0 - smoothstep(0.0, 0.01 + aa, cut + 0.004 * grit);
              outgoingLight = mix(outgoingLight, mix(vec3(0.028), vec3(0.54, 0.57, 0.59), chip), scratch * 0.85);
            }
            #include <opaque_fragment>`,
          );
      };
    }
    damaged.push({ mesh, source, copy });
  });
  const show = () => {
    for (const { mesh, source, copy } of damaged)
      if (mesh.material === source) mesh.material = copy;
  };
  const reset = () => {
    for (const { mesh, source, copy } of damaged)
      if (mesh.material === copy) mesh.material = source;
  };
  let repaired = false;
  let ready: Promise<unknown> | undefined;
  if (compile) {
    // A passing NPC can leave the render range while Three is still polling its
    // programs. Only submit the private materials whose lifetime we control.
    const panels = new Group();
    for (const { mesh, copy } of damaged) panels.add(new Mesh(mesh.geometry, copy));
    ready = compile(panels);
    void ready.then(() => {
      if (!repaired) show();
    });
  } else show();
  return () => {
    repaired = true;
    reset();
    // three.js still polls these programs until the background compile ends.
    const dispose = () => {
      for (const copy of copies.values()) copy.dispose();
    };
    if (ready) void ready.then(dispose);
    else dispose();
  };
}
