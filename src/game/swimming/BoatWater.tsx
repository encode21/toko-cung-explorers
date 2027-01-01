/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode, type Ref } from "react";
import * as T from "three";
import { LOW_QUALITY } from "../engine/quality";
import { reducedMotion } from "../vehicles/visual";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { streetLevel } from "../time/lighting";
import { tideTime } from "./shoreline";
import { floatHull, waveShader } from "./wave-contact";

const foamPlane = new T.PlaneGeometry(1, 1, 6, 16).rotateX(-Math.PI / 2);
const foam = new T.ShaderMaterial({
  uniforms: { tideTime, night: streetLevel },
  transparent: true,
  depthWrite: false,
  vertexShader:
    waveShader +
    `
    varying vec2 local;
    varying float opacity;
    void main(){
      vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
      p.y+=surfaceHeight(p.xz)*instanceMatrix[1].y+.038;
      local=uv*2.-1.;
      opacity=1.-smoothstep(85.,165.,distance(cameraPosition,p.xyz));
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  fragmentShader: `
    varying vec2 local;
    varying float opacity;
    uniform float tideTime,night;
    void main(){
      vec2 q=local*vec2(9.,34.);
      float chop=sin(q.x+sin(q.y*2.)+tideTime*1.4)+cos(q.y*1.3-tideTime*1.9);
      float d=length(local*vec2(1.45,1.19))+.058*chop;
      float lace=(1.-smoothstep(.025,.22,abs(d-.91)))*smoothstep(-1.6,1.,chop);
      gl_FragColor=vec4(.83,.97,.96,opacity*lace*mix(.76,.28,night));
    }`,
});

// The Y scale is the wave amplitude, independent of the hull's pitch and roll.
export function HullFoam({ items }: { items: OutdoorPart[] }) {
  return <OutdoorBatch items={items} geometry={foamPlane} material={foam} shadows={false} />;
}

export function BoatFoam({
  length,
  width,
  scale = 1,
}: {
  length: number;
  width: number;
  scale?: number;
}) {
  const items = useMemo<OutdoorPart[]>(
    () => [{ p: [0, 0, 0], s: [width * 1.65, scale, length * 1.28], color: "#fff" }],
    [length, width, scale],
  );
  return <HullFoam items={items} />;
}

export function MooredHull({
  length,
  width,
  children,
}: {
  length: number;
  width: number;
  children: ReactNode;
}) {
  const hull = useRef<T.Group>(null);
  const point = useMemo(() => new T.Vector3(), []);
  useFrame(() => {
    const boat = hull.current;
    if (!boat?.parent) return;
    const { x, z } = boat.parent.getWorldPosition(point);
    boat.parent.getWorldDirection(point);
    floatHull(boat, x, z, Math.atan2(point.x, point.z), tideTime.value, length, width);
  });
  return (
    <>
      <group ref={hull}>{children}</group>
      <BoatFoam length={length} width={width} />
    </>
  );
}

// A fixed pool of droplets. Each slot restarts its ballistic arc in the shader,
// so a moving launch never allocates particles or enqueues swimming sounds.
const drops = new T.BufferGeometry();
drops.setAttribute(
  "position",
  new T.BufferAttribute(new Float32Array(3 * (LOW_QUALITY ? 24 : 56)), 3),
);
const spray = new T.ShaderMaterial({
  uniforms: { tideTime, night: streetLevel },
  transparent: true,
  depthWrite: false,
  vertexShader: `
    uniform float tideTime;
    varying float opacity;
    void main(){
      float id=float(gl_VertexID);
      float seed=fract(sin(id*12.34)*471.47);
      float t=fract(tideTime*1.75+seed)*.56;
      float side=mod(id,2.)*2.-1.;
      float vy=1.65+fract(id*.753)*1.88;
      vec3 p=vec3(side*(.25+.13*fract(id*.37)+t*(.58+.55*seed)),t*(vy-4.9*t),-t*(4.+3.*seed));
      vec4 eye=modelViewMatrix*vec4(p,1.);
      opacity=smoothstep(0.,.12,p.y)*(1.-smoothstep(.27,.56,t));
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(90./-eye.z,1.3,8.);
    }`,
  fragmentShader: `
    varying float opacity;
    uniform float night;
    void main(){
      float edge=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.91,.98,1.,opacity*mix(1.,.53,night)*(1.-smoothstep(.16,.5,edge)));
    }`,
});

export function BowSpray({
  length,
  width,
  points,
}: {
  length: number;
  width: number;
  points?: Ref<T.Points>;
}) {
  if (reducedMotion()) return null;
  return (
    <points
      ref={points ?? null}
      name="BowSpray"
      position-z={length * 0.4}
      scale-x={width}
      geometry={drops}
      material={spray}
      frustumCulled={false}
      dispose={null}
    />
  );
}
