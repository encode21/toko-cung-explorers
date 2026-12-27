/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as T from "three";
import { windTime } from "../time/atmosphere";
import { sceneLighting } from "../time/lighting";
import { useSceneTime } from "../time/scene-time";

/** Heights above the 650 m sand sea; stacked sheets hide the hard line where each meets a slope. */
const levels = [672, 690, 707, 723, 738, 752];
const sheet = new T.PlaneGeometry(9800, 9800).rotateX(-Math.PI / 2);
const material = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    color: { value: new T.Color() },
    amount: { value: 0 },
    time: { value: 0 },
  },
  vertexShader: `varying vec3 at;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      at = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `varying vec3 at;
    uniform vec3 color;
    uniform float amount;
    uniform float time;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
        mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      #include <logdepthbuf_fragment>
      vec2 p = at.xz * 0.0011 + vec2(time * 0.004, -time * 0.002) + at.y * 0.004;
      float cloud = 0.55 * noise(p) + 0.3 * noise(p * 2.3 + 7.0) + 0.15 * noise(p * 5.1);
      float edge = smoothstep(4900.0, 3600.0, distance(at.xz, vec2(-5400.0, -5700.0)));
      float height = (at.y - 672.0) / 80.0;
      float body = smoothstep(0.18 + 0.3 * height, 0.62 + 0.2 * height, cloud);
      gl_FragColor = vec4(color * (0.93 + 0.1 * cloud), body * edge * amount * 0.42);
      #include <colorspace_fragment>
    }`,
});

/** The caldera filled with cloud, seen from the high viewpoints. Down on the sand, Plume's banks take over. */
export function SeaOfMist() {
  const root = useRef<T.Group>(null);
  useFrame(({ camera, scene }) => {
    const minutes = useSceneTime.getState().minutes;
    const morning = Math.max(0, 1 - Math.max(0, Math.abs(minutes - 390) - 120) / 120);
    const above = T.MathUtils.smoothstep(camera.position.y, 900, 1080);
    const { color, amount, time } = material.uniforms;
    amount!.value = above * (0.5 + 0.5 * morning);
    time!.value = windTime.value;
    if (scene.fog) {
      const light = sceneLighting;
      const dawn =
        morning * light.sunVisibility * Math.max(0, 1 - Math.abs(light.direction.y - 0.1) * 3);
      color!.value
        .copy(scene.fog.color)
        .lerp(white, 0.35 - 0.28 * light.street)
        .lerp(light.sun, 0.32 * dawn);
    }
    root.current!.visible = above > 0;
  });
  return (
    <group ref={root} userData={{ ignoreCameraCollision: true }}>
      {levels.map((y, i) => (
        <mesh
          key={y}
          geometry={sheet}
          material={material}
          position={[-5400, y, -5700]}
          renderOrder={-20 + i}
          dispose={null}
        />
      ))}
    </group>
  );
}
const white = new T.Color("#ffffff");
