/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DodecahedronGeometry,
  DoubleSide,
  Float32BufferAttribute,
  HalfFloatType,
  type InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { bounds, ZONE, type ArenaMap } from "../../../relay/arena-world.mjs";
import { dusk, SUN } from "./dusk";

const UP = new Vector3(0, 1, 0);
/** The same clutter for everyone in the match, on every visit. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const inside = (map: ArenaMap, x: number, z: number, room: number) =>
  map.boxes.some((b) => Math.abs(x - b.x) < b.w / 2 + room && Math.abs(z - b.z) < b.d / 2 + room);

type Spot = { at: Vector3; turn: number; size: number; tone: number };
/** Weeds and rubble along walls. All of it stays under knee height and out of the lanes. */
function litter(map: ArenaMap, low: boolean) {
  const roll = dice(4242),
    weeds: Spot[] = [],
    rubble: Spot[] = [];
  const edges: [number, number, number, number, number, number][] = [];
  for (const b of map.boxes) {
    if (
      b.from ||
      /^(stair|deck|car|jeep|bus|boulder|ledge|candi|perahu|monas)$/.test(b.kind) ||
      b.h < 1
    )
      continue;
    for (const s of [-1, 1]) {
      edges.push([b.x - b.w / 2, b.z + (s * b.d) / 2, 1, 0, b.w, s]);
      edges.push([b.x + (s * b.w) / 2, b.z - b.d / 2, 0, 1, b.d, s]);
    }
  }
  for (const s of [-1, 1]) {
    edges.push([-map.wall, s * map.depth, 1, 0, map.wall * 2, -s]);
    edges.push([s * map.wall, -map.depth, 0, 1, map.depth * 2, -s]);
  }
  for (const [x, z, dx, dz, length, out] of edges)
    for (let u = roll() * 2; u < length; u += (low ? 3.4 : 1.7) * (0.4 + roll() * 1.2)) {
      const off = 0.1 + roll() * 0.22;
      const px = x + dx * u + dz * out * off,
        pz = z + dz * u + dx * out * off;
      if (inside(map, px, pz, 0.02)) continue;
      const list = roll() < 0.56 ? weeds : rubble;
      const few = list === weeds ? 1 : 1 + Math.floor(roll() * 3);
      for (let i = 0; i < few; i++)
        list.push({
          at: new Vector3(px + (roll() - 0.5) * 0.3 * i, 0.04, pz + (roll() - 0.5) * 0.3 * i),
          turn: roll() * 6.3,
          size: 0.6 + roll() * 0.8,
          tone: roll(),
        });
    }
  return { weeds, rubble };
}
function tuft() {
  const points: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      h = 0.13 + ((i * 5) % 7) * 0.022,
      r = 0.02 + (i % 3) * 0.02,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      w = 0.014;
    points.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w);
    points.push(x + Math.sin(a) * w, 0, z - Math.cos(a) * w);
    points.push(x + Math.cos(a) * h * 0.55, h, z + Math.sin(a) * h * 0.55);
  }
  const blades = new BufferGeometry();
  blades.setAttribute("position", new Float32BufferAttribute(points, 3));
  // Light them like the ground they grow from.
  blades.setAttribute(
    "normal",
    new Float32BufferAttribute(
      points.map((_, i) => +(i % 3 === 1)),
      3,
    ),
  );
  return blades;
}
/** Slack wires between roofs, always well overhead. */
function wires(map: ArenaMap) {
  const tall = map.boxes.filter(
    (b) => b.h >= 5 && b.w * b.d > 6 && !/^(rock|hill|stack|masonry|lintel)$/.test(b.kind),
  );
  const parts: BufferGeometry[] = [];
  tall.forEach((a, i) => {
    for (const b of tall.slice(i + 1)) {
      const gap = Math.max(
        Math.abs(a.x - b.x) - (a.w + b.w) / 2,
        Math.abs(a.z - b.z) - (a.d + b.d) / 2,
      );
      if (gap < 4 || gap > 15 || (i * 7 + parts.length) % 3 || parts.length > 13) continue;
      const clamp = (v: number, c: number, r: number) => Math.max(c - r, Math.min(c + r, v));
      const from = new Vector3(clamp(b.x, a.x, a.w / 2), a.h - 0.25, clamp(b.z, a.z, a.d / 2));
      const to = new Vector3(clamp(a.x, b.x, b.w / 2), b.h - 0.25, clamp(a.z, b.z, b.d / 2));
      const middle = from.clone().lerp(to, 0.5);
      middle.y = Math.max(4.4, middle.y - gap * 0.09);
      parts.push(new TubeGeometry(new CatmullRomCurve3([from, middle, to]), 12, 0.022, 4));
    }
  });
  return parts.length ? mergeGeometries(parts) : null;
}
type Lamp = { at: Vector3; long: number; alongX: boolean; color: string };
const neon = ["#35e0d0", "#ff5f9a", "#ffb347", "#6fa8ff"];
function lamps(map: ArenaMap) {
  const list: Lamp[] = [];
  for (const b of map.boxes) {
    if (b.from || b.h < 4.2 || /^(rock|hill|stack|mast|stupa|keong|pier|masonry)$/.test(b.kind))
      continue;
    const alongX = b.w >= b.d;
    const sign = /^(shop|kiosk)$/.test(b.kind);
    for (const s of [-1, 1]) {
      const x = b.x + (alongX ? 0 : s * (b.w / 2 + 0.2)),
        z = b.z + (alongX ? s * (b.d / 2 + 0.2) : 0);
      if (inside(map, x, z, 0)) continue;
      list.push({
        at: new Vector3(x, 3.3, z),
        long: sign ? 1.7 : 0.55,
        alongX,
        color: sign ? neon[list.length % 4]! : "#ffcf87",
      });
    }
  }
  return list;
}
/** Where rain would stay: open ground, the same on both halves. */
function puddles(map: ArenaMap, count: number) {
  const roll = dice(97),
    parts: BufferGeometry[] = [],
    taken: Vector3[] = [];
  for (let tries = 0; tries < 400 && parts.length < count * 2; tries++) {
    const r = 1.3 + roll() * 1.7,
      x = (roll() * 2 - 1) * (map.wall - 5),
      z = roll() * (map.depth - 6),
      spin = roll() * 3;
    const spot = new Vector3(x, 0, z);
    // Water must not hide the ring or the fill of a zone.
    if (map.points.some((p) => Math.hypot(p.x - x, p.z - z) < ZONE + r * 1.2)) continue;
    if (inside(map, x, z, r * 0.72) || taken.some((t) => t.distanceTo(spot) < 7)) continue;
    taken.push(spot);
    for (const s of [-1, 1]) {
      // Reflector looks along +z, so the pools are laid out flat and turned as one.
      const pool = new PlaneGeometry(r * 2.4, r * 1.7).rotateZ(spin + (s < 0 ? Math.PI : 0));
      pool.translate(x * s, -z * s, 0);
      parts.push(pool);
    }
  }
  return mergeGeometries(parts);
}
const wet = (mirror: boolean) => ({
  name: "Puddle",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    top: { value: new Color() },
    low: { value: new Color() },
    glow: { value: new Color() },
    sun: { value: SUN },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 seen;
    varying vec3 spot;
    varying vec2 at;
    void main() {
      at = uv * 2. - 1.;
      ${mirror ? "seen = textureMatrix * vec4(position, 1.);" : ""}
      vec4 world = modelMatrix * vec4(position, 1.);
      spot = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 top, low, glow, sun;
    varying vec4 seen;
    varying vec3 spot;
    varying vec2 at;
    float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main() {
      float edge = length(at) + (n(spot.xz * 1.3) - .5) * .7 + (n(spot.xz * 5.) - .5) * .16;
      float pool = 1. - smoothstep(.62, .74, edge);
      float damp = 1. - smoothstep(.62, 1., edge);
      if (damp < .01) discard;
      vec3 ray = normalize(spot - cameraPosition);
      vec2 ripple = vec2(n(spot.xz * 9.), n(spot.zx * 9. + 7.)) - .5;
      float glance = pow(1. - clamp(-ray.y, 0., 1.), 3.);
      vec3 up = normalize(vec3(ray.x + ripple.x * .03, -ray.y, ray.z + ripple.y * .03));
      vec3 image = ${
        mirror
          ? "texture2D(tDiffuse, seen.xy / seen.w + ripple * .008).rgb"
          : "mix(low, top, pow(clamp(up.y, 0., 1.), .5)) * .5 + glow * pow(max(dot(up, sun), 0.), 60.) * 1.5"
      };
      // Wet ground around the pool only darkens.
      vec3 water = image * (.4 + .5 * glance);
      float alpha = mix(damp * .34, .62 + .34 * glance, pool);
      gl_FragColor = vec4(mix(vec3(.02), water, pool), alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
function Puddles({ map, field, mirror }: { map: ArenaMap; field: string; mirror: boolean }) {
  const water = useMemo(() => {
    const geometry = puddles(map, field === "redrock" || field === "crackdown" ? 2 : 5);
    const air = dusk[field] ?? dusk["cawang"]!;
    const shader = wet(mirror);
    // One plane for every pool, so the world is drawn a second time at most once.
    const mesh = new Reflector(geometry, {
      textureWidth: 768,
      textureHeight: 432,
      multisample: 0,
      clipBias: 0.002,
      shader,
    });
    const material = mesh.material as ShaderMaterial;
    material.uniforms["top"]!.value.set(air.top);
    material.uniforms["low"]!.value.set(air.low);
    material.uniforms["glow"]!.value.set(air.sun);
    material.transparent = true;
    material.depthWrite = false;
    mesh.getRenderTarget().texture.type = HalfFloatType;
    if (!mirror) mesh.onBeforeRender = () => undefined;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.104;
    return mesh;
  }, [map, field, mirror]);
  useEffect(
    () => () => {
      water.geometry.dispose();
      water.dispose();
    },
    [water],
  );
  return <primitive object={water} />;
}
/** Fine dust that follows the camera. Too small and faint to hide anyone. */
function Dust({ count }: { count: number }) {
  const seeds = useMemo(() => {
    const roll = dice(31);
    return Float32Array.from({ length: count * 3 }, () => roll() * 16);
  }, [count]);
  const uniforms = useMemo(() => ({ time: { value: 0 }, height: { value: 800 } }), []);
  const size = useThree((s) => s.size.height * s.viewport.dpr);
  useFrame(({ clock }) => {
    uniforms.time.value = clock.elapsedTime;
    uniforms.height.value = size;
  });
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[seeds, 3]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        uniforms={uniforms}
        vertexShader={
          /* glsl */ `
          uniform float time, height;
          varying float fade;
          void main() {
            vec3 drift = position + vec3(time * .16, sin(time * .3 + position.x) * .3, time * .07);
            vec3 at = mod(drift - cameraPosition, 16.) - 8. + cameraPosition;
            vec4 view = viewMatrix * vec4(at, 1.);
            float far = length(view.xyz);
            fade = smoothstep(.6, 2., far) * (1. - smoothstep(4.5, 8., far));
            gl_PointSize = clamp(height * .011 / far, 1., 5.);
            gl_Position = projectionMatrix * view;
          }`
        }
        fragmentShader={
          /* glsl */ `
          varying float fade;
          void main() {
            float a = smoothstep(.5, .1, length(gl_PointCoord - .5));
            gl_FragColor = vec4(vec3(1., .86, .66) * a * fade * .3, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
        }
      />
    </points>
  );
}
const matrix = new Matrix4(),
  turn = new Quaternion(),
  scale = new Vector3(),
  tint = new Color();
function Scatter({
  spots,
  kind,
  field,
}: {
  spots: Spot[];
  kind: "weeds" | "rubble";
  field: string;
}) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(
    () => (kind === "weeds" ? tuft() : new DodecahedronGeometry(0.075).scale(1, 0.62, 1.2)),
    [kind],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    const dry = field === "redrock" || field === "crackdown";
    const [from, to] =
      kind === "weeds"
        ? dry
          ? ["#7a6a35", "#b59b52"]
          : ["#48602b", "#8a9446"]
        : dry
          ? ["#8a4f31", "#c08055"]
          : ["#605c56", "#a29b90"];
    spots.forEach((s, i) => {
      matrix.compose(s.at, turn.setFromAxisAngle(UP, s.turn), scale.setScalar(s.size));
      ref.current!.setMatrixAt(i, matrix);
      ref.current!.setColorAt(i, tint.set(from!).lerp(new Color(to), s.tone));
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [spots, kind, field]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, spots.length]} receiveShadow>
      <meshStandardMaterial roughness={0.95} side={kind === "weeds" ? DoubleSide : 0} />
    </instancedMesh>
  );
}
const housing = new BoxGeometry(1, 0.09, 0.16);
function Lamps({ list, halo }: { list: Lamp[]; halo: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    list.forEach((l, i) => {
      turn.setFromAxisAngle(UP, l.alongX ? 0 : Math.PI / 2);
      ref.current!.setMatrixAt(i, matrix.compose(l.at, turn, scale.set(l.long, 1, 1)));
      // Brighter than white, so only the lamps bloom.
      ref.current!.setColorAt(i, tint.set(l.color).multiplyScalar(4));
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [list]);
  const [points, colors] = useMemo(
    () => [
      Float32Array.from(list.flatMap((l) => l.at.toArray())),
      Float32Array.from(list.flatMap((l) => new Color(l.color).toArray())),
    ],
    [list],
  );
  return (
    <>
      <instancedMesh ref={ref} args={[housing, undefined, list.length]}>
        <meshBasicMaterial />
      </instancedMesh>
      {halo && (
        <points>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[points, 3]} />
            <bufferAttribute attach="attributes-color" args={[colors, 3]} />
          </bufferGeometry>
          <pointsMaterial
            size={2.4}
            vertexColors
            transparent
            opacity={0.55}
            depthWrite={false}
            blending={AdditiveBlending}
            onBeforeCompile={(shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <color_fragment>",
                "#include <color_fragment>\ndiffuseColor.a *= pow(max(0., 1. - 2. * length(gl_PointCoord - .5)), 2.4);",
              );
            }}
          />
        </points>
      )}
    </>
  );
}
export function Dressing({
  field,
  size,
  low,
  mirror,
}: {
  field: string;
  size: number;
  low: boolean;
  mirror: boolean;
}) {
  const map = useMemo(() => bounds(true, size, 0, false, field), [field, size]);
  const { weeds, rubble } = useMemo(() => litter(map, low), [map, low]);
  const lit = useMemo(() => lamps(map), [map]);
  const cable = useMemo(() => wires(map), [map]);
  useEffect(() => () => cable?.dispose(), [cable]);
  // No weeds, puddles or street lamps indoors.
  if (map.indoor) return <Dust count={low ? 140 : 320} />;
  return (
    <>
      <Scatter key={"w" + weeds.length} spots={weeds} kind="weeds" field={field} />
      <Scatter key={"r" + rubble.length} spots={rubble} kind="rubble" field={field} />
      {!!lit.length && <Lamps key={lit.length} list={lit} halo={!mirror} />}
      {cable && (
        <mesh geometry={cable}>
          <meshStandardMaterial color="#1c1d20" roughness={0.7} />
        </mesh>
      )}
      <Puddles map={map} field={field} mirror={mirror} />
      <Dust count={low ? 140 : 320} />
    </>
  );
}
