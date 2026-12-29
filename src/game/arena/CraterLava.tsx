/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { AdditiveBlending, ShaderMaterial, type ShaderMaterialParameters } from "three";
import { useFrame } from "@react-three/fiber";
import { trailX, type ArenaMap } from "../../../relay/arena-world.mjs";
import { CONSTRAINED } from "../engine/quality";
import { lavaTime, noise } from "./dungeon-shaders";

// The lake and all the falls share a draw. Vertical faces use metres along the cliff and height.
const vertex = /* glsl */ `
uniform float time;
varying float swell;
varying vec3 world;
varying vec2 flow;
varying float fall;
void main() {
  world = position;
  // Only the lake heaves. The falls and the tile on the bridge keep their edges.
  swell = position.y < -3.5 && normal.y > .5
    ? sin(position.x*.23+time*.7)*sin(position.z*.19-time*.52) + .5*sin((position.x+position.z)*.41-time*.9)
    : 0.;
  world.y += swell*.24;
  fall = 1. - abs(normal.y);
  flow = mix(position.xz, vec2(dot(position.xz, normal.zx * vec2(1.,-1.)),position.y), fall);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.);
}`;

const fragment =
  noise +
  /* glsl */ `
uniform float time;
varying float swell;
varying vec3 world;
varying vec2 flow;
varying float fall;
void main() {
  vec2 p = mix(flow*.54, flow*vec2(2.,.26), fall);
  float t = time * .24;
  p.y += mix(t, time*1.6, fall);
  p += .85*vec2(noise(p*.8-t),noise(p*.7+t));
  float heat = .55*noise(p) + .29*noise(p*2.14-t) + .16*noise(p*5.25+t);
  float crack = abs(heat-.51);
  float core = 1.-smoothstep(.01,.085,crack);
  float crust = smoothstep(.09,.235,crack)*(1.-fall);
  vec3 magma = mix(vec3(.55,.016,.002),vec3(1.,.20,.008),1.-smoothstep(.02,.18,crack));
  magma += vec3(.50,.53,.115)*core;
  magma = mix(magma, vec3(.067,.012,.019), crust);
  // Crests split open and glow, troughs cool down.
  magma *= 1. + .3*swell;
  // Gas domes swell up, stretch thin and burst into a ring.
  vec2 cell = floor(flow*.3), q = fract(flow*.3)-.5;
  float s = hash(cell);
  q -= .2*(vec2(hash(cell+7.3),hash(cell+3.1))-.5);
  float life = fract(time*(.13+.1*s)+s*9.), d = length(q);
  float r = .15*smoothstep(0.,.7,life), pop = max(0.,life-.78)/.22;
  float dome = (1.-smoothstep(r*.82,r+.012,d))*step(life,.78);
  float rim = 1.-smoothstep(.0,.03,abs(d-mix(r,.36,pop)));
  float gas = step(.5,s)*(1.-fall);
  magma = mix(magma, mix(vec3(.2,.02,.008),vec3(1.,.42,.05),smoothstep(.35,.78,life)*(1.-d/.2)), gas*dome*.85);
  magma += gas*rim*vec3(1.,.36,.04)*(1.-pop)*smoothstep(.12,.5,life);
  float haze = smoothstep(20.,80.,length(cameraPosition-world));
  gl_FragColor = vec4(mix(magma, vec3(.12,.03,.07), haze*.72),1.);
  #include <colorspace_fragment>
}`;

/** Built by hand: a uniforms prop is copied, so the shared clock would never reach the shader. */
function useLavaMaterial(parameters: ShaderMaterialParameters) {
  const material = useMemo(
    () => new ShaderMaterial({ ...parameters, uniforms: { time: lavaTime } }),
    [parameters],
  );
  useEffect(() => () => material.dispose(), [material]);
  return <primitive object={material} attach="material" />;
}
const lake = { vertexShader: vertex, fragmentShader: fragment };

export function CraterLava() {
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((_, dt) => {
    if (!still) lavaTime.value += dt;
  });
  return useLavaMaterial(lake);
}

const DROPS = 18;
const burstVertex = /* glsl */ `
uniform float time;
attribute vec4 vent;
varying float heat;
void main() {
  // Each vent fires, falls quiet and fires again. A drop flies on its own arc.
  float t = mod(time + vent.w, 5.6 + vent.w * .3) - vent.z * .45;
  float up = 8. + vent.y * 4.5;
  float y = up * t - 5.4 * t * t;
  bool flying = t > 0. && y > 0.;
  vec3 at = position + vec3(cos(vent.x), 0., sin(vent.x)) * t * (.5 + vent.z * 1.5);
  at.y += y;
  heat = 1. - t * .42;
  vec4 view = modelViewMatrix * vec4(at, 1.);
  gl_Position = flying ? projectionMatrix * view : vec4(2., 2., 2., 1.);
  gl_PointSize = min(30., (130. + 170. * vent.y) * heat / -view.z);
}`;
const burstFragment = /* glsl */ `
varying float heat;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float core = 1. - smoothstep(.0, 1., d);
  gl_FragColor = vec4(mix(vec3(1., .13, .01), vec3(1., .72, .25), core * heat), core * heat);
  #include <colorspace_fragment>
}`;

const drops = {
  vertexShader: burstVertex,
  fragmentShader: burstFragment,
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
};

/** Molten drops thrown up beside the path. The arcs run on the GPU in one draw. */
export function LavaBursts({ map }: { map: ArenaMap }) {
  const [position, vent] = useMemo(() => {
    const { wall, depth, trail } = map;
    const end = depth + trail!.length;
    const vents = Math.round((end + depth) / (CONSTRAINED ? 16 : 8));
    const position: number[] = [],
      vent: number[] = [];
    for (let i = 0; i < vents; i++) {
      const z = -depth + ((i + 0.5) / vents) * (end + depth);
      const side = i % 2 ? 1 : -1;
      const edge = z > depth ? trailX(map, z) + side * trail!.width : side * wall;
      const x = edge + side * (3.5 + ((i * 7) % 5));
      for (let n = 0; n < DROPS; n++) {
        position.push(x, -3.6, z);
        vent.push(Math.random() * Math.PI * 2, Math.random(), Math.random(), (i * 2.37) % 7);
      }
    }
    return [new Float32Array(position), new Float32Array(vent)];
  }, [map]);
  const material = useLavaMaterial(drops);
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[position, 3]} />
        <bufferAttribute attach="attributes-vent" args={[vent, 4]} />
      </bufferGeometry>
      {material}
    </points>
  );
}
