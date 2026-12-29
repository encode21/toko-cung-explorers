/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import { mountainTexture, mountainTriplanar } from "../mountain/MountainTextures";
import { calderaMouth } from "./caldera-mouth";
import { RangeCull } from "../world/RangeCull";
import { VenueEntrance } from "../venues/VenueEntrance";
import { gates } from "./gates";
import { grassGeometry } from "../world/natural-grass-geometry";
import { Shrubs } from "../world/BoulevardTrees";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { calderaPath } from "./caldera-path";

const blades = grassGeometry();
export default function CalderaGate() {
  const shell = useMemo(calderaMouth, []);
  const { floor, grass, shrubs } = useMemo(calderaPath, []);
  const gate = gates[1],
    [x, , z] = gate.position;
  return (
    <RangeCull x={x} z={z} range={430}>
      <RangeCull x={x} z={z} range={14}>
        <VenueEntrance site={gate} />
      </RangeCull>
      <RigidBody type="fixed" colliders={false} position={gate.position} rotation-y={gate.yaw}>
        <TrimeshCollider args={[shell.attributes["position"]!.array, shell.index!.array]} />
        <CuboidCollider args={[3.6, 2, 0.5]} position={[0, 2, -6]} />
        <mesh geometry={shell} receiveShadow castShadow>
          <meshStandardMaterial
            map={mountainTexture("rock").texture}
            vertexColors
            roughness={1}
            onBeforeCompile={(shader) => {
              shader.vertexShader =
                "varying vec3 stone; varying vec3 axis;\n" +
                shader.vertexShader.replace(
                  "#include <begin_vertex>",
                  "#include <begin_vertex>\nstone = position; axis = normal;",
                );
              shader.fragmentShader =
                "varying vec3 stone; varying vec3 axis;\n" +
                mountainTriplanar +
                "\n" +
                shader.fragmentShader.replace(
                  "#include <map_fragment>",
                  `vec3 face=normalize(axis);
                  vec3 coarse=mountainScan(map,stone,face,5.9);
                  vec3 grit=mountainScan(map,stone,face,1.2);
                  float value=dot(coarse,vec3(.23,.59,.18));
                  float detail=dot(grit,vec3(.24,.63,.13));
                  vec3 basalt=mix(vec3(.067,.079,.105),vec3(.59,.565,.55),smoothstep(.045,.33,value));
                  float sun=smoothstep(.1,5.6,stone.x+face.x*1.7+stone.y*.3+value*2.0);
                  basalt*=mix(vec3(.62,.65,.83),vec3(1.62,1.19,.88),sun);
                  float seam=stone.y+.17*stone.x+coarse.r*.84+sin(stone.x*.42+stone.y*.54)*.28;
                  basalt*=.83+.17*smoothstep(.0,.1,abs(fract(seam*.46)-.5));
                  float moss=smoothstep(.27,.76,face.y+detail*1.59-.15)*smoothstep(.035,.19,value);
                  moss=max(moss,smoothstep(4.7,7.,stone.y)*(1.-smoothstep(3.2,6.6,abs(stone.x)))*smoothstep(.06,.24,detail));
                  moss*=smoothstep(.06,.2,value+.34*detail);
                  moss*=1.-smoothstep(8.,23.,length(stone.xy));
                  basalt=mix(basalt,vec3(.52,.36,.235)*(.58+1.76*value),smoothstep(14.,37.,abs(stone.x)+stone.y*.46));
                  diffuseColor.rgb *= mix(basalt,vec3(.145,.236,.032),moss)*(.6+detail*3.4);`,
                );
            }}
          />
        </mesh>
        <mesh geometry={floor} receiveShadow renderOrder={-1}>
          <meshStandardMaterial
            vertexColors
            transparent
            depthWrite={false}
            roughness={1}
            map={mountainTexture("ground").texture}
            onBeforeCompile={(shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <map_fragment>",
                `
              float soil=texture2D(map,vMapUv*vec2(14.,16.)).g;
              diffuseColor.rgb *= clamp(.56+soil*2.7,.5,1.44);`,
              );
            }}
          />
        </mesh>
        <MountainNatureBatch
          geometry={blades}
          items={grass}
          name="Rumput Kaldera"
          distance={48}
          wind
        />
        <Shrubs items={shrubs} distance={90} />
      </RigidBody>
    </RangeCull>
  );
}
