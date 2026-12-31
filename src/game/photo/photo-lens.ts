import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

export const photoLens = {
  /** Metres to the subject. 0 focuses on whatever is in the middle of the frame. */
  focus: 0,
  /** The touring road owns its render pass, so it draws the photo lens itself. */
  hosted: false,
  draw: null as ((scene: T.Scene, camera: T.PerspectiveCamera) => void) | null,
};
export function drawScene(gl: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
  if (photoLens.draw) photoLens.draw(scene, camera as T.PerspectiveCamera);
  else gl.render(scene, camera);
}

const quad = (uniforms: Record<string, T.IUniform>, fragmentShader: string) =>
  new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      vertexShader: "varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader:
        `varying vec2 at;
        uniform sampler2D depth, sharpness;
        uniform vec2 range;
        uniform float zoom;
        float away(vec2 p){
          return range.x*range.y/(range.y-texture2D(depth,p).r*(range.y-range.x));
        }
        // Blur radius as a share of the frame height. Only the background softens, starting a
        // little behind the subject, so faces, hands and friends alongside stay clear.
        float soft(vec2 p){
          float focus=texture2D(sharpness,vec2(.5)).r;
          return clamp(.04*zoom*(focus/1.2-1./away(p)),0.,.02);
        }\n` + fragmentShader,
      depthTest: false,
      depthWrite: false,
    }),
  );

/** Soft background for the phone camera. Exists only while the camera is open. */
export function createPhotoLens(gl: T.WebGLRenderer) {
  const frame = new T.WebGLRenderTarget(1, 1, {
    samples: gl.getContextAttributes()?.antialias ? 4 : 0,
    depthTexture: new T.DepthTexture(1, 1),
  });
  // The sky and mist shaders finish in display colours. Draw exactly as on the canvas: three
  // applies its output transform to XR targets, and RGBA8 stops a second sRGB encode.
  (frame as T.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  frame.texture.colorSpace = T.SRGBColorSpace;
  frame.texture.internalFormat = "RGBA8";
  const blurred = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const pixel = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: T.HalfFloatType });
  let near = pixel(),
    last = pixel(),
    started = false;
  const shared = {
    depth: { value: frame.depthTexture },
    sharpness: { value: near.texture },
    range: { value: new T.Vector2() },
    zoom: { value: 1 },
    picture: { value: frame.texture },
    background: { value: blurred.texture },
    subject: { value: 0 },
    ease: { value: 1 },
    size: { value: new T.Vector2() },
  };
  const focus = quad(
    shared,
    `uniform float subject, ease;
    void main(){
      float sum=1./away(vec2(.5));
      for(int i=0;i<4;i++) sum+=1./away(vec2(.5)+(vec2(i%2,i/2)*2.-1.)*.02);
      float wanted=subject>0.?1./subject:sum/5.;
      gl_FragColor=vec4(mix(texture2D(sharpness,vec2(.5)).r,wanted,ease));
    }`,
  );
  const blur = quad(
    shared,
    `uniform sampler2D picture; uniform vec2 size;
    void main(){
      float r=max(soft(at),2./size.y);
      vec3 sum=vec3(0.); float weight=0.;
      for(int i=0;i<32;i++){
        float a=float(i)*2.399963;
        vec2 p=at+vec2(cos(a)*size.y/size.x,sin(a))*r*sqrt((float(i)+.5)/32.);
        // Leave the subject out, otherwise it glows into the background.
        float w=smoothstep(0.,1.5/size.y,soft(p));
        sum+=texture2D(picture,p).rgb*w; weight+=w;
      }
      gl_FragColor=vec4(weight>.01?sum/weight:texture2D(picture,at).rgb,1.);
    }`,
  );
  const join = quad(
    shared,
    `uniform sampler2D picture, background; uniform vec2 size;
    void main(){
      vec3 c=mix(texture2D(picture,at).rgb,texture2D(background,at).rgb,
        smoothstep(.5,2.,soft(at)*size.y));
      gl_FragColor=vec4(c,1.);
    }`,
  );
  const size = shared.size.value;
  return {
    draw(scene: T.Scene, camera: T.PerspectiveCamera) {
      gl.getDrawingBufferSize(size);
      frame.setSize(size.x, size.y);
      blurred.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
      gl.setRenderTarget(frame);
      gl.render(scene, camera);

      shared.range.value.set(camera.near, camera.far);
      shared.zoom.value = camera.zoom;
      shared.subject.value = photoLens.focus;
      shared.ease.value = started ? 0.18 : 1;
      started = true;
      [near, last] = [last, near];
      shared.sharpness.value = last.texture;
      gl.setRenderTarget(near);
      focus.render(gl);
      shared.sharpness.value = near.texture;
      gl.setRenderTarget(blurred);
      blur.render(gl);
      gl.setRenderTarget(null);
      join.render(gl);
    },
    dispose() {
      frame.depthTexture?.dispose();
      for (const target of [frame, blurred, near, last]) target.dispose();
      for (const pass of [focus, blur, join]) {
        pass.material.dispose();
        pass.dispose();
      }
    },
  };
}
