/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { windTime } from "../time/atmosphere";
import { sceneLighting } from "../time/lighting";
import { reducedMotion } from "../vehicles/visual";
import { drawGroundMirror, freeGroundMirror, groundMirror } from "./ground-mirror";
import { FLOOD_VISIBLE_AT } from "./flood-surface";
import { currentWeather, puddleLevel } from "./store";

const vertexShader = `varying vec3 spot; varying vec2 inside;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    spot=world.xyz; inside=uv*2.-1.;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
const fragmentShader = `varying vec3 spot; varying vec2 inside;
  uniform float level,rain,time,mirrored,round;
  uniform vec3 horizon,top;
  uniform sampler2D map; uniform mat4 at;
  float hash(vec2 p){vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  // One raindrop ring per cell, restarting at its own moment.
  vec2 drop(vec2 p,float turn){
    vec2 cell=floor(p),q=fract(p)-.5;
    float seed=hash(cell+turn), age=fract(time*1.1+seed);
    q-=(vec2(hash(cell+3.1),hash(cell+7.7))-.5)*.4;
    float d=length(q), ring=sin((d-age*.42)*60.)*(1.-smoothstep(.0,.06,abs(d-age*.42)));
    return q/max(d,.01)*ring*(1.-age)*step(seed,rain);
  }
  void main(){
    vec3 view=cameraPosition-spot;
    float away=length(view);
    float reach=1.-smoothstep(38.,55.,away);
    // The same low spots that darken first in the wet asphalt.
    float basin=noise(spot.xz*vec2(.43,.63))+.1*noise(spot.xz*5.);
    basin=mix(basin,.85-.75*dot(inside,inside)+.45*(noise(spot.xz*.9)-.5),round);
    float line=mix(1.,.68-.28*round,level);
    float water=smoothstep(line,line+.05,basin)*reach*step(.01,level);
    if(water<.01) discard;
    vec2 ripple=(drop(spot.xz*2.6,0.)+drop(spot.xz*3.7+4.,9.))*.022*(1.-smoothstep(8.,22.,away));
    ripple+=.0016*vec2(sin(spot.x*7.+time*1.7),cos(spot.z*8.+time*1.4));
    float grazing=pow(1.-max(0.,view.y/away),2.);
    gl_FragColor=vec4(mix(top,horizon,grazing)*(.9+6.*(ripple.x+ripple.y)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // The reflection is already in display colours.
    vec4 q=at*vec4(spot,1.);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(map,q.xy/q.w+ripple).rgb*.92,mirrored);
    gl_FragColor.a=water*mix(.42,.9,grazing);
  }`;

export type Puddle = {
  geometry: T.BufferGeometry;
  position: [number, number, number];
  /** A lone pool that thins out from its middle, rather than wet patches along a road. */
  round?: boolean;
};
/** Rain puddles. Only the nearest one draws a real reflection, the others show the sky. */
export function Puddles({ puddles, floods }: { puddles: Puddle[]; floods?: boolean }) {
  const main = useThree((s) => s.camera);
  const group = useRef<T.Group>(null);
  const shared = useMemo(
    () => ({ level: { value: 0 }, rain: { value: 0 }, nearest: { value: -1 } }),
    [],
  );
  const materials = useMemo(
    () =>
      puddles.map(
        ({ round }) =>
          new T.ShaderMaterial({
            uniforms: {
              level: shared.level,
              rain: shared.rain,
              time: windTime,
              mirrored: { value: 0 },
              round: { value: round ? 1 : 0 },
              horizon: { value: sceneLighting.horizon },
              top: { value: sceneLighting.top },
              map: groundMirror.map,
              at: groundMirror.at,
            },
            vertexShader,
            fragmentShader,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -2,
          }),
      ),
    [puddles, shared],
  );
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  useEffect(() => freeGroundMirror, []);
  useFrame(({ camera }) => {
    const { rain, flood } = currentWeather();
    shared.rain.value = reducedMotion() ? 0 : rain;
    shared.level.value = puddleLevel();
    if (!group.current) return;
    group.current.visible = shared.level.value > 0.01 && !(floods && flood > FLOOD_VISIBLE_AT);
    let best = Infinity;
    puddles.forEach(({ geometry, position: [x, , z] }, i) => {
      const d = Math.hypot(camera.position.x - x, camera.position.z - z);
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      group.current!.children[i]!.visible = d < geometry.boundingSphere!.radius + 55;
      if (d < best) {
        best = d;
        shared.nearest.value = i;
      }
    });
  });
  return (
    <group ref={group} visible={false} name="Puddles">
      {puddles.map(({ geometry, position }, i) => (
        <mesh
          key={i}
          geometry={geometry}
          material={materials[i]!}
          position={position}
          onBeforeRender={(gl, scene, camera) => {
            if (camera !== main) return;
            materials[i]!.uniforms["mirrored"]!.value =
              shared.nearest.value === i &&
              drawGroundMirror(gl, scene as T.Scene, camera, group.current!, position[1])
                ? 1
                : 0;
          }}
        />
      ))}
    </group>
  );
}
