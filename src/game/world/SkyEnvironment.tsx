/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LOW_QUALITY } from "@/game/engine/quality";
import { highland, lowSun, morning, stormLight, windTime } from "../time/atmosphere";
import { rainLevel, sceneLighting as light } from "@/game/time/lighting";

import { cloudNoise } from "../time/cloud-noise";

export function SkyEnvironment() {
  const noise = useMemo(cloudNoise, []);
  const resources = useMemo(
    () => ({
      dome: new THREE.SphereGeometry(1, 24, 12),
      sky: new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        // Solid at alpha 1. Shares one program with the sun patch below.
        blending: THREE.CustomBlending,
        // Keep the canvas opaque where the patch fades, or the white page shines through as a ring.
        blendSrcAlpha: THREE.OneFactor,
        uniforms: {
          patchOnly: { value: 0 },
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
          highland,
          morning,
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
          uniform float drift, rain, flash, highland, morning, patchOnly;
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
            if(patchOnly>0. && alignment<.992) discard;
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
            // Two ridgelines beyond the streamed foothills. Sky-space azimuth
            // keeps their silhouettes fixed while the camera orbits the convoy.
            float exposed=1.;
            vec2 profile=vec2(1.);
            if(highland>0.){
              float glow=lowSun*(.46*pow(sun,6.)+1.7*pow(sun,60.)+2.1*pow(sun,520.));
              vec3 haze=mix(horizonColor,vec3(1.,.86,.66),lowSun*.46)+glow*sunColor;
              sky+=glow*sunColor;
              if(dir.y<.52){
                for(int i=0;i<2;i++){
                  vec2 q=mix(dir.xz,normalize(dir.xz),morning)*(5.+float(i)*3.)+float(i)*27.;
                  float mountain=coverage(q);
                  float ridge=.052+.34*mountain-float(i)*.108;
                  float dawnRidge=.068+.395*mountain-.078*float(i)-.114*pow(sun,18.);
                  ridge=mix(ridge,dawnRidge,morning);
                  float edge=smoothstep(ridge-.005,ridge+.002,dir.y);
                  profile[i]=edge;
                  float density=smoothstep(.02,.19,h);
                  vec3 blue=mix(haze,topColor*vec3(.42,.58,.61),density*(.54+.28*float(i)));
                  blue+=sunColor*glow*.23;
                  sky=mix(sky,blue,highland*(1.-edge)*(1.-rain*.76));
                  exposed*=mix(1.,edge,highland);
                }
                sky=mix(sky,haze,highland*exp(-h*12.));
              }
            }
            gl_FragColor=vec4(sky,1.);
            #include <tonemapping_fragment>
            gl_FragColor.rgb=mix(gl_FragColor.rgb,horizonColor,highland*(1.-smoothstep(.0,.15,h))*(1.-pow(sun,10.)));
            // Roll off the halo before the disc so only its core can reach white.
            if(morning>0.) {
              float halo=pow(sun,4.)*.34+pow(sun,21.)*.54+pow(sun,154.)*.44;
              vec3 air=mix(topColor,vec3(1.,.87,.68),clamp(halo,0.,1.));
              vec3 lit=mix(gl_FragColor.rgb,air,.64*smoothstep(.03,.36,h));
              lit=mix(horizonColor,lit,smoothstep(-.03,.115,h));
              lit=min(lit,vec3(.9,.84,.75)+vec3(.065,.111,.18)*pow(sun,70.));
              // Pale blue back ridge, darker foothills. Dissolve the bases
              // into the same horizon used by the scene fog.
              vec3 farRidge=mix(vec3(.42,.54,.62),vec3(.84,.79,.72),pow(sun,7.));
              vec3 nearRidge=mix(vec3(.23,.36,.42),vec3(.77,.69,.6),pow(sun,11.));
              vec3 base=mix(horizonColor,vec3(.99,.914,.813),pow(sun,5.));
              lit=mix(lit,mix(base,farRidge,smoothstep(.012,.305,h)),1.-profile.x);
              lit=mix(lit,mix(base,nearRidge,smoothstep(.014,.265,h)),1.-profile.y);
              gl_FragColor.rgb=mix(gl_FragColor.rgb,lit,morning);
            }
            // Keep both discs in the opaque sky pass. Even a ridge kilometres away
            // must cover the disc and its glow wherever it interrupts the horizon.
            float edge=max(.5*fwidth(alignment),1.e-7);
            vec2 halo=discCos-vec2(.00084*lowSun,0.);
            vec2 discs=smoothstep(halo-edge,halo+edge,vec2(alignment,-alignment))*visibility*exposed;
            gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,1.,.986),discs.x);
            gl_FragColor.rgb=mix(gl_FragColor.rgb,moonColor,discs.y);
            #include <colorspace_fragment>
            if(patchOnly>0.) gl_FragColor.a=smoothstep(.992,.999,alignment);
          }`,
      }),
    }),
    [noise],
  );
  // Morning mist covers the whole view. Redraw the bare sky around the sun at the far plane,
  // so the disc stays crisp without cutting a dark hole into a hill in front of it.
  const patch = useMemo(() => {
    const material = resources.sky.clone();
    material.uniforms = { ...resources.sky.uniforms, patchOnly: { value: 1 } };
    material.transparent = true;
    return material;
  }, [resources]);
  const sunPatch = useRef<THREE.Mesh>(null);
  useEffect(() => () => patch.dispose(), [patch]);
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
    if (sunPatch.current) sunPatch.current.visible = lowSun.value > 0.02;
  });
  return (
    <>
      <mesh
        name="TimeOfDaySky"
        geometry={resources.dome}
        material={resources.sky}
        frustumCulled={false}
        renderOrder={-100}
        userData={{ ignoreCameraCollision: true }}
      />
      {!LOW_QUALITY && (
        <mesh
          ref={sunPatch}
          name="SunPatch"
          visible={false}
          geometry={resources.dome}
          material={patch}
          frustumCulled={false}
          renderOrder={4}
          userData={{ ignoreCameraCollision: true }}
        />
      )}
    </>
  );
}
