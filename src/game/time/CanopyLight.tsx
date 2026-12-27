/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, type Group, PlaneGeometry, ShaderMaterial } from "three";
import { CulledOutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { rainLevel, sceneLighting, streetLevel } from "./lighting";
import { windTime } from "./atmosphere";
import { reducedMotion } from "../vehicles/visual";

// One billboard per tree, reused as a shaft of sunlight or a firefly.
const plane = new PlaneGeometry(1, 1);
const material = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  uniforms: {
    time: windTime,
    night: streetLevel,
    rain: rainLevel,
    lightDir: { value: sceneLighting.direction },
  },
  vertexShader: `
    uniform float time,night,rain;
    uniform vec3 lightDir;
    varying vec2 at;
    varying vec3 tint;
    void main(){
      vec3 p=instanceMatrix[3].xyz;
      float seed=fract(dot(p.xz,vec2(.435,.683)));
      float dist=length(cameraPosition-p);
      float fade=(1.-smoothstep(18.,39.,dist))*smoothstep(1.,4.,dist)*(1.-rain);
      at=uv*2.-1.;
      vec4 mv;
      if(night>.45){
        float t=time*(.6+seed)+seed*68.;
        p+=vec3(1.75*cos(t*.67),1.27+.58*sin(t*.87),1.84*sin(t*.58));
        mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=position.xy*(.31+.008*dist);
        tint=vec3(1.,.92,.34)*fade*night*(.64+.36*cos(t*1.6));
      }else{
        p.y+=.18+uv.y*5.7;
        p.xz-=lightDir.xz*(1.-uv.y)*4.6;
        mv=modelViewMatrix*vec4(p,1.);
        mv.x+=position.x*(2.76-uv.y*1.49);
        tint=vec3(1.,.83,.48)*fade*smoothstep(.03,.36,lightDir.y)*(.034+.054*seed);
      }
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader: `
    uniform float night;
    varying vec2 at;
    varying vec3 tint;
    void main(){
      float a=max(0.,1.-dot(at,at));
      gl_FragColor=vec4(tint*a*a*(night>.45?.21+1.45*pow(a,22.):1.),1.);
    }`,
});

export function CanopyLight({ trees }: { trees: OutdoorPart[] }) {
  const root = useRef<Group>(null);
  useFrame(() => {
    if (root.current)
      root.current.visible =
        rainLevel.value < 0.83 && (sceneLighting.street < 0.45 || !reducedMotion());
  });
  return (
    <group ref={root} userData={{ ignoreCameraCollision: true }}>
      <CulledOutdoorBatch
        items={trees}
        geometry={plane}
        material={material}
        cell={32}
        shadows={false}
      />
    </group>
  );
}
