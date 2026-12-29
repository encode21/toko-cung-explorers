/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { noise } from "./dungeon-shaders";

// The lake and all the falls share a draw. Vertical faces use metres along the cliff and height.
const vertex = /* glsl */ `
varying vec3 world;
varying vec2 flow;
varying float fall;
void main() {
  world = position;
  fall = 1. - abs(normal.y);
  flow = mix(position.xz, vec2(dot(position.xz, normal.zx * vec2(1.,-1.)),position.y), fall);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

const fragment =
  noise +
  /* glsl */ `
uniform float time;
varying vec3 world;
varying vec2 flow;
varying float fall;
void main() {
  vec2 p = mix(flow*.54, flow*vec2(2.,.26), fall);
  float t = time * .15;
  p.y += mix(t, time*1.6, fall);
  p += .85*vec2(noise(p*.8-t),noise(p*.7+t));
  float heat = .55*noise(p) + .29*noise(p*2.14-t) + .16*noise(p*5.25+t);
  float crack = abs(heat-.51);
  float core = 1.-smoothstep(.01,.085,crack);
  float crust = smoothstep(.09,.235,crack)*(1.-fall);
  vec3 magma = mix(vec3(.55,.016,.002),vec3(1.,.20,.008),1.-smoothstep(.02,.18,crack));
  magma += vec3(.50,.53,.115)*core;
  magma = mix(magma, vec3(.067,.012,.019), crust);
  float haze = smoothstep(20.,80.,length(cameraPosition-world));
  gl_FragColor = vec4(mix(magma, vec3(.66,.17,.069), haze*.72),1.);
  #include <colorspace_fragment>
}`;

export function CraterLava() {
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((_, dt) => {
    if (!still) uniforms.time.value += dt;
  });
  return <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment} />;
}
