/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { LOW_QUALITY } from "@/game/engine/quality";
import { stormLight, windTime } from "../time/atmosphere";
import { rainLevel, sceneLighting as light } from "@/game/time/lighting";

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
  const noise = useMemo(cloudNoise, []);
  const resources = useMemo(
    () => ({
      dome: new THREE.SphereGeometry(1, 24, 12),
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
          moonColor: { value: new THREE.Color("#c4d5e8") },
          visibility: { value: new THREE.Vector2() },
          // Same angular radii as the previous 2.6 m and 1.9 m spheres seen from 175 m.
          discCos: {
            value: new THREE.Vector2(
              Math.sqrt(1 - (2.6 / 175) ** 2),
              Math.sqrt(1 - (1.9 / 175) ** 2),
            ),
          },
          rain: rainLevel,
          drift: { value: 0 },
          noiseMap: { value: noise },
          flash: stormLight,
        },
        vertexShader: `varying vec3 ray;
          void main() {
            ray=position;
            // The sky only follows camera rotation. All its pixels lie at the far plane.
            vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
            gl_Position=clip.xyww;
          }`,
        fragmentShader: `varying vec3 ray;
          uniform vec3 horizonColor,topColor,cloudColor,sunColor,moonColor,sunDirection;
          uniform vec2 visibility,discCos;
          uniform sampler2D noiseMap;
          uniform float drift, rain, flash;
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
            float alignment=dot(dir,sunDirection);
            float sun=max(0.,alignment);
            float daylight=smoothstep(-.08,.13,sunDirection.y);
            float direct=daylight*(1.-rain);
            float lowSun=1.-smoothstep(.04,.52,abs(sunDirection.y));
            vec3 sky=mix(horizonColor,topColor,1.-exp(-h*4.2));
            // Warm, shallow light at the sunward horizon. The opposite ridge stays cool.
            float band=lowSun*exp(-h*6.)*(1.-rain);
            sky=mix(sky,vec3(.82,.21,.075),band*sun*sun*.52);
            sky+=sunColor*direct*(.34*pow(sun,8.)+1.2*pow(sun,135.));
            if(visibility.y>0.) {
              float moon=max(0.,-alignment);
              sky+=moonColor*visibility.y*(.046*pow(moon,32.)+.19*pow(moon,640.));
              // Fixed celestial coordinates keep the stars behind the moving cloud layer.
              vec2 stars=dir.xz/(1.+h)*188.;
              vec2 cell=floor(stars);
              float seed=texture2D(noiseMap,(cell+.5)/256.).r;
              float radius=clamp(length(fwidth(stars))*.55,.19,.46);
              float point=(1.-smoothstep(0.,radius,length(fract(stars)-.5)))*.022/(radius*radius);
              sky+=vec3(.86,.93,1.)*point*smoothstep(.948,1.,seed)*visibility.y*smoothstep(.06,.32,h);
            }
            if(h>.012) {
              vec2 p=dir.xz*1.32/(h+.055)+vec2(drift,3.6);
              float field=coverage(p);
              float alpha=smoothstep(.52,.67,field+rain*.19)*smoothstep(.015,.13,h);
              float thickness=smoothstep(.48,.78,field);
              vec3 cloud=cloudColor*mix(1.32,.52,thickness)*mix(.32,1.,daylight);
              cloud+=sunColor*direct*pow(sun,12.)*(1.-thickness)*.88;
              sky=mix(sky,cloud,alpha*mix(.7,.96,daylight));
              if(direct>.04 && sun>.62){
                vec2 radial=dir.xz-sunDirection.xz;
                float ray=sin(28.*atan(radial.x,radial.y)+drift*2.);
                sky+=sunColor*direct*pow(sun,9.)*smoothstep(.32,.84,ray)*.075*(1.-alpha);
              }
              sky+=flash*vec3(.18,.24,.37)*alpha*max(0.,dot(dir,vec3(.6,.7,-.38)));
            }
            gl_FragColor=vec4(sky,1.);
            #include <tonemapping_fragment>
            // Keep both discs in the opaque sky pass. Even a ridge kilometres away
            // must cover the disc and its glow wherever it interrupts the horizon.
            float edge=max(.5*fwidth(alignment),1.e-7);
            vec2 discs=smoothstep(discCos-edge,discCos+edge,vec2(alignment,-alignment))*visibility;
            gl_FragColor.rgb=mix(gl_FragColor.rgb,sunColor,discs.x);
            gl_FragColor.rgb=mix(gl_FragColor.rgb,moonColor,discs.y);
            #include <colorspace_fragment>
          }`,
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
  useFrame(() => {
    resources.sky.uniforms["drift"]!.value = windTime.value * 0.015;
    resources.sky.uniforms["visibility"]!.value.set(
      light.sunVisibility,
      light.moonVisibility * 0.75,
    );
  });
  return (
    <mesh
      name="TimeOfDaySky"
      geometry={resources.dome}
      material={resources.sky}
      frustumCulled={false}
      renderOrder={-100}
      userData={{ ignoreCameraCollision: true }}
    />
  );
}
