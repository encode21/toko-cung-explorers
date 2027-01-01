/** @jsxImportSource @/game/jsx */
import { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { LOW_QUALITY } from "../engine/quality";
import { useGame } from "@/state/game-store";
import { cloudNoise } from "../time/cloud-noise";
import * as T from "three";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { valleyLevel, valleyNoise, morning, windTime } from "../time/atmosphere";
import { rainLevel, sceneLighting, streetLevel } from "../time/lighting";
import { highland, lowSun, valleyMap, weatherVeil } from "./atmosphere";
import { lots } from "./estate";
import { biome, pointAt, segments } from "./model";

const plane = new T.PlaneGeometry(1, 1);
// Camera-facing wisps anchored to real bends and kitchens. The normal depth
// test lets hills, trunks and passing vehicles cut into the illuminated mist.
const origin = { value: new T.Vector3() };
const haze = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    origin,
    morning,
    time: windTime,
    night: streetLevel,
    rain: rainLevel,
    highland,
    lowSun,
    sunDir: { value: sceneLighting.direction },
  },
  vertexShader: `
    uniform float time, night, rain, highland, lowSun, morning;
    uniform vec3 sunDir,origin;
    varying vec2 at, drift;
    varying vec4 tint;
    void main(){
      vec3 p=instanceMatrix[3].xyz;
      float seed=fract(dot(p.xz,vec2(.437,.683)));
      vec2 size=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
      at=uv*2.-1.;
      drift=vec2(seed*14.-time*.055,time*.023);
      float d=distance(cameraPosition,p);
      float sun=max(0.,dot(normalize(p-cameraPosition),sunDir));
      float back=lowSun*pow(sun,4.);
      vec3 color=mix(vec3(.78,.84,.91),vec3(1.,.92,.77),lowSun);
      color=mix(color,vec3(.29,.44,.65),night);
      float amount;
      if(size.x<8.){
        float life=fract(time*.155+instanceMatrix[2].z+seed);
        p+=vec3(life*life*3.6,life*6.,.53*sin(life*8.+seed*6.));
        size*=.42+life*1.87;
        amount=sin(life*3.14159)*.44*(1.-smoothstep(75.,160.,d))*(1.-rain*.66);
        color+=vec3(.17,.06,.01)*night;
      }else{
        p.x+=sin(time*.065+seed*32.)*5.;
        p.y+=sin(time*.08+seed*14.)*.66;
        amount=highland*(1.-.94*morning)*(.12+.3*lowSun+.23*back+.15*rain+.13*night);
        float separation=distance(p.xz,origin.xz);
        amount*=smoothstep(25.,56.,separation)*(1.-smoothstep(138.,242.,separation));
        amount*=1.-smoothstep(5.,14.,cameraPosition.y-origin.y)*.82;
      }
      tint=vec4(color,amount);
      vec4 center=viewMatrix*vec4(p,1.);
      center.xy+=position.xy*size;
      gl_Position=projectionMatrix*center;
    }`,
  fragmentShader: `
    varying vec2 at, drift;
    varying vec4 tint;
    void main(){
      float f=max(0.,1.-dot(at,at));
      vec2 p=at*vec2(7.,3.)+drift;
      float curl=sin(1.6*p.x+sin(4.*p.y))+sin(3.4*p.x-2.1*p.y+cos(p.x));
      gl_FragColor=vec4(tint.rgb,tint.a*f*f*(.82+.15*curl));
    }`,
});

export function Haze({ x, z }: { x: number; z: number }) {
  const items = useMemo(() => {
    const clouds: OutdoorPart[] = [];
    for (const s of segments) {
      if (s.i % 5 || Math.hypot(x - s.a[0], z - s.a[2]) > 285) continue;
      const forest = biome(s) === "forest";
      const p = pointAt(s, (s.i % 2 ? 1 : -1) * (forest ? 10 : 23 + 15 * Math.sin(s.i)));
      p[1] += forest ? 3 : 1 + 3 * Math.cos(s.i);
      clouds.push({ p, s: [forest ? 50 : 84, forest ? 16 : 21, 1], color: "#ffffff" });
    }
    for (const {
      kind,
      p: [a, b, c],
      yaw,
    } of lots) {
      if (
        (kind !== "Warung" && kind !== "Kedai" && kind !== "Teh") ||
        Math.hypot(a - x, c - z) > 202
      )
        continue;
      const y = b + (kind === "Kedai" ? 7.5 : 4.4);
      for (let j = 0; j < 6; j++)
        clouds.push({
          p: [a - 2.6 * Math.sin(yaw), y, c - 2.6 * Math.cos(yaw)],
          s: [2.5, 3.4, 1 + j / 6],
          color: "#ffffff",
        });
    }
    return clouds;
  }, [x, z]);
  return items.length ? (
    <group name="TouringHaze" userData={{ ignoreCameraCollision: true }}>
      {!LOW_QUALITY && <Inversion />}
      <OutdoorBatch items={items} geometry={plane} material={haze} shadows={false} />
    </group>
  ) : null;
}

// Integrate the existing directional shadow map along the view ray. Gaps in
// the canopy let shafts through. No scene copy or extra shadow pass.
const shafts = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  lights: true,
  uniforms: {
    ...T.UniformsUtils.clone(T.UniformsLib.lights),
    lowSun,
    morning,
    sunDir: { value: sceneLighting.direction },
  },
  vertexShader: `
    varying vec3 ray;
    void main(){
      vec3 p=vec3(position.xy*2./vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.);
      ray=p*mat3(viewMatrix);
      gl_Position=projectionMatrix*vec4(p*7.,1.);
    }`,
  fragmentShader: `
    varying vec3 ray;
    uniform vec3 sunDir;
    uniform float lowSun,morning;
    #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
      uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
      uniform highp sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
    #endif
    void main(){
      vec3 dir=normalize(ray);
      float sun=max(0.,dot(dir,sunDir));
      float light=.47;
      #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec3 start=(directionalShadowMatrix[0]*vec4(cameraPosition,1.)).xyz;
        vec3 stepRay=(directionalShadowMatrix[0]*vec4(dir*1.65,0.)).xyz;
        light=0.;
        for(int i=0;i<10;i++){
          vec3 q=start+(float(i)+2.+jitter)*stepRay;
          light+=.1*texture(directionalShadowMap[0],q);
        }
      #endif
      float mist=lowSun*(1.-.44*morning)*smoothstep(-.23,.01,dir.y)*(1.-smoothstep(.25,.7,dir.y));
      float glow=(.125+.25*pow(sun,3.)+.29*pow(sun,30.))*light;
      gl_FragColor=vec4(1.,.925,.818,mist*(.035+glow)*(1.-smoothstep(.992,.999,sun)));
    }`,
});

function Inversion() {
  // The distant weather veil only fills in outside a clear sunrise. In the
  // morning the terrain and leaves sample the fixed basin map directly.
  const deck = useRef<T.Group>(null);
  const light = useRef<T.Mesh>(null);
  const noise = useMemo(cloudNoise, []);
  const levels = useMemo(valleyMap, []);
  useEffect(() => {
    valleyLevel.value = levels;
    valleyNoise.value = noise;
    return () => {
      valleyLevel.value = null;
      valleyNoise.value = null;
      levels.dispose();
      noise.dispose();
    };
  }, [levels, noise]);
  const uniforms = useMemo(
    () => ({
      origin,
      weatherVeil,
      noise: { value: noise },
      time: windTime,
      highland,
      lowSun,
      night: streetLevel,
      sunDir: { value: sceneLighting.direction },
    }),
    [noise],
  );
  useFrame(() => {
    const [x, y, z] = useGame.getState().playerPos;
    origin.value.set(x, y, z);
    if (deck.current) {
      deck.current.visible = highland.value > 0.01 && weatherVeil.value > 0.001;
      deck.current.position.set(x, y - 2, z);
    }
    if (light.current) light.current.visible = lowSun.value > 0.02;
  });
  return (
    <>
      <mesh
        ref={light}
        geometry={plane}
        material={shafts}
        frustumCulled={false}
        renderOrder={3}
        dispose={null}
      />
      <group ref={deck}>
        {[138, 72].map((radius) => (
          <mesh key={radius}>
            <cylinderGeometry args={[radius, radius, 110, 48, 1, true]} />
            <shaderMaterial
              transparent
              depthWrite={false}
              side={T.BackSide}
              uniforms={uniforms}
              vertexShader={`
            varying vec3 world;
            void main(){
              world=(modelMatrix*vec4(position,1.)).xyz;
              gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
            }`}
              fragmentShader={`
            uniform float time, highland,lowSun,night;
            uniform vec3 sunDir,origin;
            uniform float weatherVeil;
            uniform sampler2D noise;
            varying vec3 world;
            void main(){
              vec3 v=world-cameraPosition;
              float dist=length(world.xz-origin.xz);
              float h=world.y-origin.y;
              vec2 p=(world.xz+vec2(time*.65,h*2.9+time*.29))/41.;
              float n=texture2D(noise,p/256.).r*.49+texture2D(noise,p*2.64/256.).r*.28+
                      texture2D(noise,p*6.8/256.).r*.16+texture2D(noise,p*15.7/256.).r*.07;
              float sun=pow(max(0.,dot(normalize(v),sunDir)),4.);
              float depth=clamp((dist-68.)/69.,0.,1.);
              float amount=(.27+.59*depth)*smoothstep(-49.,-24.,h);
              amount*=1.-smoothstep(-.5,17.+depth*11.,h-(n-.5)*16.);
              vec3 tint=mix(vec3(.81,.875,.94),vec3(1.,.96,.91),lowSun);
              tint=mix(tint,vec3(.31,.44,.64),night)*(.79+.34*n+.09*sun*lowSun);
              gl_FragColor=vec4(tint,amount*weatherVeil*(.16*highland+.98*lowSun+.37*night));
            }`}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}
