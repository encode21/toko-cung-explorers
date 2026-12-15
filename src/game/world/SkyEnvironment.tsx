/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LOW_QUALITY } from "@/game/engine/quality";
import { sceneLighting as light } from "@/game/time/lighting";

// One repeatable noise tile shared by all cloud layers. Project onto a high
// horizontal plane so the clouds recede towards the horizon as the camera turns.
function cloudNoise() {
  const pixels = new Uint8Array(256 * 256);
  let seed = 431;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const map = new THREE.DataTexture(pixels, 256, 256, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function SkyEnvironment() {
  const root = useRef<THREE.Group>(null);
  const sun = useRef<THREE.Mesh>(null);
  const moon = useRef<THREE.Mesh>(null);
  const noise = useMemo(cloudNoise, []);
  const resources = useMemo(
    () => ({
      dome: new THREE.SphereGeometry(190, 24, 12),
      disc: new THREE.SphereGeometry(1, 16, 8),
      sky: new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          topColor: { value: light.top },
          horizonColor: { value: light.horizon },
          cloudColor: { value: light.cloud },
          sunDirection: { value: light.direction },
          sunColor: { value: light.sun },
          drift: { value: 0 },
          noiseMap: { value: noise },
        },
        vertexShader: `varying vec3 ray;
          void main() {
            ray=position;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: `varying vec3 ray;
          uniform vec3 horizonColor,topColor,cloudColor,sunColor,sunDirection;
          uniform sampler2D noiseMap;
          uniform float drift;
          float coverage(vec2 p){
            float v=0., weight=.52;
            for(int i=0;i<${LOW_QUALITY ? 3 : 5};i++){
              v+=texture2D(noiseMap,p/256.).r*weight;
              p=mat2(1.72,1.15,-1.15,1.72)*p+vec2(19.,7.);
              weight*=.51;
            }
            return v;
          }
          void main(){
            vec3 dir=normalize(ray);
            float h=max(0.,dir.y);
            float sun=max(0.,dot(dir,sunDirection));
            float daylight=smoothstep(-.02,.12,sunDirection.y);
            vec3 sky=mix(horizonColor,topColor,smoothstep(0.,.34,h));
            sky+=sunColor*daylight*(.21*pow(sun,9.)+.86*pow(sun,115.));
            if(h>.012) {
              vec2 p=dir.xz*1.32/(h+.055)+vec2(drift,3.6);
              float field=coverage(p);
              float alpha=smoothstep(.5,.62,field)*smoothstep(.015,.105,h);
              vec3 cloud=cloudColor*mix(1.28,.77,smoothstep(.53,.84,field));
              cloud+=sunColor*daylight*pow(sun,14.)*.45;
              sky=mix(sky,cloud,alpha*mix(.48,.96,daylight));
            }
            gl_FragColor=vec4(sky,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
      sun: new THREE.MeshBasicMaterial({
        color: "#fff1cf",
        fog: false,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      moon: new THREE.MeshBasicMaterial({
        color: "#c4d5e8",
        fog: false,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    }),
    [noise],
  );
  useEffect(() => {
    return () => {
      noise.dispose();
      Object.values(resources).forEach((resource) => resource.dispose());
    };
  }, [resources, noise]);
  useFrame(({ camera }, delta) => {
    if (!root.current || !sun.current || !moon.current) return;
    root.current.position.copy(camera.position);
    resources.sky.uniforms["drift"]!.value += Math.min(delta, 0.1) * 0.015;
    sun.current.position.copy(light.direction).multiplyScalar(175);
    sun.current.visible = light.sunVisibility > 0;
    resources.sun.opacity = light.sunVisibility;
    resources.sun.color.copy(light.sun);
    moon.current.position.copy(light.direction).multiplyScalar(-175);
    moon.current.visible = light.moonVisibility > 0;
    resources.moon.opacity = light.moonVisibility * 0.75;
  });
  return (
    <group ref={root} name="TimeOfDaySky" userData={{ ignoreCameraCollision: true }}>
      <mesh geometry={resources.dome} material={resources.sky} renderOrder={-100} />
      <mesh
        ref={sun}
        geometry={resources.disc}
        material={resources.sun}
        scale={2.6}
        renderOrder={-90}
      />
      <mesh
        ref={moon}
        geometry={resources.disc}
        material={resources.moon}
        scale={1.9}
        renderOrder={-90}
      />
    </group>
  );
}
