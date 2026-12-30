/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { Environment } from "@react-three/drei";
import { BackSide, Color, Vector3 } from "three";

/** Late afternoon. Low enough for long shadows, high enough to keep the streets lit. */
export const SUN = new Vector3(52, 46, -28).normalize();
type Air = { top: string; low: string; sun: string; bounce: string; fog: [number, number] };
export const dusk: Record<string, Air> = {
  cawang: { top: "#3f6d9e", low: "#e3c4a2", sun: "#ffd3a0", bounce: "#a89c90", fog: [34, 125] },
  downtown: { top: "#44709f", low: "#e6c6a6", sun: "#ffd2a0", bounce: "#a79d95", fog: [48, 165] },
  redrock: { top: "#4a74a0", low: "#efc295", sun: "#ffc98d", bounce: "#c58d66", fog: [55, 170] },
  crackdown: { top: "#54748f", low: "#dcc3a4", sun: "#ffd4a4", bounce: "#9c958a", fog: [40, 150] },
  nusantara: { top: "#3f7fae", low: "#eacfa8", sun: "#ffd9a8", bounce: "#9db59c", fog: [55, 175] },
  // Indoors: daylight only falls through the glass in the ceiling, so the walls give more back.
  burninghall: {
    top: "#6f8fb0",
    low: "#f1dcbc",
    sun: "#ffe0b4",
    bounce: "#c4a283",
    fog: [60, 180],
  },
  oldtown: { top: "#5d6f86", low: "#e8bf8c", sun: "#ffc484", bounce: "#b0957a", fog: [45, 150] },
  luxville: { top: "#5b82ae", low: "#f0d9b8", sun: "#ffd7a4", bounce: "#c9ab86", fog: [60, 190] },
};

function Dome({ air, disc }: { air: Air; disc: number }) {
  const uniforms = useMemo(
    () => ({
      top: { value: new Color(air.top) },
      low: { value: new Color(air.low) },
      glow: { value: new Color(air.sun) },
      sun: { value: SUN },
      disc: { value: disc },
    }),
    [air, disc],
  );
  return (
    // Last of the solid things, so only the open sky pays for its clouds.
    <mesh frustumCulled={false} renderOrder={1}>
      <sphereGeometry args={[1, 24, 12]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
      varying vec3 dir;
      void main(){dir=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}
    `}
        fragmentShader={
          /* glsl */ `
      varying vec3 dir;
      uniform vec3 top, low, glow, sun;
      uniform float disc;
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float n(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(dir);
        float t=clamp(d.y,0.,1.), near=max(dot(d,sun),0.);
        vec3 sky=mix(low,top,pow(t,.42));
        sky+=glow*(.35*pow(near,6.)+.5*pow(near,48.));
        vec2 p=3.2*d.xz/(t+.16);
        float a=.58,cloud=0.;
        for(int i=0;i<5;i++){cloud+=a*n(p);p=mat2(1.7,1.24,-1.24,1.7)*p;a*=.48;}
        // Clouds catch the sun on one side and stay blue grey on the other.
        vec3 lit=mix(vec3(.5,.53,.6),glow*1.25,.3+.5*pow(near,1.5)+.2*cloud);
        sky=mix(sky,lit*(.45+.7*cloud),smoothstep(.6,.92,cloud)*smoothstep(0.,.2,t)*.85);
        sky+=glow*disc*smoothstep(.9994,.9998,near);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
        }
      />
    </mesh>
  );
}

/** Sky, haze and light of a gun map. */
export function Dusk({ field, reach, low }: { field: string; reach: number; low: boolean }) {
  const air = dusk[field] ?? dusk["cawang"]!;
  const haze = useMemo(() => new Color(air.low).multiplyScalar(0.86), [air]);
  return (
    <>
      <color attach="background" args={[haze]} />
      <fog attach="fog" args={[haze, ...air.fog]} />
      <Dome air={air} disc={9} />
      {!low && (
        <Environment frames={1} resolution={128} environmentIntensity={0.62}>
          <Dome air={air} disc={0} />
        </Environment>
      )}
      <hemisphereLight args={["#dbe6f5", air.bounce, low ? 1.55 : 0.85]} />
      <directionalLight
        castShadow
        shadow-mapSize={field ? [2048, 2048] : [1536, 1536]}
        shadow-camera-near={0.5}
        shadow-camera-far={190}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        position={[SUN.x * 92, SUN.y * 92, SUN.z * 92]}
        intensity={3.7}
        color={air.sun}
      />
      <directionalLight position={[-7, 6, 8]} color="#a9c8f0" intensity={0.5} />
    </>
  );
}
