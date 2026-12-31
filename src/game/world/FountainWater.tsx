/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector4, type Mesh, type Scene, type ShaderMaterial } from "three";
import { sceneLighting } from "../time/lighting";
import { windTime } from "../time/atmosphere";
import { renderedVehicles } from "../vehicles/runtime";
import { drawGroundMirror, groundMirror } from "../weather/ground-mirror";
import { puddleLevel } from "../weather/store";
import { HI, hiDistance } from "./bundaran-hi";

// Ripple the reflected skyline, fountain jets and monument in the pool's own
// coordinates. The High tier mixes in the real reflection.
export function FountainWater() {
  const material = useRef<ShaderMaterial>(null);
  const mesh = useRef<Mesh>(null);
  const main = useThree((s) => s.camera);
  const uniforms = useMemo(
    () => ({
      t: windTime,
      night: { value: 0 },
      sun: { value: sceneLighting.direction },
      car: { value: new Vector4(100, 100, 0, 1) },
      mirrored: { value: 0 },
    }),
    [],
  );
  useFrame(({ camera }) => {
    if (!material.current || hiDistance(camera.position.x, camera.position.z) > 100) return;
    material.current.uniforms["night"]!.value = sceneLighting.street;
    material.current.uniforms["t"]!.value = windTime.value;
    const car = uniforms.car.value;
    car.x = 100;
    let closest = HI.island + 1;
    for (const p of renderedVehicles.values()) {
      const d = hiDistance(p.x, p.z);
      if (d >= closest) continue;
      closest = d;
      car.set(p.x - HI.x, p.z - HI.z, Math.sin(p.yaw), Math.cos(p.yaw));
    }
  });
  return (
    <mesh
      ref={mesh}
      rotation-x={-Math.PI / 2}
      position-y={HI.surface}
      onBeforeRender={(gl, scene, camera) => {
        if (!material.current) return;
        // React Three Fiber copies the uniforms, so share the live reflection again.
        Object.assign(material.current.uniforms, {
          mirrorMap: groundMirror.map,
          mirrorAt: groundMirror.at,
        });
        if (camera !== main) return;
        // After rain the puddles on the road around the pool take the reflection.
        const near = 65 - hiDistance(camera.position.x, camera.position.z);
        const mirrored = material.current.uniforms["mirrored"]!;
        const reflects =
          near > 0 &&
          puddleLevel() < 0.01 &&
          drawGroundMirror(gl, scene as Scene, camera, mesh.current!, HI.surface);
        mirrored.value = reflects ? Math.min(1, near / 10, mirrored.value + 0.03) : 0;
      }}
    >
      <ringGeometry args={[2.84, HI.pool, 80]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={`
        varying vec2 point;
        varying vec3 eye,spot;
        void main(){
          point=vec2(position.x,-position.y);
          vec4 world=modelMatrix*vec4(position,1.);
          eye=cameraPosition-world.xyz;
          spot=world.xyz;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`}
        fragmentShader={`
        uniform float t,night;
        uniform vec3 sun;
        uniform vec4 car;
        uniform sampler2D mirrorMap;
        uniform mat4 mirrorAt;
        uniform float mirrored;
        varying vec2 point;
        varying vec3 eye,spot;
        void main(){
          float radius=length(point);
          vec2 delta=point-car.xy;
          float d=length(delta);
          float wake=sin(17.*d-t*6.)*(1.-smoothstep(1.,4.,d));
          float wave=.44*sin(13.*point.x+21.*point.y+t*2.)
                    +.32*sin(radius*32.-t*3.2)+.24*cos(18.*point.x-7.*point.y-t*1.8)+wake;
          vec3 view=normalize(eye);
          vec2 ray=-view.xz+vec2(.017,.014)*wave;
          float azimuth=atan(ray.x,ray.y);
          float band=azimuth*12.;
          float windowLight=step(.45,fract(sin(floor(band))*134.7));
          float glint=smoothstep(.33,.97,sin(band*6.283))*(.35+.65*windowLight);
          vec3 water=mix(vec3(.016,.234,.31),vec3(.004,.046,.096),night);
          water+=mix(vec3(.17,.24,.28),vec3(.008,.036,.085),night)*(.58+.37*wave);
          water+=vec3(.53,.27,.115)*glint*night*(.29+.21*wave);
          float jet=cos(atan(point.y,point.x)*32.+wave*.55);
          float foam=1.-smoothstep(.04,.29,abs(radius-5.05+wave*.12));
          water+=vec3(.09,.23,.26)*foam*(.55+.45*jet)*(.7+.44*wave);
          water+=vec3(.012,.21,.42)*(.14+.8*smoothstep(.72,1.,jet))*night*smoothstep(4.,8.,radius);
          // A pair of pillars and their reversed image, plus a sunward light source.
          vec2 q=point+ray*clamp(-dot(point,ray)/max(.03,dot(ray,ray)),0.,13.);
          float pillars=1.-smoothstep(.42,.68,length(vec2(abs(q.x)-1.41,q.y)));
          vec2 shade=point+sun.xz*clamp(-dot(point,sun.xz)/max(.01,dot(sun.xz,sun.xz)),0.,12.);
          float shadow=1.-smoothstep(.62,1.1,length(vec2(abs(shade.x)-1.41,shade.y)));
          water*=1.-.64*max(pillars,shadow*(1.-night));
          water*=.46+.54*smoothstep(2.9,3.55,radius)*(1.-smoothstep(8.34,8.94,radius));
          if(d<5.){
            vec2 side=vec2(car.w,-car.z);
            vec2 local=vec2(dot(delta,side),dot(delta,car.zw));
            vec2 image=local+vec2(dot(ray,side),dot(ray,car.zw))*1.38+wave*.09;
            float body=length(max(abs(image)-vec2(.72,1.46),0.));
            float contact=length(max(abs(local)-vec2(.84,1.62),0.));
            water=mix(water,vec3(.009,.019,.036),.86*(1.-smoothstep(.22,.65,body)));
            water*=.25+.75*smoothstep(.1,1.08,contact);
            water+=vec3(.16,.37,.42)*max(wake,0.)*smoothstep(.1,.45,contact);
          }
          gl_FragColor=vec4(water,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // The reflection is already in display colours.
          vec4 mirror=mirrorAt*vec4(spot,1.);
          vec3 seen=texture2D(mirrorMap,mirror.xy/mirror.w+vec2(.006,.009)*wave).rgb;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,seen,mirrored*mix(.3,.85,pow(1.-view.y,2.)));
        }`}
      />
    </mesh>
  );
}
