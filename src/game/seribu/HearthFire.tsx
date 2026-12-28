/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CylinderGeometry, ShaderMaterial, SpriteMaterial } from "three";
import { puff } from "../bromo/puff";
import { useOwnedInstancedMesh } from "../engine/use-owned-instanced-mesh";
import { reducedMotion } from "../vehicles/visual";
import { SUITE_POOL } from "./model";
import { HEARTH_Z } from "./seats";

const time = { value: 0 };
const tongues = 8;
const sparks = 9;
const column = new CylinderGeometry(1, 1, 1, 8, 10, true);
// Sparks extend above the source geometry. Keep frustum culling valid at the camera edge.
column.computeBoundingSphere();
column.boundingSphere!.center.y = 0.81;
column.boundingSphere!.radius = 1;
const glow = new SpriteMaterial({
  map: puff,
  color: "#ff8524",
  blending: AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
});
const fire = new ShaderMaterial({
  uniforms: { seconds: time },
  toneMapped: false,
  vertexShader: `
    uniform float seconds;
    varying float heat;
    void main() {
      float id = float(gl_InstanceID);
      float h = uv.y;
      float a = id * 6.2831853 / 7. + .43;
      vec2 radial = vec2(cos(a), sin(a));
      vec3 p;
      if (gl_InstanceID < ${tongues}) {
        // The roots stay in the gaps between the seven logs. A travelling bend
        // runs up the taller lobes and carries the tips towards the centre.
        float core = 1. - step(.5, id);
        float seed = id * 2.4;
        float pulse = sin(seconds * 5. + seed) + .45 * sin(seconds * 9.1 - seed);
        float flow = h * 7. - seconds * 5.7 + seed;
        float height = .52 + core * .39 + .12 * pulse + .085 * sin(seed);
        float width = (.127 + .105 * core) * (1. + .14 * sin(flow));
        float radius = width * pow(max(0., 1. - h), .79) * smoothstep(0., .23, h);
        vec2 root = radial * (1. - core) * (.20 + .055 * sin(h * 4.8));
        vec2 sway = vec2(sin(flow), cos(flow * .82)) * h * .063
                  + vec2(sin(5. * h - seconds * 3.2), .26) * h * h * .094;
        p = vec3(0., h * height + .06 * core, 0.);
        p.xz = root + sway + position.xz * radius;
        float facing = max(0., (normalMatrix * normal).z);
        heat = 1.03 - h + .15 * core + .25 * (facing - .58) + .042 * sin(flow);
      } else {
        float seed = fract(id * .618);
        float life = fract(seconds * (.73 + .29 * seed) + id * .37);
        float size = (.01 + .009 * seed) * sin(life * 3.14159);
        p = vec3(position.x * size, (h - .5) * size * 3., position.z * size);
        p.xz *= 1. - abs(2. * h - 1.);
        p.xz += radial * (.12 + .21 * life) + .066 * sin(life * 8. + id);
        p.y += .29 + life * (.69 + .66 * seed);
        heat = .91 - life * .66;
      }
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    }
  `,
  fragmentShader: `
    varying float heat;
    void main() {
      vec3 color = mix(vec3(1.,.065,.006), vec3(1.,.38,.012), smoothstep(.12,.40,heat));
      color = mix(color, vec3(1.,.81,.07), smoothstep(.46,.58,heat));
      color = mix(color, vec3(1.,.985,.65), smoothstep(.73,.83,heat));
      gl_FragColor = vec4(color,1.);
      #include <colorspace_fragment>
    }
  `,
});

export function HearthFire({ fireStrength }: { fireStrength: { value: number } }) {
  const [flames, attach] = useOwnedInstancedMesh();
  useFrame(({ clock }) => {
    const mesh = flames.current;
    if (!mesh?.parent?.visible) return;
    const still = reducedMotion();
    mesh.count = still ? tongues : tongues + sparks;
    const t = still ? 0 : clock.elapsedTime;
    time.value = t;
    fireStrength.value = 1 + 0.085 * Math.sin(t * 5) + 0.04 * Math.sin(t * 9.1);
    glow.opacity = 0.46 * fireStrength.value;
  });
  return (
    <>
      <instancedMesh
        name="Api kolam vila"
        ref={attach}
        args={[column, fire, tongues + sparks]}
        position={[SUITE_POOL.x, 0.69, HEARTH_Z]}
        dispose={null}
        raycast={() => {}}
      />
      <sprite
        position={[SUITE_POOL.x, 1.06, HEARTH_Z]}
        scale={[1.84, 1.74, 1]}
        material={glow}
        raycast={() => {}}
      />
    </>
  );
}
