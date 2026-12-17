import { ShaderMaterial } from "three";

export interface GroundContact {
  x: number;
  y: number;
  z: number;
  width: number;
  length: number;
  yaw: number;
}
/** Visual anchors only: never physics, camera blockers or interaction targets. */
export const groundContacts = new Map<string, GroundContact[]>();

export const contactShadowMaterial = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `varying vec2 shadowUV;void main(){shadowUV=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 shadowUV;void main(){vec2 d=abs(shadowUV-.5)*2.;float r=length(d*d);float a=(1.-smoothstep(.11,1.,r))*.34;gl_FragColor=vec4(.026,.04,.065,a);}`,
});
