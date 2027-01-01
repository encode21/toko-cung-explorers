/** @jsxImportSource @/game/jsx */
import { StairFlight } from "../player/StairFlight";
import { useMemo, useEffect } from "react";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as T from "three";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { mountainTexture } from "../mountain/MountainTextures";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { RangeCull } from "../world/RangeCull";
import { craterTrail, railing, stairYaw, volcanicRocks } from "./crater";

const pipe = new T.CylinderGeometry(0.5, 0.5, 1, 8);
const block = new T.BoxGeometry();
const stone = new T.IcosahedronGeometry(0.56, 0);

// Project the common rock scan in metres, independent of the length of each
// slab. Deposits stay darker beside the stringers and at the back of a tread.
function concreteMaterial() {
  const rock = mountainTexture("rock");
  const mat = new T.MeshStandardMaterial({ roughness: 0.96, flatShading: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms["grain"] = { value: rock.texture };
    shader.uniforms["grainReady"] = rock.ready;
    const varying = "varying vec3 slabPoint; varying float tread;\n";
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          slabPoint=(instanceMatrix*vec4(position,1.)).xyz;
          tread=position.z;
        #else
          vec2 offset=position.xz+vec2(5428.,5783.);
          slabPoint=vec3(dot(offset,normalize(vec2(66.,18.))), position.y,
            dot(offset,normalize(vec2(-18.,66.))));
          tread=-1.;
        #endif`,
      );
    shader.fragmentShader =
      varying +
      "uniform sampler2D grain; uniform float grainReady;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if(tread < -.75) diffuseColor.rgb *= vec3(.29, .25, .21);
        vec2 at=slabPoint.xz+slabPoint.y*vec2(.04,.64);
        float chips=texture2D(grain,at*.6).r;
        float ash=texture2D(grain,at*.17).g;
        float centre=abs(abs(slabPoint.x)-1.1);
        float dirt=smoothstep(.58,1.1,centre+.22*ash);
        diffuseColor.rgb *= mix(1.,clamp(.6+chips+ash*.83,.58,1.5),grainReady)
            *(1.-.32*dirt-.15*smoothstep(.1,.48,tread));`,
      );
  };
  return mat;
}

export function CraterTrail() {
  const { steps, rails, barriers, ramp, aprons, flights } = useMemo(craterTrail, []);
  const rubble = useMemo(() => volcanicRocks(rails[3]!), [rails]);
  const concrete = useMemo(concreteMaterial, []);
  useEffect(() => () => concrete.dispose(), [concrete]);
  const { posts, bars } = useMemo(() => {
    const parts = rails.map((path, i) => railing(path, i === 3));
    return { posts: parts.flatMap((p) => p.posts), bars: parts.flatMap((p) => p.bars) };
  }, [rails]);
  return (
    <>
      <RangeCull x={-5437} z={-5750} range={610}>
        <group position={[-5428, 0, -5783]} rotation-y={stairYaw}>
          {flights.map((f) => (
            <StairFlight key={f.bottom[2]} {...f} />
          ))}
          <OutdoorBatch items={steps} material={concrete} shadows={false} />
        </group>
        <mesh receiveShadow material={concrete}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[ramp.vertices, 3]} />
            <bufferAttribute attach="index" args={[aprons, 1]} />
          </bufferGeometry>
        </mesh>
      </RangeCull>
      <MountainNatureBatch name="Batuan kawah" items={rubble} geometry={stone} distance={165} />
      <MountainNatureBatch name="Tiang kawah" items={posts} geometry={block} distance={235} />
      <MountainNatureBatch name="Pegangan kawah" items={bars} geometry={pipe} distance={235} />
      {/* Stop the capsule, but let the lens orbit above the visible handrail. */}
      <RigidBody
        type="fixed"
        colliders={false}
        name="Pagar tangga dan kawah"
        userData={{ cameraPassThrough: true }}
      >
        <TrimeshCollider args={[barriers.vertices, barriers.indices]} />
      </RigidBody>
      <RigidBody
        type="fixed"
        colliders={false}
        userData={{ rampDeck: true, mountainTrail: true, bromoStairs: true }}
      >
        <TrimeshCollider args={[ramp.vertices, ramp.indices]} friction={0.92} />
      </RigidBody>
    </>
  );
}
