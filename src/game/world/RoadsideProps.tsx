/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import type { Group } from "three";
import { highland, wetness } from "../time/atmosphere";
import { projectPool, type LightPaving } from "./light-paving";
import { registerPools } from "../time/local-light";
import { sceneLighting, streetLevel } from "../time/lighting";
import { mobilityNow } from "../mobility/store";
import { registerFixtures, useFalls, type Fall, type Fixture, type Lamp } from "./roadside";
import { LOW_QUALITY } from "../engine/quality";
import { CulledOutdoorBatch, OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";

export function Falling({
  base,
  fall,
  children,
}: {
  base: Fixture;
  fall: Fall;
  children: ReactNode;
}) {
  const root = useRef<Group>(null);
  useFrame(() => {
    if (!root.current) return;
    const age = Math.max(0, (mobilityNow() - fall.at) / 1000);
    const u = Math.min(1, age / (base.kind === "lamp" ? 0.96 : 1.24));
    const rebound = Math.max(0, age - (base.kind === "lamp" ? 0.96 : 1.24));
    root.current.rotation.x =
      (base.kind === "tree" ? 1.33 : 1.555) * (0.23 * u + 0.77 * u * u) -
      0.09 * Math.abs(Math.sin(rebound * 13)) * Math.exp(-rebound * 6);
  });
  return (
    <group position={[base.x, base.y + 0.09, base.z]} rotation={[0, fall.yaw, 0]}>
      <group ref={root}>
        <group rotation={[0, -fall.yaw, 0]}>
          <group position={[-base.x, -base.y, -base.z]}>{children}</group>
        </group>
      </group>
    </group>
  );
}

const headMaterial = new T.MeshStandardMaterial({ emissive: "#ffd9a0", emissiveIntensity: 0 });
// A depth-tested glow per fixture, sharing the culled lamp batch layout.
const haloGeometry = new T.PlaneGeometry(1, 1);
const makeHaloMaterial = (recessed: boolean) =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { highland, night: streetLevel, wet: wetness, recessed: { value: recessed } },
    vertexShader: `uniform bool recessed; uniform float highland;
    varying vec2 at;
    varying float fade;
    void main(){
      at=uv*2.-1.;
      vec4 center=modelViewMatrix*instanceMatrix[3];
      fade=1.-smoothstep(55.,145.,-center.z);
      center.xy+=position.xy*(3.+5.*highland);
      // Keep the glow behind the shade and its 1.2 m arm without shifting it on screen.
      if(recessed) center.xyz*=1.+1.3/max(.1,-center.z);
      else center.z+=.24;
      gl_Position=projectionMatrix*center;
    }`,
    fragmentShader: `uniform float night,wet,highland;
    varying vec2 at;
    varying float fade;
    void main(){
      float r=dot(at,at);
      float core=r*mix(1.,6.,highland);
      float light=exp(-5.*core)*.22+exp(-44.*core)*.59+exp(-5.4*r)*.16*highland;
      gl_FragColor=vec4(vec3(1.,.72,.41)*light*night*fade*(1.+.32*wet),1.);
    }`,
  });
const haloMaterial = makeHaloMaterial(false);
const recessedHaloMaterial = makeHaloMaterial(true);
const poolGeometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** Painted light on the pavement. Hundreds of real lights would be far too slow on phones. */
const makePoolMaterial = (projected: boolean) =>
  new T.ShaderMaterial({
    defines: projected ? { PROJECTED_POOL: 1 } : {},
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { night: streetLevel, wet: wetness },
    vertexShader: `varying vec2 at;varying vec3 tint;varying vec3 streak;
  #ifdef PROJECTED_POOL
    attribute vec4 instanceFrame;
  #endif
  void main(){
  tint=vec3(1.);
  vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
  #ifdef PROJECTED_POOL
    vec2 center=instanceFrame.xy;
    vec2 shift=world.xz-center;
    at=2.*shift/instanceFrame.zw;
  #else
    vec2 center=(modelMatrix*instanceMatrix[3]).xz;
    vec2 shift=world.xz-center;
    at=uv*2.-1.;
  #endif
  vec2 toward=cameraPosition.xz-center;
  vec2 dir=toward/max(.01,length(toward));
  streak=vec3(dot(shift,vec2(-dir.y,dir.x)),dot(shift,dir),shift.y+center.y);
#ifdef USE_INSTANCING_COLOR
tint=instanceColor;
#endif
gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float night,wet;varying vec2 at;varying vec3 tint;varying vec3 streak;
    void main(){
      float radius=length(at);
      float a=max(0.,1.-radius);
      vec3 spill=tint*vec3(1.,.68,.34)*a*a*.75;
      if(wet>.01){
        float w=abs(streak.x)*1.8;
        float grain=fract(52.982*fract(floor(streak.z*17.)*.0671+floor(streak.x*8.)*.00584));
        float shine=smoothstep(-1.4,1.,streak.y)*(1.-smoothstep(.18,1.,radius));
        spill+=tint*vec3(1.,.76,.48)*wet*shine*(.25+.52*grain)/(1.+w*w);
      }
      gl_FragColor=vec4(spill*night,1.);
    }`,
  });

const poolMaterial = makePoolMaterial(false);
const projectedMaterial = makePoolMaterial(true);

/** Lamp heads and the light below them, which come on with the street lighting. */
export function LampGlow({
  heads,
  pools,
  paving,
  recessedHalo = false,
}: {
  heads: OutdoorPart[];
  pools: OutdoorPart[];
  paving?: LightPaving | undefined;
  recessedHalo?: boolean;
}) {
  const patches = useMemo(
    () => (paving ? pools.flatMap((pool) => projectPool(pool, paving)) : pools),
    [pools, paving],
  );
  const glow = useRef<Group>(null);
  useEffect(() => registerPools(pools), [pools]);
  useFrame(() => {
    const night = sceneLighting.street;
    headMaterial.emissiveIntensity = night * 1.6;
    if (glow.current) glow.current.visible = night > 0.01;
  });
  return (
    <>
      {heads.length > 0 && (
        <CulledOutdoorBatch items={heads} material={headMaterial} shadows={false} />
      )}
      <group ref={glow} visible={false}>
        {heads.length > 0 && (
          <CulledOutdoorBatch
            items={heads}
            geometry={haloGeometry}
            material={recessedHalo ? recessedHaloMaterial : haloMaterial}
            shadows={false}
          />
        )}
        <CulledOutdoorBatch
          items={patches}
          geometry={poolGeometry}
          material={paving ? projectedMaterial : poolMaterial}
          shadows={false}
        />
      </group>
    </>
  );
}

export function StreetLamps({ lamps, paving }: { lamps: Lamp[]; paving?: LightPaving }) {
  const byId = useFalls((s) => s.byId);
  useEffect(() => registerFixtures(lamps.map((l) => l.base)), [lamps]);
  const { parts, heads, pools } = useMemo(() => {
    const standing = lamps.filter((l) => !byId.has(l.base.id));
    const lit = standing.flatMap((l) =>
      l.parts.slice(-l.heads).map((head) => ({ head, y: l.base.y, pool: l.pool })),
    );
    return {
      parts: standing.flatMap((l) => l.parts.slice(0, -l.heads)),
      heads: lit.map(({ head }) => head),
      pools: lit.map(({ head, y, pool }): OutdoorPart => ({
        p: [head.p[0], y + 0.105, head.p[2]],
        s: [pool?.size ?? 15, 1, pool?.size ?? 15],
        // Small angles, so the two tilts can be applied independently.
        rx: -(pool?.slope[1] ?? 0),
        rz: pool?.slope[0] ?? 0,
        color: pool?.tint ?? "#ffffff",
      })),
    };
  }, [lamps, byId]);
  return (
    <>
      <CulledOutdoorBatch items={parts} shadows={!LOW_QUALITY} castShadow />
      <LampGlow heads={heads} pools={pools} paving={paving} />
      {lamps
        .filter((l) => byId.has(l.base.id))
        .map(({ base, parts }) => (
          <Falling key={base.id} base={base} fall={byId.get(base.id)!}>
            <OutdoorBatch items={parts} />
          </Falling>
        ))}
    </>
  );
}
