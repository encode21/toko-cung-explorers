/** @jsxImportSource @/game/jsx */
import { BRT_BRIDGE } from "./transjakarta";
import { LRT_LINK } from "./lrt";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
} from "three";
import { artificialLightLevels } from "../time/model";
import { useSceneTime } from "../time/scene-time";

// One strip mesh shared by all bridges. The outer edges of the ribbon act as the light halo.
type V3 = [number, number, number];
const points: number[] = [],
  offsets: number[] = [];
/** Vertices of the uprights standing where the LRT interchange opens onto the deck. */
const gap: [number, number][] = [];
function strip(a: V3, b: V3, axis: number, width = 0.32) {
  for (const [p, side] of [
    [a, -1],
    [a, 1],
    [b, 1],
    [a, -1],
    [b, 1],
    [b, -1],
  ] as const) {
    points.push(...p);
    const i = points.length - 3 + axis;
    points[i] = points[i]! + side * width;
    offsets.push(side);
  }
}
for (let i = -18; i <= 14; i++) {
  const x = i * 0.72;
  const sweep = 0.55 * Math.sin(x * 0.69);
  const start: V3 = [x, 8.68 + sweep * 0.52, 14.39 - sweep - 0.115];
  const end: V3 = [x, 8.68 - sweep * 0.52, 17.41 - sweep + 0.115];
  if (Math.abs(i) > 2) {
    const from = points.length / 3;
    strip([x, 5.39, 14.6], start, 0);
    if (Math.abs(x - LRT_LINK.x) < LRT_LINK.half) gap.push([from, points.length / 3]);
  }
  strip([x, start[1] + 0.12, start[2]], [x, end[1] + 0.12, end[2]], 0);
  strip([x, 5.39, 17.2], end, 0);
}
for (const side of [-1, 1]) {
  strip([-15.07, 5.48, 15.9 + side * 1.115], [12.37, 5.48, 15.9 + side * 1.115], 1);
  for (const q of [-1, 1]) {
    const x = (side < 0 ? -BRT_BRIDGE.busStairsX : BRT_BRIDGE.stairsX) + q * 0.975;
    strip([x, 1.12, 4], [x, 6.74, 14.8], 1, 0.22);
  }
}
const strips = new BufferGeometry();
strips.setAttribute("position", new Float32BufferAttribute(points, 3));
strips.setAttribute("offset", new Float32BufferAttribute(offsets, 1));
const linkedStrips = new BufferGeometry();
for (const [name, size] of [
  ["position", 3],
  ["offset", 1],
] as const) {
  const all = size === 3 ? points : offsets;
  linkedStrips.setAttribute(
    name,
    new Float32BufferAttribute(
      all.filter((_, i) => !gap.some(([a, b]) => i >= a * size && i < b * size)),
      size,
    ),
  );
}
const leds = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  blending: AdditiveBlending,
  side: DoubleSide,
  uniforms: { phase: { value: 0 }, light: { value: 1 } },
  vertexShader: `
    attribute float offset;
    varying float edge, along;
    void main(){
      edge = offset;
      along = position.x + .4 * position.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
  fragmentShader: `
    uniform float phase,light;
    varying float edge,along;
    void main(){
      float d=abs(edge);
      float strength=1.-smoothstep(.06,.16,d)+.45*pow(1.-d,2.);
      vec3 color=.5+.5*cos(along*.31-phase+vec3(0.,2.094,4.189));
      gl_FragColor=vec4(.004+color*color*color*1.4,strength*light);
      #include <colorspace_fragment>
    }`,
});
leds.forceSinglePass = true;
export function BridgeLightingClock() {
  useFrame(({ clock }) => {
    leds.uniforms["phase"]!.value = clock.elapsedTime * 0.49;
    leds.uniforms["light"]!.value =
      0.16 + 0.84 * artificialLightLevels(useSceneTime.getState().minutes).street;
  });
  return null;
}
export function BridgeLights({ linked }: { linked: boolean }) {
  return (
    <mesh name="JPO-LED" geometry={linked ? linkedStrips : strips} material={leds} dispose={null} />
  );
}
