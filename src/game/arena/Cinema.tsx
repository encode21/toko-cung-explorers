/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  DataTexture,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  RedFormat,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { bounds, type ArenaMap } from "../../../relay/arena-world.mjs";
import { dusk, SUN } from "./dusk";

const CELLS = 160,
  TOP = 24;
/** The height below which each spot is in shade. Boxes stand on the ground, so one number is enough. */
function shadeMap(map: ArenaMap) {
  const flat = Math.hypot(SUN.x, SUN.z),
    ux = SUN.x / flat,
    uz = SUN.z / flat,
    drop = SUN.y / flat;
  const rim = [-1, 1].flatMap((s) => [
    { x: 0, z: s * (map.depth + 3), w: map.wall * 2 + 12, d: 6, h: 9 },
    { x: s * (map.wall + 3), z: 0, w: 6, d: map.depth * 2 + 12, h: 9 },
  ]);
  const data = new Uint8Array(CELLS * CELLS);
  for (const b of [...map.boxes, ...rim])
    for (let j = 0; j < CELLS; j++)
      for (let i = 0; i < CELLS; i++) {
        const x = ((i + 0.5) / CELLS) * 2 * map.wall - map.wall - b.x,
          z = ((j + 0.5) / CELLS) * 2 * map.depth - map.depth - b.z;
        const [x0, x1] = [(-b.w / 2 - x) / ux, (b.w / 2 - x) / ux],
          [z0, z1] = [(-b.d / 2 - z) / uz, (b.d / 2 - z) / uz];
        const enter = Math.max(Math.min(x0, x1), Math.min(z0, z1), 0),
          leave = Math.min(Math.max(x0, x1), Math.max(z0, z1));
        if (enter >= leave) continue;
        const shade = Math.max(0, b.h - enter * drop) / TOP;
        data[j * CELLS + i] = Math.max(data[j * CELLS + i]!, Math.min(255, shade * 255));
      }
  const texture = new DataTexture(data, CELLS, CELLS, RedFormat);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
const quad = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }";
/** Half size: contact shadow in red, sunlit haze in green, distance in blue. */
const air = () =>
  new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      depth: { value: null },
      shade: { value: null },
      back: { value: new Matrix4() },
      world: { value: new Matrix4() },
      project: { value: new Matrix4() },
      texel: { value: new Vector2() },
      half_: { value: new Vector2() },
      sun: { value: SUN },
    },
    vertexShader: quad,
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform sampler2D depth, shade;
      uniform mat4 back, world, project;
      uniform vec2 texel, half_;
      uniform vec3 sun;
      vec3 place(vec2 p) {
        vec4 v = back * vec4(vec3(p, texture2D(depth, p).r) * 2. - 1., 1.);
        return v.xyz / v.w;
      }
      void main() {
        // A half size pixel is centred between four depth pixels. Step onto one of them.
        vec2 mid = at + texel * .5;
        float raw = texture2D(depth, mid).r;
        vec3 p = place(mid);
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        float open = 1.;
        // The weapon in hand sits closer than a metre and needs no contact shadow.
        if (raw < 1. && p.z < -1. && p.z > -60.) {
          vec3 r = place(mid + vec2(texel.x, 0.)) - p, l = p - place(mid - vec2(texel.x, 0.));
          vec3 u = place(mid + vec2(0., texel.y)) - p, d = p - place(mid - vec2(0., texel.y));
          vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
          float reach = .7, sum = 0.;
          for (int i = 0; i < 10; i++) {
            float a = (float(i) + grain) * 2.399963, k = (float(i) + .6) / 10.;
            vec2 q = mid + vec2(cos(a), sin(a)) * k * reach * vec2(project[0][0], project[1][1]) * .5 / -p.z;
            // Beyond the frame there is nothing to compare with.
            if (q != clamp(q, 0., 1.)) continue;
            vec3 v = place(q) - p;
            float m = dot(v, v);
            sum += max(0., dot(v, n) / sqrt(m + 1e-4) - .12) * smoothstep(reach * reach * 2., 0., m);
          }
          open = clamp(1. - sum / 10. * 2.6, 0., 1.);
          open = mix(open, 1., smoothstep(35., 60., -p.z));
        }
        vec3 eye = world[3].xyz, way = (world * vec4(p, 1.)).xyz - eye;
        float far = length(way);
        way /= far;
        float run = min(far, 46.), lit = 0.;
        for (int i = 0; i < 12; i++) {
          vec3 s = eye + way * run * (float(i) + grain) / 12.;
          vec2 cell = s.xz / half_ * .5 + .5;
          float roof = texture2D(shade, cell).r * ${TOP}.;
          lit += smoothstep(-.25, .25, s.y - roof) * exp(-max(s.y, 0.) * .09);
        }
        float toward = max(dot(way, sun), 0.);
        float haze = pow(lit / 12., 1.7) * (1. - exp(-run * .03)) * (.08 + .92 * pow(toward, 4.));
        gl_FragColor = vec4(open, haze, min(far, 200.), 1.);
      }`,
  });
const grade = () =>
  new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      scene: { value: null },
      air: { value: null },
      texel: { value: new Vector2() },
      glow: { value: new Color() },
    },
    vertexShader: quad,
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform sampler2D scene, air;
      uniform vec2 texel;
      uniform vec3 glow;
      void main() {
        vec3 color = texture2D(scene, at).rgb;
        // Average only neighbours at the same distance, so outlines stay sharp.
        float mine = texture2D(air, at).b, weight = 0.;
        vec2 sum = vec2(0.);
        for (int i = 0; i < 16; i++) {
          vec3 a = texture2D(air, at + (vec2(i % 4, i / 4) - 1.5) * texel).rgb;
          float w = 1. / (.02 + abs(a.b - mine) / max(mine, .5));
          sum += a.rg * w;
          weight += w;
        }
        sum /= weight;
        color *= mix(vec3(.16, .17, .21), vec3(1.), sum.x);
        color += glow * sum.y * .55;
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        // Cool shadows, warm highlights, a little more contrast.
        vec3 c = gl_FragColor.rgb;
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, .93);
        c *= mix(vec3(.93, 1., 1.06), vec3(1.04, 1., .95), smoothstep(.05, .6, l));
        c = mix(c, c * c * (3. - 2. * c), .16);
        c *= 1. - .16 * smoothstep(.45, .85, length(at - .5));
        gl_FragColor.rgb = c;
        #include <colorspace_fragment>
      }`,
  });

/** Draws the frame through contact shadows, sun shafts, bloom and the final grade. */
export function Cinema({ field, size }: { field: string; size: number }) {
  const gl = useThree((s) => s.gl);
  const map = useMemo(() => bounds(true, size, 0, false, field), [field, size]);
  const kit = useMemo(() => {
    const frame = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    frame.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
    const half = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.42, 0.5, 1.7);
    return {
      frame,
      half,
      bloom,
      air: new FullScreenQuad(air()),
      grade: new FullScreenQuad(grade()),
    };
  }, []);
  const shade = useMemo(() => shadeMap(map), [map]);
  useEffect(() => () => shade.dispose(), [shade]);
  useEffect(() => {
    // Count every pass of a frame together, not only the last one.
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
      kit.frame.depthTexture?.dispose();
      kit.frame.dispose();
      kit.half.dispose();
      kit.bloom.dispose();
      for (const q of [kit.air, kit.grade]) {
        (q.material as ShaderMaterial).dispose();
        q.dispose();
      }
    };
  }, [gl, kit]);
  const buffer = useMemo(() => new Vector2(), []);
  useFrame(({ scene, camera }, dt) => {
    gl.info.reset();
    const { frame, half, bloom } = kit;
    gl.getDrawingBufferSize(buffer);
    if (frame.width !== buffer.x || frame.height !== buffer.y) {
      frame.setSize(buffer.x, buffer.y);
      half.setSize(Math.ceil(buffer.x / 2), Math.ceil(buffer.y / 2));
      bloom.setSize(buffer.x / 2, buffer.y / 2);
    }
    gl.setRenderTarget(frame);
    gl.render(scene, camera);
    const a = (kit.air.material as ShaderMaterial).uniforms;
    a["depth"]!.value = frame.depthTexture;
    a["shade"]!.value = shade;
    a["back"]!.value.copy(camera.projectionMatrixInverse);
    a["project"]!.value.copy(camera.projectionMatrix);
    a["world"]!.value.copy(camera.matrixWorld);
    a["texel"]!.value.set(1 / buffer.x, 1 / buffer.y);
    a["half_"]!.value.set(map.wall, map.depth);
    gl.setRenderTarget(half);
    kit.air.render(gl);
    bloom.render(gl, half, frame, dt, false);
    const g = (kit.grade.material as ShaderMaterial).uniforms;
    g["scene"]!.value = frame.texture;
    g["air"]!.value = half.texture;
    g["texel"]!.value.set(1 / half.width, 1 / half.height);
    g["glow"]!.value.set((dusk[field] ?? dusk["cawang"]!).sun);
    gl.setRenderTarget(null);
    kit.grade.render(gl);
  }, 1);
  return null;
}
