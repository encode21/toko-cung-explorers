/** @jsxImportSource @/game/jsx */
import { BackSide, Group, RepeatWrapping } from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { lavaTime, noise } from "./dungeon-shaders";

export function Masonry({ volcanic }: { volcanic: boolean }) {
  const stone = useTexture("/assets/mountain/rock-face.webp");
  const map = useMemo(() => {
    const texture = stone.clone();
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  }, [stone]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <meshStandardMaterial
      vertexColors
      roughness={0.8}
      flatShading
      map={map}
      customProgramCacheKey={() => (volcanic ? "caldera-basalt" : "masonry")}
      onBeforeCompile={(shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
      vec3 grit = texture2D(map, vMapUv).rgb;
      vec3 sand = texture2D(map, vMapUv*4.1).rgb;
      diffuseColor.rgb *= clamp(vec3(.34) + grit*1.94 + sand*.87, .46, 1.67);`,
        );
        if (!volcanic) return;
        shader.uniforms["lavaTime"] = lavaTime;
        shader.vertexShader =
          "varying vec3 basalt;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nbasalt = position;",
          );
        shader.fragmentShader =
          noise +
          "\nvarying vec3 basalt;\nuniform float lavaTime;\n" +
          shader.fragmentShader.replace(
            "#include <emissivemap_fragment>",
            /* glsl */ `
          #include <emissivemap_fragment>
          if (basalt.y < 1.6 && vColor.r < .105) {
            vec2 cell = basalt.xz * .73 + basalt.y * vec2(.32,.71);
            float n = noise(cell) + .34*noise(cell*2.7) + .12*noise(cell*7.3);
            float vein = abs(n-.57);
            float intensity = smoothstep(.48,.84,noise(cell*.51)) * (1.-smoothstep(.12,1.6,basalt.y));
            // Heat travels along the joints in slow waves.
            intensity *= .72 + .62*noise(basalt.xz*.21 - lavaTime*vec2(.42,.27));
            float fissure = (1.-smoothstep(.003,.021,vein)) + .27*(1.-smoothstep(.0,.12,vein));
            diffuseColor.rgb *= clamp(.4 + grit.r*2.3 + n*.57,.48,1.46);
            totalEmissiveRadiance += vec3(1.,.115,.006) * (intensity*fissure + .37*smoothstep(.2,3.6,-basalt.y));
          }`,
          );
      }}
    />
  );
}
export function Skylight() {
  return (
    <mesh frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[1, 24, 12]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        vertexShader={`
      varying vec3 dir;
      void main(){dir=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}
    `}
        fragmentShader={`
      varying vec3 dir;
      float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float n(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(dir);
        float t=clamp(d.y,0.,1.);
        vec3 sky=mix(vec3(.85,.88,.915),vec3(.05,.20,.52),pow(t,.48));
        vec2 p=3.5*d.xz/(t+.14);
        float a=.58,cloud=0.;
        for(int i=0;i<6;i++){cloud+=a*n(p);p=mat2(1.7,1.24,-1.24,1.7)*p;a*=.48;}
        sky=mix(sky,vec3(.94,.956,1.)*(.32+.86*cloud),smoothstep(.51,.78,cloud)*smoothstep(0.,.18,t));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }
    `}
      />
    </mesh>
  );
}
export function Brazier({ x, z }: { x: number; z: number }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 8 + x;
    ref.current!.scale.y = 1 + Math.sin(t) * 0.14 + Math.cos(3 * t) * 0.09;
    ref.current!.rotation.y = t * 0.2;
  });
  return (
    <group position={[x, 1.76, z]}>
      <group ref={ref}>
        {[0, 1, 2, 3].map((i) => (
          <mesh
            key={i}
            position={[Math.cos(i * 2) * 0.19, 0.45, Math.sin(i * 2) * 0.21]}
            rotation-z={0.24 * Math.sin(i * 2)}
          >
            <coneGeometry args={[0.26, i === 3 ? 1.6 : 1, 6]} />
            <meshBasicMaterial color={i % 2 ? "#ff5b0c" : "#ffca39"} />
          </mesh>
        ))}
      </group>
      <pointLight color="#ff720b" intensity={13} distance={4} position-y={0.41} />
    </group>
  );
}
