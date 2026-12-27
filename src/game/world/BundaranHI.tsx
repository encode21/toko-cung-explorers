/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { AdditiveBlending, type ShaderMaterial } from "three";
import { FountainWater } from "./FountainWater";
import { windTime } from "../time/atmosphere";
import { artificialLightLevels } from "../time/model";
import { useSceneTime } from "../time/scene-time";
import { BuildingDetail } from "./BuildingDetail";
import { Model } from "./Model";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { HI } from "./bundaran-hi";
import { pavingMaterial } from "./PavingMaterial";
import { ASPHALT_Y } from "./semanggi-mesh";

const asphalt = pavingMaterial("#41454b", false);
const markings: OutdoorPart[] = [];
for (let i = 0; i < 48; i++) {
  const a = (i * Math.PI) / 24;
  if (i >= 1 && i <= 11) continue;
  markings.push({
    p: [18.1 * Math.cos(a), 0.054, 18.1 * Math.sin(a)],
    s: [0.135, 0.006, 1.32],
    ry: -a,
    color: "#e7e5df",
  });
}
// Spray parameters are static. Gravity, droplet travel and lighting are evaluated on the GPU.
const spray = new Float32Array(40 * 96 * 3);
for (let i = 0; i < spray.length / 3; i++) {
  const jet = Math.floor(i / 96);
  spray.set([(jet * Math.PI) / (jet < 32 ? 16 : 4), (i % 96) / 96, jet < 32 ? 0 : 1], 3 * i);
}

function Fountain() {
  const mat = useRef<ShaderMaterial>(null);
  useFrame(({ camera }) => {
    if (!mat.current || Math.hypot(camera.position.x - HI.x, camera.position.z - HI.z) > 145)
      return;
    mat.current.uniforms["elapsed"]!.value = windTime.value;
    mat.current.uniforms["night"]!.value = artificialLightLevels(
      useSceneTime.getState().minutes,
    ).street;
  });
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[spray, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        uniforms={{ elapsed: { value: 0 }, night: { value: 0 } }}
        vertexShader={`
        uniform float elapsed;
        varying float angle,alpha;
        void main(){
          angle=position.x;
          float high=position.z;
          float t=fract(position.y+elapsed*mix(.85,.52,high)+angle);
          float r=mix(8.45-3.4*t,3.7+1.05*t,high);
          float height=mix(1.8+.32*sin(elapsed+4.*angle),4.2+.45*sin(elapsed),high);
          float seed=fract(sin(dot(position.xy,vec2(5.31,172.4)))*1637.4);
          float spread=.04*t+.215*t*t;
          height*=.96+.08*seed;
          vec3 p=vec3(r*cos(angle),.46+4.*height*t*(1.-t),r*sin(angle));
          p+=spread*sin(vec3(47.,57.,79.)*(position.y*54.+angle));
          vec4 eye=modelViewMatrix*vec4(p,1.);
          gl_PointSize=clamp((64.+136.*spread)/max(1.,-eye.z),1.,16.);
          gl_Position=projectionMatrix*eye;
          alpha=(.54-t*.25)*(.76+.48*seed);
        }`}
        fragmentShader={`
        varying float angle,alpha;
        uniform float night;
        void main(){
          float mask=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
          vec3 color=mix(vec3(.54,.88,1.),vec3(.35+.3*sin(3.*angle),.68,1.),night);
          gl_FragColor=vec4(color,alpha*mask);
        }`}
      />
    </points>
  );
}
export function BundaranHI() {
  return (
    <group name="Bundaran HI" position={[HI.x, 0, HI.z]}>
      <mesh position-y={ASPHALT_Y - 0.006} material={asphalt} receiveShadow>
        <cylinderGeometry args={[HI.outer, HI.outer, 0.02, 96]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.056} receiveShadow>
        <ringGeometry args={[12.25, 12.4, 96]} />
        <meshStandardMaterial color="#e7e5df" roughness={0.8} />
      </mesh>
      <OutdoorBatch items={markings} shadows={false} />
      <RigidBody type="fixed" colliders={false}>
        <CylinderCollider args={[0.04, HI.outer]} position={[0, 0.006, 0]} />
        {[-1, 1].flatMap((sx) =>
          [-1, 1].flatMap((sz) => {
            const start = Math.asin((sx === 1 ? (sz < 0 ? 12.4 : 8.4) : 3.2) / 24),
              step = (Math.acos((sx < 0 && sz > 0 ? 12.4 : 9.6) / 24) - start) / 8;
            return Array.from({ length: 8 }, (_, i) => {
              const a = start + (i + 0.5) * step;
              return (
                <CuboidCollider
                  key={sx + "," + sz + "," + i}
                  args={[1.5, 0.06, step * 12 + 0.05]}
                  position={[sx * 24 * Math.cos(a), 0.024, sz * 24 * Math.sin(a)]}
                  rotation={[0, -sx * sz * a, 0]}
                />
              );
            });
          }),
        )}
      </RigidBody>
      <RigidBody type="fixed" colliders={false} userData={{ worldBounds: true }}>
        <CylinderCollider args={[0.09, HI.island]} position={[0, 0.09, 0]} />
        <CylinderCollider args={[0.21, 9.4]} position={[0, 0.21, 0]} />
      </RigidBody>
      <RigidBody type="fixed" colliders={false}>
        <CylinderCollider args={[0.34, 2.86]} position={[0, 0.74, 0]} />
        {[-1, 1].map((s) => (
          <CuboidCollider key={s} args={[0.48, 6.7, 0.8]} position={[s * 1.41, 7.73, 0]} />
        ))}
        <CuboidCollider args={[1.83, 0.42, 0.8]} position={[0, 14.25, 0]} />
      </RigidBody>
      <BuildingDetail
        x={HI.x}
        z={HI.z}
        radius={HI.outer}
        fallback={<Model url="/assets/world/bundaran-hi-lite.glb" groundAlign={false} />}
      >
        <Model url="/assets/world/bundaran-hi.glb" groundAlign={false} />
        <FountainWater />
        <Fountain />
      </BuildingDetail>
    </group>
  );
}
