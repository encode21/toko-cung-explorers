import * as T from "three";
import type { RenderTier } from "../engine/quality.ts";

const motifs = ["orbit", "moonrise", "sakura-rain", "stardust", "tempo", "frost"];
const capacity = 58;
const spacing = 0.15;

// Two flowing strands and a billboard per sample share one dynamic draw.
// Positions are already in world space. Turning the avatar must not turn its history.
export function createMotionTrail() {
  const path = Array.from({ length: capacity }, () => ({ at: new T.Vector3(), time: 0, seed: 0 }));
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(capacity * 8 * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const style = new T.BufferAttribute(new Float32Array(capacity * 8 * 4), 4).setUsage(
    T.DynamicDrawUsage,
  );
  const uv = [],
    indices = [];
  for (let i = 0; i < capacity; i++) {
    const base = i * 8;
    uv.push(-1, 0, 1, 0, -1, 0, 1, 0, -1, -1, 1, -1, 1, 1, -1, 1);
    if (i) {
      for (const n of [base, base + 2]) indices.push(n - 8, n, n + 1, n - 8, n + 1, n - 7);
    }
    indices.push(base + 4, base + 5, base + 6, base + 4, base + 6, base + 7);
  }
  geometry.setAttribute("position", position);
  geometry.setAttribute("style", style);
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const material = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color() }, motif: { value: 0 } },
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 style;
      varying vec4 mark;
      void main(){
        vec4 p = viewMatrix * vec4(position, 1.);
        if(style.w == 0.){
          vec2 tangent = (viewMatrix * vec4(style.x, 0., style.y, 0.)).xy;
          vec2 across = vec2(-tangent.y, tangent.x) / max(length(tangent), .001);
          p.xy += across * uv.x * .078 * style.z;
        } else p.xy += uv * abs(style.w);
        mark = vec4(uv, style.zw);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float motif;
      varying vec4 mark;
      float glyph(vec2 p){
        float r = length(p);
        if(motif < .5) return abs(r-.51)-.105;
        if(motif < 1.5) return max(r-.72, .62-length(p-vec2(.29,.19)));
        if(motif < 2.5) return r-.54-.16*cos(5.*atan(p.y,p.x));
        if(motif < 3.5) return sqrt(abs(p.x)) + sqrt(abs(p.y)) - .94;
        if(motif < 4.5){
          float dotNote = length(p-vec2(-.13,-.38))-.26;
          float stem = max(abs(p.x-.046)-.075, abs(p.y-.11)-.50);
          float flag = max(abs(p.x-.25)-.21,abs(p.y+.42*p.x-.57)-.11);
          return min(dotNote, min(stem,flag));
        }
        return max(r-.78, abs(sin(3.*atan(p.y,p.x)))*r-.095);
      }
      void main(){
        vec2 p = mark.xy;
        float alpha, core;
        if(mark.w == 0.){
          float d = abs(p.x);
          core = 1.-smoothstep(0., .22, d);
          alpha = .78*core + .73*(1.-smoothstep(.12, 1., d));
        } else {
          float d = mark.w < 0. ? abs(p.x*p.y)*7.+length(p)*.5-.37 : glyph(p);
          core = 1.-smoothstep(-.10,.06,d);
          alpha = core + .60*(1.-smoothstep(.15,1.,length(p)));
        }
        vec3 rim = tint * (.60 + .40*core);
        gl_FragColor = vec4(mix(rim, vec3(1.), core*.63), min(1.,alpha)*mark.z);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "MotionTrail";
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  const direction = new T.Vector3();
  let clock = 0,
    count = 0,
    sequence = 0,
    tracking = false;

  function reset() {
    count = 0;
    tracking = false;
    mesh.visible = false;
  }

  return {
    mesh,
    select(id: string, color: string) {
      const motif = motifs.indexOf(id);
      if (motif !== material.uniforms["motif"]!.value) reset();
      material.uniforms["motif"]!.value = motif;
      material.uniforms["tint"]!.value.set(color);
    },
    update(dt: number, tier: RenderTier, origin?: T.Vector3, preview = false) {
      clock += dt;
      const lifetime = tier === "HIGH" ? 1.85 : tier === "MEDIUM" ? 1.5 : 1.1;
      const limit = tier === "HIGH" ? capacity : tier === "MEDIUM" ? 44 : 30;
      count = Math.min(count, limit);
      while (count && clock - path[count - 1]!.time >= lifetime) count--;
      if (preview && origin) {
        // A short, looping sample in the dressing room while the model stands still.
        count = 26;
        for (let i = 0; i < count; i++) {
          const sample = path[i]!;
          const t = i / count;
          sample.at.copy(origin);
          sample.at.x -= t * 1.32;
          sample.at.z -= t * 0.35;
          sample.at.y += 0.15 * Math.sin(t * 6 - clock * 2);
          sample.seed = i;
          sample.time = clock - t * lifetime;
        }
      } else if (!origin) tracking = false;
      else {
        const head = path[0]!;
        direction.subVectors(origin, head.at);
        const distance = direction.length();
        // Start fresh after a teleport, dismount, jump or pause. Sample by
        // distance, so slow devices and remote players get continuous curves.
        if (!tracking || !count || distance > 1.5) {
          reset();
          tracking = true;
          count = 1;
          head.at.copy(origin);
          head.time = clock;
          head.seed = sequence;
        } else if (distance >= spacing) {
          direction.divideScalar(distance);
          for (let d = spacing; d <= distance; d += spacing) {
            const next = path.pop()!;
            next.at.copy(path[0]!.at).addScaledVector(direction, spacing);
            next.time = clock - dt * (1 - d / distance);
            next.seed = ++sequence;
            path.unshift(next);
            count = Math.min(count + 1, limit);
          }
        }
      }
      mesh.visible = count > 1;
      if (!mesh.visible) return;
      for (let i = 0; i < count; i++) {
        const { at, time, seed } = path[i]!;
        const age = preview ? i / count : Math.max((clock - time) / lifetime, i / limit);
        const fade = (1 - age * age) * Math.min(1, (count - i) / 4);
        direction
          .subVectors(path[Math.max(i - 1, 0)]!.at, path[Math.min(count - 1, i + 1)]!.at)
          .normalize();
        const dx = direction.x,
          dz = direction.z;
        const wave = 0.205 * seed - (clock - time) * 1.15;
        const spread = 0.22 * Math.cos(wave) * fade;
        const y = at.y + age * 0.085;
        const base = i * 8;
        for (let j = 0; j < 4; j++) {
          const side = j < 2 ? 1 : -1;
          position.setXYZ(
            base + j,
            at.x + side * dz * spread,
            y + side * 0.085 * Math.sin(wave),
            at.z - side * dx * spread,
          );
          style.setXYZW(base + j, dx, dz, fade, 0);
        }
        const offset = 0.42 * Math.sin(seed * 2.4);
        const size = (seed % 5 === 0 ? 0.112 : -0.054) * fade;
        const height = y + (0.065 + 0.39 * Math.cos(seed * 3.5)) * age;
        for (let j = 4; j < 8; j++) {
          position.setXYZ(base + j, at.x + dz * offset, height, at.z - dx * offset);
          style.setXYZW(base + j, 0, 0, fade, size);
        }
      }
      geometry.setDrawRange(0, count * 18 - 12);
      position.needsUpdate = style.needsUpdate = true;
    },
    dispose() {
      reset();
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
