/** @jsxImportSource @/game/jsx */
import { malangX, malangZ } from "./model.ts";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import * as T from "three";
import { useRenderBudget } from "../engine/AdaptiveQuality";
import { streetLevel } from "../time/lighting";
import { wetness } from "../time/atmosphere";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { LampGlow } from "../world/RoadsideProps";
import { pavingTile, plazaGround } from "./malang-ground";
import { malangParkBenches } from "./benches";
import { parkLetters } from "./malang-lettering";

const iron = "#21443e",
  gilt = "#dfaa51",
  stone = "#dfc5a2";
const sides = [-1, 1];

function streetFurniture() {
  const trim: OutdoorPart[] = [],
    round: OutdoorPart[] = [],
    heads: OutdoorPart[] = [],
    pools: OutdoorPart[] = [],
    shafts: OutdoorPart[] = [],
    solids: OutdoorPart[] = [];
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    solid = false,
    rx = 0,
  ) {
    const item = { p: [x + malangX, y + 370, z], s: [w, h, d], color, rx } satisfies OutdoorPart;
    trim.push(item);
    if (solid) solids.push(item);
  }
  function lamp(x: number, z: number, k = 1) {
    const y = z <= malangZ - 13 ? 0.035 : 0;
    function ring(height: number, width: number, h: number, color: string) {
      round.push({
        p: [x + malangX, 370 + y + height * k, z],
        s: [width * k, h * k, width * k],
        color,
      });
    }
    ring(0.12, 0.54, 0.25, iron);
    ring(0.53, 0.36, 0.62, iron);
    ring(0.86, 0.42, 0.07, gilt);
    ring(2.51, 0.158, 3.28, iron);
    ring(3.92, 0.25, 0.12, gilt);
    ring(4.08, 0.35, 0.23, iron);
    ring(4.18, 0.76, 0.1, gilt);
    ring(4.94, 0.95, 0.11, iron);
    ring(5.02, 0.72, 0.08, gilt);
    ring(5.12, 0.49, 0.17, iron);
    ring(5.32, 0.14, 0.24, gilt);
    solids.push({
      p: [x + malangX, 370 + y + 2.46 * k, z],
      s: [0.24, 4.92 * k, 0.24],
      color: iron,
    });
    const p: OutdoorPart["p"] = [x + malangX, 370 + y + 4.56 * k, z];
    for (const dx of sides)
      for (const dz of sides)
        part(
          x + 0.24 * dx * k,
          y + 4.56 * k,
          z + 0.24 * dz * k,
          0.054 * k,
          0.7 * k,
          0.054 * k,
          iron,
        );
    heads.push({ p, s: [0.48 * k, 0.66 * k, 0.48 * k], color: "#fff0c5" });
    pools.push({
      p: [x + malangX, 370 + y + 0.016, z],
      s: [13.3 * k, 1, 13.3 * k],
      color: "#ffe0a4",
    });
    shafts.push({
      p: [p[0], p[1] - 2.21 * k, z],
      s: [3.3 * k, 2.34 * k, 3.3 * k],
      color: "#ffffff",
    });
  }
  function planter(x: number, z: number, w: number, h: number) {
    part(x, h / 2, z, w, h, 1.5, "#9c795e", true);
    part(x, h - 0.06, z, w + 0.09, 0.12, 1.57, stone);
    part(x, 0.071, z, w + 0.05, 0.14, 1.54, iron);
    part(x, h, z, w - 0.17, 0.015, 1.33, "#59483b");
  }
  for (const { x, y, z } of malangParkBenches) {
    for (const side of sides) {
      const a = x + side * 0.88;
      part(a, y + 0.22, z, 0.105, 0.44, 0.59, iron);
      part(a, y + 0.65, z - 0.24, 0.1, 0.79, 0.095, iron, false, -0.15);
      part(a, y + 0.63, z, 0.105, 0.069, 0.54, iron);
      part(a, y + 0.51, z + 0.212, 0.1, 0.21, 0.08, iron);
    }
    for (let i = 0; i < 4; i++)
      part(x, y + 0.452, z - 0.21 + i * 0.14, 2.38, 0.074, 0.123, "#bb7141");
    for (let i = 0; i < 3; i++)
      part(
        x,
        y + 0.64 + i * 0.148,
        z - (0.186 + i * 0.023),
        2.38,
        0.123,
        0.071,
        "#9a5029",
        false,
        -0.15,
      );
    solids.push({ p: [x + malangX, 370 + y + 0.36, z], s: [2.38, 0.72, 0.56], color: iron });
  }
  for (const side of sides) {
    for (const x of [20, 40]) {
      planter(x * side, malangZ - 14, 3.6, 0.44);
      lamp(x * side, malangZ - 10);
    }
    planter(side * 8, malangZ + 17, 1.8, 0.82);
    lamp(side * 2.52, malangZ - 13.58, 0.81);
    lamp(side * 18, malangZ + 16, 0.87);
    for (const dz of sides) lamp(side * 6.2, malangZ - 32 + dz * 6.2, 0.73);
    const x = side * 7;
    part(x, 0.19, malangZ - 13.58, 7.8, 0.38, 0.72, iron);
    solids.push({ p: [x + malangX, 370.75, malangZ - 13.58], s: [7.8, 1.5, 0.72], color: iron });
    part(x, 0.38, malangZ - 13.58, 7.92, 0.064, 0.8, gilt);
    part(x, 0.065, malangZ - 13.58, 8, 0.14, 0.87, stone);
  }
  for (let i = 0; i < 15; i++) part(-74 + 10 * i, 0.006, malangZ + 12, 0.12, 0.018, 6, "#ebe4c8");
  return { trim, round, solids, heads, pools, shafts };
}

// The faces light up, while the bronze returns stay dark enough to separate the letters.
function signFaces(shader: T.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <emissivemap_fragment>",
    `#include <emissivemap_fragment>
     float face=smoothstep(.18,.95,abs(dot(normal,viewMatrix[2].xyz)));
     totalEmissiveRadiance*=face;
     diffuseColor.rgb*=mix(vec3(.48,.26,.1),vec3(1.),face);`,
  );
}

// Intersect the view ray with each lamp's ellipsoid, then integrate a soft,
// widening beam over the chord. Only the small volumes near the camera are shaded.
const volume = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  uniforms: { night: streetLevel, wet: wetness },
  vertexShader: `
    varying vec3 entry, eye;
    varying float fade;
    void main(){
      vec3 center=instanceMatrix[3].xyz;
      eye=(cameraPosition-center)/vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
      // Reverse the sphere when walking into the light so its exit face is still visible.
      entry=dot(eye,eye)<1. ? -position : position;
      fade=1.-smoothstep(28.,65.,distance(cameraPosition,center));
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(entry,1.);
    }`,
  fragmentShader: `
    uniform float night,wet;
    varying vec3 entry,eye;
    varying float fade;
    void main(){
      bool inside=dot(eye,eye)<1.;
      vec3 ray=normalize(entry-eye);
      vec3 start=inside ? eye : entry;
      float chord=inside ? length(entry-eye) : max(0.,-2.*dot(entry,ray));
      float total=0.;
      for(int i=0;i<6;i++){
        vec3 p=start+ray*chord*((float(i)+.5)/6.);
        float down=.93-p.y;
        float width=.11+down*.39;
        float r=dot(p.xz,p.xz)/max(.001,width*width);
        float cone=max(0.,1.-r);
        total+=cone*cone*smoothstep(0.,.2,down)*(1.-dot(p,p))/(.42+down*down);
      }
      gl_FragColor=vec4(vec3(1.,.67,.28)*total*chord*.045*fade*night*(1.+wet*.38),1.);
    }`,
});

export function MalangPark() {
  const { trim, round, heads, pools, solids, shafts } = useMemo(streetFurniture, []);
  const assets = useMemo(() => {
    const tile = pavingTile();
    return {
      tile,
      ground: plazaGround(tile),
      sphere: new T.SphereGeometry(1, 14, 9),
      letters: parkLetters(),
    };
  }, []);
  useEffect(() => () => Object.values(assets).forEach((a) => a.dispose()), [assets]);
  const beams = useRef<T.Group>(null);
  const face = useRef<T.MeshStandardMaterial>(null);
  useFrame(({ camera }) => {
    const night = streetLevel.value;
    if (face.current) face.current.emissiveIntensity = night * 0.42;
    if (beams.current)
      beams.current.visible =
        night > 0.015 &&
        useRenderBudget.getState().tier !== "LOW" &&
        Math.hypot(camera.position.x - malangX, camera.position.z - (malangZ - 20)) < 100;
  });
  return (
    <group name="MalangPark">
      <mesh position={[malangX, 369.91, malangZ - 4]} material={assets.ground} receiveShadow>
        <boxGeometry args={[172, 0.16, 124]} />
      </mesh>
      <mesh position={[malangX, 370.01, malangZ - 32]} material={assets.ground} receiveShadow>
        <boxGeometry args={[62, 0.05, 38]} />
      </mesh>
      <mesh position={[malangX - 102, 369.83, malangZ - 33]} material={assets.ground} receiveShadow>
        <boxGeometry args={[32, 0.32, 36]} />
      </mesh>
      <RigidBody type="fixed" colliders={false} userData={{ rampDeck: true }}>
        <CuboidCollider position={[malangX, 369.91, malangZ]} args={[86, 0.08, 58]} />
      </RigidBody>
      <RigidBody type="fixed" colliders={false}>
        {solids.map(({ p, s }, i) => (
          <CuboidCollider key={i} position={p} args={[s[0] / 2, s[1] / 2, s[2] / 2]} />
        ))}
      </RigidBody>
      <OutdoorBatch items={trim} shadows={false} castShadow />
      <OutdoorBatch items={round} shape="round" shadows={false} castShadow />
      <mesh
        position={[malangX, 370.42, malangZ - 13.48]}
        geometry={assets.letters}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          ref={face}
          onBeforeCompile={signFaces}
          color="#ffefd4"
          emissive="#ffcf85"
          roughness={0.48}
        />
      </mesh>
      <LampGlow heads={heads} pools={pools} />
      <group ref={beams} visible={false} userData={{ ignoreCameraCollision: true }}>
        <OutdoorBatch items={shafts} geometry={assets.sphere} material={volume} shadows={false} />
      </group>
    </group>
  );
}
