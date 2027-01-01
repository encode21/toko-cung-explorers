import { malangX, malangZ } from "./model.ts";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { streetLevel } from "../time/lighting";
import { smoothRange } from "../time/model";
import { drawScene, photoLens } from "../photo/photo-lens";
import { lakeMirror, mirrorCamera } from "./mirror";

const vertexShader = "varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }";
const pass = (uniforms: Record<string, T.IUniform>, fragmentShader: string) =>
  new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: "varying vec2 at;\n" + fragmentShader,
      depthTest: false,
      depthWrite: false,
    }),
  );
const canvasCopy = (w: number, h: number) => {
  const copy = new T.FramebufferTexture(w, h);
  copy.minFilter = copy.magFilter = T.LinearFilter;
  return copy;
};

/**
 * Bloom, grade and the lake mirror. The sky, fog and mist shaders finish in display colours, so
 * this works on copies of the drawn canvas. A linear HDR target would change all of them.
 */
export function Lens() {
  const gl = useThree((s) => s.gl);
  const kit = useMemo(() => {
    const target = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    const strength = { value: 0 };
    const square = { value: 0 };
    const frame = { value: null as T.FramebufferTexture | null };
    const glow = [target(), target()] as const;
    return {
      strength,
      square,
      frame,
      glow,
      bright: pass(
        { frame, night: streetLevel, texel: { value: new T.Vector2() } },
        `uniform sampler2D frame; uniform vec2 texel; uniform float night;
        void main(){
          vec3 c=vec3(0.);
          for(int i=0;i<4;i++) c+=texture2D(frame,at+(vec2(i%2,i/2)*2.-1.)*texel).rgb*.25;
          float floor_=mix(.9,.6,night);
          gl_FragColor=vec4(c*smoothstep(floor_,floor_+.2,max(c.r,max(c.g,c.b))),1.);
        }`,
      ),
      blur: pass(
        { source: { value: null }, along: { value: new T.Vector2() } },
        `uniform sampler2D source; uniform vec2 along;
        void main(){
          vec3 c=texture2D(source,at).rgb*.227;
          c+=(texture2D(source,at+along*1.385).rgb+texture2D(source,at-along*1.385).rgb)*.316;
          c+=(texture2D(source,at+along*3.231).rgb+texture2D(source,at-along*3.231).rgb)*.0703;
          gl_FragColor=vec4(c,1.);
        }`,
      ),
      grade: pass(
        { frame, strength, square, night: streetLevel, glow: { value: glow[0].texture } },
        `uniform sampler2D frame,glow; uniform float strength,night,square;
        void main(){
          vec3 raw=texture2D(frame,at).rgb;
          vec3 light=texture2D(glow,at).rgb*mix(.16,1.1,night);
          vec3 c=1.-(1.-raw)*(1.-min(light,1.));
          // Cool shadows, warm highlights, slightly deeper contrast and darker corners.
          float l=dot(c,vec3(.2126,.7152,.0722));
          c*=mix(vec3(.95,1.,1.05),vec3(1.03,1.,.96),smoothstep(.1,.75,l));
          c=mix(c,c*c*(3.-2.*c),mix(.2,.08,night));
          c*=1.-.15*smoothstep(.42,.8,length(at-.5))*(1.-smoothstep(.8,.97,l));
          // Lift shaded foliage and retain the warm stone colour after the sun drops.
          c+=square*night*(1.-smoothstep(.31,.8,l))*c*vec3(.29,.2,.08);
          // Hide banding in the night sky.
          c+=(fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
          gl_FragColor=vec4(mix(raw,c,strength),1.);
        }`,
      ),
    };
  }, []);
  useEffect(() => {
    // Count every pass of a frame together, not only the last one.
    gl.info.autoReset = false;
    photoLens.hosted = true;
    return () => {
      photoLens.hosted = false;
      gl.info.autoReset = true;
      lakeMirror.amount.value = 0;
      lakeMirror.map.value?.dispose();
      lakeMirror.map.value = null;
      kit.frame.value?.dispose();
      kit.glow.forEach((t) => t.dispose());
      for (const q of [kit.bright, kit.blur, kit.grade]) {
        (q.material as T.Material).dispose();
        q.dispose();
      }
    };
  }, [gl, kit]);
  const size = useMemo(() => new T.Vector2(), []);
  useFrame(({ scene, camera }) => {
    gl.info.reset();
    const { tier, sharp } = useRenderBudget.getState();
    const { x, z } = camera.position;
    // Ease in after Cilandak and out before Bromo, where the frame is drawn directly.
    const strength =
      smoothRange(880, 1080, z) * (x < -7400 ? 1 - smoothRange(80, 320, Math.abs(z - 2180)) : 1);
    gl.getDrawingBufferSize(size);

    const reflect = tier === "HIGH" && sharp && mirrorCamera(camera as T.PerspectiveCamera);
    lakeMirror.amount.value = 0;
    if (reflect) {
      const w = size.x >> 1,
        h = size.y >> 1,
        ratio = gl.getPixelRatio();
      if (lakeMirror.map.value?.image.width !== w || lakeMirror.map.value.image.height !== h) {
        lakeMirror.map.value?.dispose();
        lakeMirror.map.value = canvasCopy(w, h);
      }
      const { autoUpdate } = gl.shadowMap;
      gl.shadowMap.autoUpdate = false;
      lakeMirror.mesh!.visible = false;
      gl.setViewport(0, 0, w / ratio, h / ratio);
      gl.render(scene, reflect);
      gl.copyFramebufferToTexture(lakeMirror.map.value!);
      gl.setViewport(0, 0, size.x / ratio, size.y / ratio);
      lakeMirror.mesh!.visible = true;
      gl.shadowMap.autoUpdate = autoUpdate;
      lakeMirror.amount.value = 1;
    }

    drawScene(gl, scene, camera);
    if (tier === "LOW" || !strength) return;
    const { frame, glow, bright, blur, grade } = kit;
    if (frame.value?.image.width !== size.x || frame.value.image.height !== size.y) {
      frame.value?.dispose();
      frame.value = canvasCopy(size.x, size.y);
      glow.forEach((t) => t.setSize(size.x >> 2, size.y >> 2));
    }
    gl.copyFramebufferToTexture(frame.value!);
    (bright.material as T.ShaderMaterial).uniforms["texel"]!.value.set(1 / size.x, 1 / size.y);
    gl.setRenderTarget(glow[0]);
    bright.render(gl);
    const { source, along } = (blur.material as T.ShaderMaterial).uniforms;
    for (const step of [1, 2.6]) {
      source!.value = glow[0].texture;
      along!.value.set(step / glow[0].width, 0);
      gl.setRenderTarget(glow[1]);
      blur.render(gl);
      source!.value = glow[1].texture;
      along!.value.set(0, step / glow[0].height);
      gl.setRenderTarget(glow[0]);
      blur.render(gl);
    }
    gl.setRenderTarget(null);
    kit.square.value = 1 - smoothRange(85, 165, Math.hypot(x - malangX, z - malangZ));
    kit.strength.value = strength;
    grade.render(gl);
  }, 1);
  return null;
}
