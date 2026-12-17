/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Points, ShaderMaterial } from "three";
import type { ExhaustTip } from "./exhaust-tips";
import { renderedVehicleMotion } from "./runtime";
import { reducedMotion } from "./visual";

// A short line of overlapping, tapered particles along each pipe. One draw per
// shifting car. Looking straight into the tailpipe still shows the hot core.
function flameGeometry(tips: readonly ExhaustTip[]) {
  const positions: number[] = [];
  const plumes: number[] = [];
  tips.forEach(({ x, y, z, up = 0, radius }, i) => {
    for (let j = 0; j < 16; j++) {
      positions.push(x, y, z);
      plumes.push(radius, up, j / 15, i * 2.4);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("plume", new BufferAttribute(new Float32Array(plumes), 4));
  return geometry;
}

const vertexShader = `
  attribute vec4 plume;
  uniform float age, pixels;
  varying float along, heat;
  void main() {
    along = plume.z;
    float phase = plume.w + age * 18.0;
    float pulse = (0.3 + 0.7 * smoothstep(0.0, 0.16, age)) * (1.0 - smoothstep(0.3, 1.0, age));
    float flicker = sin(phase - along * 8.0);
    float radius = plume.x;
    float reach = radius * (8.0 + 1.25 * sin(phase)) * (0.2 + 0.8 * pulse);
    vec3 p = position + vec3(0.0, sin(plume.y), -cos(plume.y)) * (0.01 + reach * along);
    p.xy += radius * along * along * vec2(flicker * 0.32, 0.45 + 0.4 * cos(phase + along * 3.0));
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    float width = (1.0 - 0.86 * along) * (1.0 + 0.1 * flicker);
    gl_PointSize = max(1.0, radius * width * (0.86 + 0.56 * pulse) * pixels * projectionMatrix[1][1] / -view.z);
    gl_Position = projectionMatrix * view;
    heat = pulse * (1.0 - smoothstep(0.58, 1.0, along));
  }`;

const fragmentShader = `
  varying float along, heat;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float glow = (1.0 - smoothstep(0.03, 1.0, r)) * heat;
    vec3 edge = mix(vec3(0.12, 0.27, 1.0), vec3(1.0, 0.08, 0.004), smoothstep(0.04, 0.33, along));
    vec3 core = mix(vec3(1.0, 0.89, 0.49), vec3(1.0, 0.21, 0.008), along);
    gl_FragColor = vec4(mix(edge, core, glow * 0.95), glow * 0.59);
    #include <colorspace_fragment>
  }`;

export function ShiftFlame({ id, tips }: { id: string; tips: readonly ExhaustTip[] }) {
  const points = useRef<Points<BufferGeometry, ShaderMaterial>>(null);
  const geometry = useMemo(() => flameGeometry(tips), [tips]);
  const uniforms = useMemo(() => ({ age: { value: 0 }, pixels: { value: 0 } }), []);
  useFrame(({ size, gl }) => {
    const fx = points.current;
    if (!fx) return;
    const motion = renderedVehicleMotion.get(id);
    const box = motion?.gearbox;
    const age = box?.upshiftAge ?? Infinity;
    fx.visible = age < 0.17 && box?.kind === "sport-car" && !motion?.braking && !reducedMotion();
    if (!fx.visible) return;
    fx.material.uniforms["age"]!.value = age / 0.17;
    fx.material.uniforms["pixels"]!.value = size.height * gl.getPixelRatio();
  });
  return (
    <points
      ref={points}
      name="ShiftFlame"
      visible={false}
      geometry={geometry}
      frustumCulled={false}
      userData={{ ignoreCameraCollision: true }}
    >
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
}
