/** @jsxImportSource @/game/jsx */
import { malangX, malangZ } from "./model.ts";
import { useEffect, useMemo, useRef } from "react";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { streetLevel } from "../time/lighting";
import { windTime } from "../time/atmosphere";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { lakeMirror } from "./mirror";

const waterY = 0.64;
const sandstone = "#f1dbb3",
  shadow = "#b18962",
  brass = "#efb45c",
  glaze = "#247775";

// Radius, height, colour. Turn the stepped coping and the two scalloped
// basins together so the complete stonework needs just one shadow caster.
function turn(profile: [number, number, string][], lobes = 0) {
  const geo = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    64,
  );
  const pos = geo.getAttribute("position");
  const colors: number[] = [];
  const tint = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const [r, , color] = profile[i % profile.length]!;
    const wave = Math.cos(16 * Math.atan2(pos.getZ(i), pos.getX(i)));
    const k = 1 + wave * lobes * Math.min(1, r);
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k);
    tint
      .set(color)
      .multiplyScalar(1 + wave * lobes * 3)
      .toArray(colors, 3 * i);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
function fountain() {
  const rim = turn([
    [4.56, 0.026, shadow],
    [4.56, 0.16, sandstone],
    [4.43, 0.19, sandstone],
    [4.39, 0.26, shadow],
    [4.38, 0.31, brass],
    [4.38, 0.33, glaze],
    [4.38, 0.54, glaze],
    [4.4, 0.56, brass],
    [4.43, 0.6, shadow],
    [4.5, 0.63, sandstone],
    [4.5, 0.735, sandstone],
    [4.44, 0.77, sandstone],
    [4.05, 0.77, sandstone],
    [3.99, 0.72, shadow],
    [3.99, 0.5, glaze],
  ]);
  const bowl = turn(
    [
      [1.04, 0.5, glaze],
      [1.04, 0.81, glaze],
      [1.11, 0.85, brass],
      [1.11, 0.96, brass],
      [0.8, 1.04, sandstone],
      [0.59, 1.28, shadow],
      [0.54, 1.64, sandstone],
      [0.65, 1.76, brass],
      [0.98, 1.85, glaze],
      [1.36, 2.13, glaze],
      [1.55, 2.42, sandstone],
      [1.63, 2.49, brass],
      [1.63, 2.58, brass],
      [1.49, 2.6, sandstone],
      [1.36, 2.52, glaze],
      [0.28, 2.52, glaze],
      [0.33, 2.68, brass],
      [0.29, 3.2, sandstone],
      [0.49, 3.46, brass],
      [0.81, 3.67, glaze],
      [0.98, 3.91, glaze],
      [1.04, 3.98, brass],
      [1.04, 4.08, brass],
      [0.88, 4.09, sandstone],
      [0.83, 4.02, glaze],
      [0.16, 4.02, glaze],
      [0.13, 4.25, brass],
      [0, 4.28, brass],
    ],
    0.035,
  );
  return mergeGeometries([rim, bowl])!;
}

function poolShader(shader: T.WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, {
    waveTime: windTime,
    night: streetLevel,
    mirrorMap: lakeMirror.map,
    mirrorAt: lakeMirror.matrix,
    mirrored: lakeMirror.amount,
  });
  shader.vertexShader =
    "varying vec3 worldAt; varying vec2 pool;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nworldAt=(modelMatrix*vec4(position,1.)).xyz; pool=position.xy;",
    );
  shader.fragmentShader =
    `
    uniform float waveTime, night, mirrored;
    uniform mat4 mirrorAt;
    uniform sampler2D mirrorMap;
    varying vec3 worldAt;
    varying vec2 pool;\n` +
    shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      // Fold the eight outlets into one sector to compute their circular wave fronts.
      float radius=length(pool);
      float arc=mod(atan(pool.y,pool.x)+.392699,.785398)-.392699;
      float impact=length(vec2(cos(arc),sin(arc))*radius-vec2(3.35,0.));
      float ripples=sin(impact*23.-waveTime*6.)*exp(-1.32*impact);
      float wave=sin(pool.x*9.2+sin(pool.y*5.3)+waveTime*2.)*.37
        +sin(pool.y*12.3+pool.x*5.4-waveTime*2.35)*.32+ripples;
      float sparkle=1.-smoothstep(.1,.36,impact+.055*wave);
      diffuseColor.rgb*=.92+.32*wave+.28*pow(abs(cos(pool.x*7.+wave)*sin(pool.y*8.-wave)),2.);
    `,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=night*vec3(.009,.21,.29)*(.62+.35*wave+exp(-1.4*impact));
    `,
      )
      .replace(
        "#include <fog_fragment>",
        `
      float skim=1.-clamp(dot(normalize(vViewPosition),normalize(vNormal)),0.,1.);
      if(mirrored>0.){
        vec3 center=worldAt-vec3(pool.x,0.,-pool.y);
        float reach=1.-smoothstep(23.,32.,distance(cameraPosition,center));
        vec4 seen=mirrorAt*vec4(worldAt,1.);
        vec2 uvMirror=seen.xy/seen.w+.009*vec2(wave,wave*.4+ripples);
        vec3 reflection=texture2D(mirrorMap,clamp(uvMirror,.001,.999)).rgb;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,reflection,reach*(.28+.51*skim*skim));
      }
      gl_FragColor.rgb+=vec3(.48,.69,.72)*sparkle*(.88+.17*wave);
      #include <fog_fragment>
    `,
      );
}

const spray = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { time: windTime, night: streetLevel },
  vertexShader: `
    varying vec2 at;
    varying float seed;
    void main(){
      at=uv;
      seed=instanceMatrix[0].x*23.;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    uniform float time,night;
    varying vec2 at;
    varying float seed;
    void main(){
      float flow=at.x*28.-time*3.2+seed;
      float streak=.5+.5*cos(18.85*at.y+sin(flow*.84));
      float glint=pow(max(0.,sin(flow*2.7+sin(11.*at.y))),6.);
      vec3 water=mix(vec3(.64,.88,.98),vec3(.22,.84,1.),night);
      gl_FragColor=vec4(water+glint*.37,.46+.34*streak+.18*glint);
    }`,
});

// Tube UVs follow the parabolic path. Each of the eight copies carries
// both cascades, a low inward jet and one spray from the crown.
function cascade() {
  function stream(
    start: number,
    h: number,
    end: number,
    landing: number,
    rise: number,
    width: number,
    angle: number,
  ) {
    const point = (r: number, y: number) =>
      new T.Vector3(r * Math.cos(angle), y, r * Math.sin(angle));
    return new T.TubeGeometry(
      new T.QuadraticBezierCurve3(
        point(start, h),
        point((start + end) / 2, h + rise),
        point(end, landing),
      ),
      20,
      width,
      5,
      false,
    );
  }
  return mergeGeometries([
    stream(0.08, 4.26, 0.73, 4.03, 2.9, 0.036, 0),
    stream(1.005, 4.045, 1.32, 2.51, 0.19, 0.047, 0),
    stream(1.59, 2.56, 3.35, waterY, 0.32, 0.05, 0),
    stream(3.8, waterY, 1.92, waterY, 2.71, 0.039, Math.PI / 8),
  ])!;
}
const streams: OutdoorPart[] = Array.from({ length: 8 }, (_, i) => ({
  p: [0, 0, 0],
  s: [1, 1, 1],
  ry: (i * Math.PI) / 4,
  color: "#ffffff",
}));
const masonry = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.63 });
masonry.onBeforeCompile = (shader) => {
  shader.uniforms["night"] = streetLevel;
  shader.fragmentShader =
    "uniform float night;\n" +
    shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
     float up=dot(normal,viewMatrix[1].xyz);
     totalEmissiveRadiance+=night*diffuseColor.rgb*vec3(.52,.37,.24)*(.78-.38*up);`,
    );
};

export function MalangFountain() {
  const surface = useRef<T.Mesh>(null);
  const stone = useMemo(fountain, []),
    jets = useMemo(cascade, []);
  useEffect(() => {
    const mesh = surface.current;
    lakeMirror.mesh = mesh;
    lakeMirror.reach = 32;
    return () => {
      if (lakeMirror.mesh === mesh) {
        lakeMirror.mesh = null;
        lakeMirror.reach = Infinity;
      }
      stone.dispose();
      jets.dispose();
    };
  }, [stone, jets]);
  return (
    <group position={[malangX, 370, malangZ - 32]} name="MalangFountain">
      <mesh geometry={stone} material={masonry} castShadow receiveShadow />
      <mesh name="MalangPool" ref={surface} rotation-x={-Math.PI / 2} position-y={waterY}>
        <circleGeometry args={[4.02, 64]} />
        <meshStandardMaterial color="#389aa5" roughness={0.22} onBeforeCompile={poolShader} />
      </mesh>
      <OutdoorBatch items={streams} geometry={jets} material={spray} shadows={false} />
      <RigidBody type="fixed" colliders={false}>
        <CylinderCollider position={[0, 0.39, 0]} args={[0.385, 4.5]} />
        <CylinderCollider position={[0, 2.49, 0]} args={[1.77, 0.9]} />
      </RigidBody>
    </group>
  );
}
