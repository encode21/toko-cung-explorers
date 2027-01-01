/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { windTime } from "../time/atmosphere";
import { sceneLighting } from "../time/lighting";
import { reducedMotion } from "../vehicles/visual";
import { drawGroundMirror, freeGroundMirror, groundMirror } from "./ground-mirror";
import { FLOOD_VISIBLE_AT } from "./flood-surface";
import { roadBasinGlsl, standing, type Pool } from "./standing-water";
import { currentWeather, puddleLevel } from "./store";

const vertexShader = `varying vec3 spot; varying vec2 inside;
  #ifdef ROAD
  attribute vec3 road; varying vec3 bed;
  #endif
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    spot=world.xyz; inside=uv*2.-1.;
    #ifdef ROAD
    bed=road; inside=uv;
    #endif
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
const fragmentShader = `varying vec3 spot; varying vec2 inside;
  #ifdef ROAD
  varying vec3 bed;
  #endif
  uniform float level,rain,time,mirrored,round;
  uniform vec3 horizon,top;
  uniform sampler2D map; uniform mat4 at;
  float hash(vec2 p){vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  ${roadBasinGlsl}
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
    basin=mix(basin,.85-.75*dot(inside,inside)+.55*(noise(spot.xz*.9)-.5)+.5*(noise(spot.xz*2.3)-.5)+.12*(noise(spot.xz*9.)-.5),round);
    float line=mix(1.,.68-.28*round,level);
    #ifdef ROAD
    basin=roadBasin(inside,bed.x,bed.y,bed.z);
    line=1.02-.37*level;
    #endif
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

const ahead = new T.Vector3();
export type Puddle = Pool & {
  geometry: T.BufferGeometry;
  /** A lone pool that thins out from its middle, or a strip of asphalt with ruts (`roadWater`). */
  kind?: "round" | "road";
  /** Shows the sky only, where the scene is too heavy to draw twice. */
  sky?: boolean;
};
/** Rain puddles. One picture is drawn for the nearest, and shared by pools at the same height. */
export function Puddles({ puddles, floods }: { puddles: Puddle[]; floods?: boolean }) {
  const main = useThree((s) => s.camera);
  const group = useRef<T.Group>(null);
  const nearest = useRef<Puddle>(undefined);
  /** Whether this frame has its picture. Undefined until the first pool in view is drawn. */
  const drawn = useRef<boolean>(undefined);
  // Only pools near the camera exist as meshes. A whole city has hundreds.
  const [near, show] = useState<Puddle[]>([]);
  const scan = useRef(-Infinity);
  const { level, rain, pools } = useMemo(() => {
    const level = { value: 0 },
      rain = { value: 0 };
    const water = (round: number, road = false) =>
      new T.ShaderMaterial({
        defines: road ? { ROAD: 1 } : {},
        uniforms: {
          level,
          rain,
          time: windTime,
          mirrored: { value: 0 },
          round: { value: round },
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
      });
    return { level, rain, pools: { none: water(0), round: water(1), road: water(0, true) } };
  }, []);
  useEffect(() => () => Object.values(pools).forEach((m) => m.dispose()), [pools]);
  useEffect(
    () => () => {
      freeGroundMirror();
      standing.pools = [];
    },
    [],
  );
  useFrame(({ camera, clock }) => {
    const weather = currentWeather();
    rain.value = reducedMotion() ? 0 : weather.rain;
    level.value = puddleLevel();
    if (!group.current) return;
    const visible = level.value > 0.01 && !(floods && weather.flood > FLOOD_VISIBLE_AT);
    group.current.visible = visible;
    standing.pools = near;
    standing.level = visible ? level.value : 0;
    if (!visible) return;
    const distance = ({ geometry, position: [x, , z] }: Puddle) => {
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      return {
        d: Math.hypot(camera.position.x - x, camera.position.z - z),
        radius: geometry.boundingSphere!.radius,
      };
    };
    if (clock.elapsedTime > scan.current) {
      scan.current = clock.elapsedTime + 0.3;
      // At 300 km/h a car covers 25 m between two scans.
      const next = puddles.filter((p) => {
        const { d, radius } = distance(p);
        return d < radius + 82;
      });
      if (next.length !== near.length || next.some((p, i) => p !== near[i])) show(next);
    }
    drawn.current = undefined;
    camera.getWorldDirection(ahead);
    let best = Infinity;
    nearest.current = undefined;
    for (const p of near) {
      const { d } = distance(p);
      // A pool already behind the camera must not keep the reflection from the next one.
      const [x, , z] = p.position;
      const behind =
        d > 6 && (x - camera.position.x) * ahead.x + (z - camera.position.z) * ahead.z < 0;
      if (p.sky || (p.kind && behind) || d >= best) continue;
      best = d;
      nearest.current = p;
    }
  });
  return (
    <group ref={group} visible={false} name="Puddles">
      {near.map((p) => {
        const material = pools[p.kind ?? "none"];
        return (
          <mesh
            key={p.position.join()}
            geometry={p.geometry}
            material={material}
            position={p.position}
            onBeforeRender={(gl, scene, camera) => {
              if (camera !== main) return;
              const closest = nearest.current;
              // One picture serves every pool at about the height of the nearest one.
              const shares =
                !p.sky && !!closest && Math.abs(closest.position[1] - p.position[1]) < 1.2;
              if (shares)
                drawn.current ??= drawGroundMirror(
                  gl,
                  scene as T.Scene,
                  camera,
                  group.current!,
                  closest.position[1],
                );
              material.uniforms["mirrored"]!.value = shares && drawn.current ? 1 : 0;
              material.uniformsNeedUpdate = true;
            }}
          />
        );
      })}
    </group>
  );
}
