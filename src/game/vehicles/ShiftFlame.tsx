/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Points, ShaderMaterial } from "three";
import type { ExhaustTip } from "./exhaust-tips";
import { renderedVehicleMotion } from "./runtime";
import { reducedMotion } from "./visual";

const FLAME_SECONDS = 0.19;

// A short line of overlapping, tapered particles along each pipe. One draw per
// shifting car. Looking straight into the tailpipe still shows the hot core.
function flameGeometry(tips: readonly ExhaustTip[]) {
  const positions: number[] = [];
  const plumes: number[] = [];
  tips.forEach(({ x, y, z, up = 0, yaw = 0, radius }) => {
    for (let j = 0; j < 32; j++) {
      positions.push(x, y, z);
      plumes.push(radius, up, j / 31, yaw);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("plume", new BufferAttribute(new Float32Array(plumes), 4));
  return geometry;
}

const vertexShader = `
  attribute vec4 plume;
  uniform float age, pixels, strength, parked, boost;
  varying float along, heat;
  void main() {
    along = plume.z;
    float phase = position.x * 21.0 + age * 18.0;
    float pulse = strength * (0.3 + 0.7 * smoothstep(0.0, 0.16, age)) * (1.0 - smoothstep(0.3, 1.0, age));
    if (boost > 0.0) pulse = boost * (1.0 + 0.1 * sin(phase * 1.7));
    float flicker = sin(phase - along * 8.0);
    float radius = plume.x;
    float reach = max(0.4, radius * 10.5) * (1.0 + 0.14 * sin(phase)) * (0.2 + 0.8 * pulse);
    // The lower Skyline pipes have less space below the bumper in chase view.
    reach *= 1.0 + parked * mix(0.7, 1.15, smoothstep(0.0, 0.4, plume.y));
    // NOS sustains a longer, turbulent plume. Keep a bright base even at low speed.
    reach += boost * (0.56 + radius * 3.2 + 0.1 * sin(phase * 1.23));
    // The plume leaves the tip along its axis, then bends into the wake.
    // This keeps upward outlets readable from the chase camera.
    float up = plume.y * (1.0 - 0.88 * smoothstep(0.0, 0.78, along));
    float yaw = plume.w;
    vec3 jet = vec3(sin(yaw) * cos(up), sin(up), -cos(yaw) * cos(up));
    vec3 p = position + jet * (0.01 + reach * along);
    p.xy += radius * along * along * vec2(flicker * 0.32, 0.45 + 0.4 * cos(phase + along * 3.0));
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    float width = (1.0 - 0.86 * along) * (1.0 + 0.1 * flicker);
    width *= 1.0 + parked * 0.36 + boost * 0.64;
    gl_PointSize = max(1.0, max(radius, 0.038) * width * (1.05 + 0.78 * pulse) * pixels * projectionMatrix[1][1] / -view.z);
    gl_Position = projectionMatrix * view;
    heat = pulse * (1.0 - smoothstep(0.58, 1.0, along));
  }`;

const fragmentShader = `
  varying float along, heat;
  uniform float boost;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float glow = (1.0 - smoothstep(0.03, 1.0, r)) * heat;
    vec3 edge = mix(vec3(0.12, 0.27, 1.0), vec3(1.0, 0.08, 0.004), smoothstep(0.04, 0.33, along));
    vec3 core = mix(vec3(1.0, 0.89, 0.49), vec3(1.0, 0.21, 0.008), along);
    float jet = boost * (1.0 - smoothstep(0.14, 0.68, along));
    edge = mix(edge, vec3(0.01, 0.38, 1.0), jet);
    core = mix(core, vec3(0.85, 1.0, 1.0), jet);
    gl_FragColor = vec4(mix(edge, core, glow * 0.95), glow * (0.51 + 0.14 * boost));
    #include <colorspace_fragment>
  }`;

export function ShiftFlame({ id, tips }: { id: string; tips: readonly ExhaustTip[] }) {
  const points = useRef<Points<BufferGeometry, ShaderMaterial>>(null);
  const geometry = useMemo(() => flameGeometry(tips), [tips]);
  const uniforms = useMemo(
    () => ({
      age: { value: 0 },
      pixels: { value: 0 },
      strength: { value: 1 },
      parked: { value: 0 },
      boost: { value: 0 },
    }),
    [],
  );
  useFrame(({ size, gl, clock }) => {
    const fx = points.current;
    if (!fx) return;
    const motion = renderedVehicleMotion.get(id);
    const box = motion?.gearbox;
    const boost = motion?.nitro ?? 0;
    let phase = (box?.upshiftAge ?? Infinity) / FLAME_SECONDS;
    let strength = 1;
    const fire = box?.afterfire;
    const valve = box?.blowOff;
    let parked = false;
    if (boost > 0) {
      phase = 0;
    } else if (valve && valve.limiterPhase < 1) {
      // Skyline: the two-step cuts while both pedals are still down.
      phase = valve.limiterPhase;
      parked = true;
    } else if (valve && fire && valve.age < 0.16) {
      // Spider, Supra and RX-7: show the initial vent on every stationary blip, including
      // lifts below the RPM threshold for the later exhaust cracks.
      phase = valve.age / 0.16;
      strength = 0.72 + 0.32 * valve.peak;
      parked = true;
    } else if (valve && !fire && valve.peak > 0.4 && valve.age < 0.13) {
      phase = valve.age / 0.13;
      strength = 0.78;
      parked = true;
    } else if (phase >= 1 && fire && fire.age < 0.5 + fire.delay) {
      parked = fire.stationary;
      const age = fire.age - fire.delay;
      const high = fire.rpm >= 0.72;
      const second = high ? 0.26 : 0.18;
      if (high && age >= 0.4) {
        phase = (age - 0.4) / 0.09;
        strength = 0.5;
      } else if (age >= second) {
        phase = (age - second) / 0.1;
        strength = 0.68;
      } else {
        phase = (age - 0.03) / 0.11;
        strength = 0.9;
      }
    }
    fx.visible =
      phase >= 0 &&
      phase < 1 &&
      box?.kind !== "electric" &&
      (!motion?.braking || parked) &&
      !reducedMotion();
    if (!fx.visible) return;
    fx.material.uniforms["boost"]!.value = boost;
    fx.material.uniforms["age"]!.value = boost > 0 ? clock.elapsedTime % 100 : phase;
    fx.material.uniforms["strength"]!.value = strength;
    fx.material.uniforms["parked"]!.value = Number(parked);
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
