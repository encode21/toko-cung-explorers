/** @jsxImportSource @/game/jsx */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { useGameSettings } from "@/state/game-settings";
import { windRush } from "./bike-feel";
import { bikeModel } from "./model";
import { ownVehicle, renderedVehicles, useVehicleInput } from "./runtime";
import { reducedMotion } from "./visual";

/**
 * Smears the edges of the finished frame away from the road ahead. Drawn last in the scene, so it
 * works on every map. Phones use wind streaks instead (NitroTrails).
 */
export function RideBlur() {
  const ref = useRef<T.Mesh>(null);
  const camera = useThree((s) => s.camera);
  const amount = useRef(0);
  const kit = useMemo(() => {
    const size = new T.Vector2();
    const geometry = new T.PlaneGeometry(2, 2);
    const material = new T.ShaderMaterial({
      uniforms: { frame: { value: null as T.FramebufferTexture | null }, amount: { value: 0 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: "varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader: `uniform sampler2D frame; uniform float amount; varying vec2 at;
        void main(){
          vec2 out_=at-vec2(.5,.52);
          float edge=smoothstep(.2,.62,length(out_*vec2(1.,.82)));
          float grain=fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          vec3 c=vec3(0.);
          for(int i=0;i<8;i++)
            c+=texture2D(frame,at-out_*amount*edge*.09*(float(i)+grain)/8.).rgb;
          gl_FragColor=vec4(c/8.,smoothstep(0.,.12,edge)*step(.001,amount));
        }`,
    });
    return { size, geometry, material };
  }, []);
  useEffect(
    () => () => {
      kit.material.uniforms["frame"]!.value?.dispose();
      kit.material.dispose();
      kit.geometry.dispose();
    },
    [kit],
  );
  useFrame((_, dt) => {
    const v = ownVehicle();
    // From the cabin the edges are dashboard and pillars, which move along with the driver.
    const cabin = v && useVehicleInput.getState().cabinVehicleId === v.id && !bikeModel(v.model);
    const speed = v && !cabin ? (renderedVehicles.get(v.id)?.speed ?? 0) : 0;
    const on = useGameSettings.getState().motionBlur && !reducedMotion();
    amount.current += ((on ? windRush(speed) : 0) - amount.current) * (1 - Math.exp(-4 * dt));
    if (ref.current) ref.current.visible = amount.current > 0.02;
  });
  return (
    <mesh
      ref={ref}
      name="RideBlur"
      geometry={kit.geometry}
      material={kit.material}
      visible={false}
      frustumCulled={false}
      renderOrder={999}
      userData={{ ignoreCameraCollision: true }}
      onBeforeRender={(gl, _scene, view) => {
        const frame = kit.material.uniforms["frame"]!;
        // Reflections and photos draw at another size.
        if (view !== camera || gl.getRenderTarget()) {
          kit.material.uniforms["amount"]!.value = 0;
          kit.material.uniformsNeedUpdate = true;
          return;
        }
        kit.material.uniforms["amount"]!.value = amount.current;
        kit.material.uniformsNeedUpdate = true;
        gl.getDrawingBufferSize(kit.size);
        const { x, y } = kit.size;
        if (frame.value?.image.width !== x || frame.value.image.height !== y) {
          frame.value?.dispose();
          frame.value = new T.FramebufferTexture(x, y);
          frame.value.minFilter = frame.value.magFilter = T.LinearFilter;
        }
        gl.copyFramebufferToTexture(frame.value);
      }}
    />
  );
}
