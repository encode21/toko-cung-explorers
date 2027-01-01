/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, ShaderMaterial } from "three";
import { LOW_QUALITY } from "../engine/quality";
import { useGameSettings } from "@/state/game-settings";
import { windRush } from "./bike-feel";
import { ownVehicle, renderedVehicleMotion, renderedVehicles, useVehicleInput } from "./runtime";
import { petFlight } from "../pets/ride";
import { reducedMotion } from "./visual";

// A single draw of tapered streaks on the outer edges of the view. No capture
// of the scene, postprocessing buffer or camera movement, even in the cabin.
function streaks() {
  const vertices: number[] = [];
  for (let i = 0; i < 60; i++) {
    // xy = distance along the streak and cross section, z = stable seed.
    vertices.push(0, 0, i, 1, -1, i, 1, 1, i);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
  return geometry;
}

const vertexShader = `
  uniform float time, speed;
  varying float opacity, across;
  void main() {
    float id = position.z;
    float seed = fract(id * 0.618034);
    float t = fract(time * (1.45 + seed * 1.4) + id * 0.327);
    float side = mod(id, 2.0) * 2.0 - 1.0;
    vec2 edge = vec2(side, fract(id * 0.7265 + 0.18) * 2.0 - 1.0);
    if (id >= 44.0) edge = edge.yx;
    vec2 origin = vec2(0.0, 0.1);
    float reach = mix(0.04, 0.36, seed) * (0.55 + speed);
    float dist = 0.52 + 0.62 * t * t + reach * position.x;
    vec2 p = mix(origin, edge, dist);
    vec2 normal = normalize(vec2(-edge.y, edge.x));
    p += normal * (0.0018 + 0.005 * seed) * position.y;
    gl_Position = vec4(p, 0.0, 1.0);
    across = position.y;
    opacity = smoothstep(0.0, 0.32, t) * (1.0 - smoothstep(0.7, 1.0, t))
      * speed * (0.32 + 0.5 * seed) * position.x;
  }`;
const fragmentShader = `
  varying float opacity, across;
  void main() {
    gl_FragColor = vec4(0.54, 0.90, 1.0, opacity * (1.0 - abs(across)));
  }`;

export function NitroTrails() {
  const ref = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const geometry = useMemo(streaks, []);
  const uniforms = useMemo(() => ({ time: { value: 0 }, speed: { value: 0 } }), []);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const id = useVehicleInput.getState().boostVehicleId;
    const boost = id ? renderedVehicleMotion.get(id)?.nitro : 0;
    const velocity = id && boost ? (renderedVehicles.get(id)?.speed ?? 0) : 0;
    const ride = LOW_QUALITY && !id && useGameSettings.getState().motionBlur && ownVehicle();
    const rush = ride ? windRush(renderedVehicles.get(ride.id)?.speed ?? 0) * 0.5 : 0;
    const wind = id ? 0 : Math.max(petFlight.wind, rush);
    mesh.visible = ((!!boost && velocity > 1) || wind > 0.04) && !reducedMotion();
    if (!mesh.visible) return;
    const intensity = wind || Math.min(1, (velocity - 1) / 30) ** 0.5;
    mesh.material.uniforms["time"]!.value += Math.min(dt, 0.05) * (0.65 + intensity);
    mesh.material.uniforms["speed"]!.value = wind || intensity * (boost ?? 0);
  });
  return (
    <mesh
      name="NitroTrails"
      ref={ref}
      geometry={geometry}
      visible={false}
      frustumCulled={false}
      renderOrder={1000}
      userData={{ ignoreCameraCollision: true }}
    >
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        blending={AdditiveBlending}
        toneMapped={false}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}
