import * as T from "three";
import { LOW_QUALITY } from "../engine/quality";
import { sceneLighting } from "../time/lighting";
import { tideTime } from "./shoreline";
import { gridStep, lakeScale, swellFunction, waveShader } from "./wave-contact";

export const skyRadiance = { value: null as T.CubeTexture | null };
export const shutter = { value: new T.Vector3() };

// Seamless normal slopes in RG and roughness in B. Mipmaps soften the small
// highlights before the ripples become sub-pixel at grazing angles.
function rippleMap() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x * Math.PI * 2) / size,
        v = (y * Math.PI * 2) / size;
      const a = 6 * u + 4 * v + Math.sin(3 * v - u) * 1.8;
      const b = 11 * v - 3 * u + Math.cos(4 * u + v) * 2;
      const c = 19 * u + 23 * v + 3 * Math.sin(6 * u - 5 * v);
      const i = 4 * (x + y * size);
      pixels[i] = 128 + 60 * Math.cos(a) - 24 * Math.cos(b) + 28 * Math.cos(c);
      pixels[i + 1] = 128 + 40 * Math.cos(a) + 53 * Math.cos(b) + 30 * Math.cos(c);
      pixels[i + 2] = 120 + 58 * Math.sin(a) + 34 * Math.sin(b) + 24 * Math.sin(c);
      pixels[i + 3] = 255;
    }
  }
  const map = new T.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}
let ripples: T.DataTexture;

// Shared by the coastal sea, Patenggang and the swimming oceans. The host
// supplies the shoreline tint and a waterXZ varying in world coordinates.
export function applyWaves(shader: T.WebGLProgramParametersWithUniforms, lake = false) {
  Object.assign(shader.uniforms, {
    tideTime,
    skyRadiance,
    shutter,
    rippleMap: { value: (ripples ??= rippleMap()) },
    skyHorizon: { value: sceneLighting.horizon },
    skySun: { value: sceneLighting.direction },
  });
  const step = gridStep(LOW_QUALITY);
  shader.vertexShader =
    waveShader +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
    vec2 centre=floor(cameraPosition.xz/${step}+.5)*${step};
    transformed.xy+=(centre-modelMatrix[3].xz)*vec2(1.,-1.);
    transformed.z+=surfaceHeight(centre+position.xy*vec2(1.,-1.))*${lake ? lakeScale : "1."};`,
    );
  shader.fragmentShader =
    `
    ${swellFunction}
    uniform samplerCube skyRadiance;
    uniform sampler2D rippleMap;
    uniform vec3 skyHorizon,skySun,shutter;
    vec3 rippleSample(vec2 uv, vec2 motion) {
      vec3 sample0=texture2D(rippleMap,uv).rgb;
      ${
        LOW_QUALITY
          ? ""
          : `
      // Integrate the camera shutter along the motion of the surface.
      sample0=(sample0*2.+texture2D(rippleMap,uv+motion).rgb+texture2D(rippleMap,uv-motion).rgb)*.25;`
      }
      return sample0;
    }
  ` +
    shader.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
    mat2 turn=mat2(.8,.6,-.6,.8);
    vec3 gust=texture2D(rippleMap,waterXZ/117.+tideTime*vec2(2.,1.)/256.).rgb;
    vec2 flow=waterXZ+(gust.rg-.5)*1.4;
    vec3 layerA=rippleSample(flow/18.+tideTime*vec2(5.,-3.)/256.,shutter.xz/36.);
    vec3 layerB=rippleSample(turn*flow/8.3+tideTime*vec2(7.,-11.)/256.,turn*shutter.xz/16.6);
    vec2 ripple=layerA.rg-.5+(layerB.rg-.5)*turn;
    float grain=(layerA.b+layerB.b)*.5;
    float range=length(vViewPosition);
    float detail=1.-smoothstep(49.,145.,range);
    float resolved=1.-smoothstep(1.,6.,length(fwidth(waterXZ)));
    vec3 swell=swellAt(waterXZ,tideTime)*resolved*${lake ? lakeScale : "1."};
    float waveCrest=detail*smoothstep(.025,.21,swell.x)*(.25+.75*gust.b);
    float whitecap=detail*smoothstep(.118,.208,swell.x)*smoothstep(.62,.94,grain+.32*gust.b);
    roughnessFactor=.115+.23*grain+.14*whitecap;
    diffuseColor.rgb*=.76+.44*grain;
    diffuseColor.rgb+=vec3(.012,.105,.085)*waveCrest;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.97,.95),whitecap*.91);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
    vec2 waveSlope=-swell.yz*(.26+.74*detail)+ripple*mix(.18,.064,smoothstep(20.,185.,range));
    vec3 waterNormal=normalize(vec3(waveSlope.x,1.,waveSlope.y));
    normal=mat3(viewMatrix)*waterNormal;
    vec3 viewDir=normalize(vViewPosition)*mat3(viewMatrix);
    float fresnel=.024+.976*pow(1.-clamp(dot(viewDir,waterNormal),0.,1.),5.);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
    vec3 reflectedSky=textureCube(skyRadiance,reflect(-viewDir,waterNormal)).rgb;
    outgoingLight=mix(outgoingLight,reflectedSky,fresnel*(1.-.76*whitecap)*${lake ? ".25" : ".64"});
    ${
      lake
        ? `float glint=pow(max(.0,dot(reflect(-viewDir,waterNormal),skySun)),55.);
    outgoingLight+=reflectedSky*(.33*glint+.11*smoothstep(.54,.79,grain));`
        : ""
    }
    // Cool the deeper water and warm the brightest sun glints.
    outgoingLight*=mix(vec3(.91,1.03,1.08),vec3(1.04,1.01,.95),smoothstep(.16,.9,outgoingLight.g));
    ${
      LOW_QUALITY
        ? ""
        : `
    // Integrate patchy low mist along the camera-to-water segment.
    float opticalDepth=0.;
    for(int i=0;i<5;i++){
      vec3 p=viewDir*range*(float(i)+.5)/5.;
      float density=texture2D(rippleMap,(waterXZ+p.xz)/320.+tideTime/256.).b;
      opticalDepth+=exp(-abs(p.y)*.16)*density;
    }
    outgoingLight=mix(outgoingLight,skyHorizon,1.-exp(-opticalDepth*min(range,450.)*.00037));`
    }
    #include <opaque_fragment>`,
      );
}
