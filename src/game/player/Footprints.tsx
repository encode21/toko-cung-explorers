/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { FOOTPRINTS, FOOTPRINT_SECONDS, footprints } from "./footprint-model";

const up = new T.Vector3(0, 1, 0);

/** Pressed prints in snow and sand: one draw call, faded on the GPU, idle once they are gone. */
export function Footprints() {
  const mesh = useRef<T.InstancedMesh>(null);
  const drawn = useRef(-1);
  const { geometry, material, info } = useMemo(() => {
    const geometry = new T.PlaneGeometry(0.17, 0.3).rotateX(-Math.PI / 2);
    // x: born, y: snow, z: mirrored foot
    const info = new T.InstancedBufferAttribute(new Float32Array(FOOTPRINTS * 3).fill(-1e4), 3);
    geometry.setAttribute("info", info);
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: { now: { value: 0 } },
      vertexShader: `
        attribute vec3 info; uniform float now;
        varying vec2 foot; varying float fade; varying float snow;
        void main(){
          vec4 view = modelViewMatrix * instanceMatrix * vec4(position,1.);
          foot = vec2(position.x*info.z, position.z);
          snow = info.y;
          fade = (1.-smoothstep(${(FOOTPRINT_SECONDS * 0.5).toFixed(1)},${FOOTPRINT_SECONDS.toFixed(1)},now-info.x))
            * (1.-smoothstep(18.,28.,-view.z));
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        varying vec2 foot; varying float fade; varying float snow;
        float pad(vec2 p, vec2 r){ return length(p/r); }
        void main(){
          // +z is forward: a wide toe, a narrower heel and a slight inward curve.
          float toe = pad(foot-vec2(.006,.043),vec2(.058,.09)), heel = pad(foot-vec2(-.002,-.07),vec2(.044,.062));
          float d = min(min(toe,heel), pad(foot,vec2(.037,.11)));
          float press = 1.-smoothstep(.72,1.02,d);
          float rim = smoothstep(.95,1.08,d)*(1.-smoothstep(1.1,1.35,d));
          vec3 dark = mix(vec3(.17,.12,.075), vec3(.2,.27,.43), snow);
          vec3 light = mix(vec3(.93,.84,.66), vec3(.86,.92,1.), snow);
          float a = max(press*.46, rim*.2)*fade;
          if (a < .004) discard;
          gl_FragColor = vec4(mix(light,dark,step(rim*.2,press*.46)), a);
        }`,
    });
    return { geometry, material, info };
  }, []);
  const s = useMemo(
    () => ({ point: new T.Object3D(), tilt: new T.Quaternion(), normal: new T.Vector3() }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      footprints.steps.length = footprints.cursor = 0;
    },
    [geometry, material],
  );
  useFrame(() => {
    const r = mesh.current;
    if (!r) return;
    const now = performance.now() / 1000;
    const last = footprints.steps[(footprints.cursor + FOOTPRINTS - 1) % FOOTPRINTS];
    r.visible = !!last && now - last.at < FOOTPRINT_SECONDS;
    if (!r.visible) return;
    material.uniforms["now"]!.value = now;
    if (drawn.current === footprints.version) return;
    drawn.current = footprints.version;
    r.count = footprints.steps.length;
    footprints.steps.forEach((step, i) => {
      s.point.position.set(step.x, step.y + 0.012, step.z);
      s.normal.copy(step.normal);
      s.tilt.setFromUnitVectors(up, s.normal);
      s.point.quaternion.setFromAxisAngle(up, step.heading).premultiply(s.tilt);
      s.point.updateMatrix();
      r.setMatrixAt(i, s.point.matrix);
      info.setXYZ(i, step.at, step.snow ? 1 : 0, step.left ? 1 : -1);
    });
    r.instanceMatrix.needsUpdate = true;
    info.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      name="PlayerFootprints"
      args={[geometry, material, FOOTPRINTS]}
      visible={false}
      frustumCulled={false}
      renderOrder={1}
      raycast={() => null}
      userData={{ ignoreCameraCollision: true }}
    />
  );
}
