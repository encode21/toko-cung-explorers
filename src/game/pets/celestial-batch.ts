import {
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";
import { acquireAtlas, releaseAtlas, texel, tile, type CelestialIcon } from "./celestial-atlas";
import { limits, type Tier } from "./celestial-config";

export type { CelestialIcon } from "./celestial-atlas";

// A single world-space mesh spans all pets. Emit anchored quads for slopes,
// view-space offsets for billboards and camera-facing strips for trails.
export function createCelestialBatch() {
  const stride = 15,
    capacity = limits[2].sprites + limits[2].segments;
  const data = new Float32Array(4 * capacity * stride);
  const buffer = new InterleavedBuffer(data, stride).setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry();
  const attribute = (name: string, width: number, offset: number) =>
    geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, width, offset));
  attribute("position", 3, 0);
  attribute("uv", 2, 3);
  attribute("corner", 2, 5);
  attribute("trail", 3, 7);
  attribute("tint", 4, 10);
  attribute("coverage", 1, 14);
  const index: number[] = [];
  for (let i = 0; i < 4 * capacity; i += 4) index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = new ShaderMaterial({
    uniforms: { atlas: { value: acquireAtlas() } },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
    forceSinglePass: true,
    premultipliedAlpha: true,
    vertexShader: `
      attribute vec2 corner;
      attribute vec3 trail;
      attribute vec4 tint;
      attribute float coverage;
      varying vec2 vUv;
      varying vec4 vTint;
      varying float vCoverage;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        if(dot(trail,trail)>0.){
          vec3 d=mat3(modelViewMatrix)*trail;
          vec2 dir=d.xy*(-p.z)+p.xy*d.z;
          p.xy+=vec2(-dir.y,dir.x)*(corner.y/max(length(dir),1e-6));
        }else p.xy+=corner;
        vUv=uv;
        vTint=tint;
        vCoverage=coverage;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 vUv;
      varying vec4 vTint;
      varying float vCoverage;
      void main(){
        vec4 ink=texture2D(atlas,vUv);
        // Filter premultiplied texels to avoid dark outlines at feathered edges.
        ink.rgb/=max(ink.a,0.001);
        gl_FragColor=sRGBTransferEOTF(ink)*vTint;
        #include <colorspace_fragment>
        gl_FragColor.rgb*=gl_FragColor.a;
        // A luminous fringe with a legible core, even against a daylight sky.
        gl_FragColor.a*=vCoverage*smoothstep(0.,.72,ink.a);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "CelestialVFX";
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 4;
  mesh.raycast = () => {};
  const stats = { sprites: 0, segments: 0, calls: 0 };
  let budget: (typeof limits)[number] = limits[0],
    cursor = 0,
    disposed = false;
  const right = new Vector3(),
    up = new Vector3(),
    delta = new Vector3(),
    point = new Vector3();
  const rgb = new Color();
  function quad(
    icon: CelestialIcon | "ribbon",
    a: Vector3,
    width: number,
    height: number,
    color: number,
    alpha: number,
    rotation: number,
    normal?: Vector3,
    b?: Vector3,
  ) {
    const rect = tile(icon);
    // Ribbons meet on the white part of the ramp, clear of the UV gutter.
    const inset = b ? 8 : 0.5;
    const u0 = (rect[0] + inset) * texel,
      u1 = (rect[0] + rect[2] - inset) * texel;
    const v1 = 1 - (rect[1] + 0.5) * texel,
      v0 = 1 - (rect[1] + rect[3] - 0.5) * texel;
    const cos = Math.cos(rotation) * 0.5,
      sin = Math.sin(rotation) * 0.5;
    const coverage = b || icon === "glow" || icon === "pillar" ? 0.15 : 0.89;
    if (normal) {
      if (Math.abs(normal.x) < 0.95) right.set(1, 0, 0);
      else right.set(0, 0, 1);
      up.crossVectors(normal, right).normalize();
      right.crossVectors(up, normal).normalize();
    }
    if (b) delta.subVectors(b, a);
    else delta.set(0, 0, 0);
    rgb.setHex(color);
    for (let i = 0; i < 4; i++) {
      const end = i === 1 || i === 2;
      const x = end ? width : -width,
        y = i < 2 ? -height : height;
      const dx = cos * x - sin * y,
        dy = sin * x + cos * y;
      point.copy(b && end ? b : a);
      if (normal) point.addScaledVector(right, dx).addScaledVector(up, dy);
      data[cursor++] = point.x;
      data[cursor++] = point.y;
      data[cursor++] = point.z;
      data[cursor++] = end ? u1 : u0;
      data[cursor++] = i < 2 ? v0 : v1;
      data[cursor++] = normal ? 0 : dx;
      data[cursor++] = normal ? 0 : dy;
      data[cursor++] = delta.x;
      data[cursor++] = delta.y;
      data[cursor++] = delta.z;
      data[cursor++] = rgb.r;
      data[cursor++] = rgb.g;
      data[cursor++] = rgb.b;
      data[cursor++] = Math.min(1, alpha);
      data[cursor++] = coverage;
    }
  }
  return {
    mesh,
    stats,
    begin(tier: Tier) {
      budget = limits[tier];
      cursor = 0;
      stats.sprites = stats.segments = stats.calls = 0;
      mesh.visible = false;
    },
    sprite(
      icon: CelestialIcon,
      at: Vector3,
      width: number,
      height: number,
      color: number,
      alpha: number,
      rotation = 0,
      normal?: Vector3,
    ) {
      if (disposed || stats.sprites >= budget.sprites || !(alpha > 0 && width > 0 && height > 0))
        return;
      quad(icon, at, width, height, color, alpha, rotation, normal);
      stats.sprites++;
    },
    ribbon(a: Vector3, b: Vector3, width: number, color: number, alpha: number) {
      if (
        disposed ||
        stats.segments >= budget.segments ||
        !(alpha > 0 && width > 0) ||
        a.distanceToSquared(b) < 1e-10
      )
        return;
      quad("ribbon", a, 0, width, color, alpha, 0, undefined, b);
      stats.segments++;
    },
    end() {
      geometry.setDrawRange(0, 6 * (stats.sprites + stats.segments));
      mesh.visible = !disposed && cursor > 0;
      stats.calls = mesh.visible ? 1 : 0;
      if (mesh.visible) buffer.needsUpdate = true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      mesh.visible = false;
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      releaseAtlas();
    },
  };
}
