/** @jsxImportSource @/game/jsx */
import { surfShader, tideTime } from "./shoreline";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { CITY_LAND, CITY_WATERLINE, type WaterBody } from "./model";
import { OCEAN_SCALE } from "./wave-contact";
import { MOUNTAIN_COAST } from "../mountain/model";
import { sceneLighting } from "../time/lighting";
import { moonlight } from "../time/atmosphere";
import { reducedMotion } from "../vehicles/visual";
/** Analytic depth matches the existing shore/pond beds; no reflection or fluid simulation. */
/** `shore` (minX, maxX, minZ, maxZ): an ocean around a rectangular shoreline instead of the city coast. */
export function WaterMaterial({
  body,
  shore,
  depthMap,
  lagoon: requestedLagoon = false,
  colors,
  source,
  horizon = 0,
}: {
  horizon?: number;
  source?: T.MeshStandardMaterial;
  body: WaterBody;
  shore?: [number, number, number, number] | undefined;
  lagoon?: boolean;
  depthMap?: T.DataTexture | undefined;
  /** [shallow, deep] tint; defaults to the clear sea/lake blue-green. */
  colors?: [string, string];
}) {
  const lagoon = requestedLagoon && !!depthMap && !!source;
  const value = useMemo(() => {
    const ocean = body.kind === "ocean";
    const m = new T.MeshStandardMaterial({
      color: "#ffffff",
      roughness: source?.normalMap ? 0.19 : 0.32,
      metalness: 0.06,
      transparent: lagoon || !ocean,
      opacity: ocean ? 1 : 0.88,
      depthWrite: ocean && !lagoon,
    });
    const time = { value: 0 };
    m.name = source ? "OceanWaves" : "CartoonWater";
    m.userData["time"] = time;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        waterTime: time,
        moonLight: moonlight,
        waterSun: { value: sceneLighting.direction },
        tideTime,
        oceanReach: {
          value: horizon / OCEAN_SCALE[0],
        },
        seaNormal: { value: source?.normalMap },
        seaColor: { value: source?.map },
        waterCenter: { value: new T.Vector2(body.x, body.z) },
        waterRadius: { value: new T.Vector2(ocean ? 12 : body.rx, ocean ? 12 : body.rz) },
        waterDepth: { value: body.depth },
        waterOcean: { value: ocean ? 1 : 0 },
        waterMountain: { value: "mountain" in body ? 1 : 0 },
        waterShoreZ: { value: MOUNTAIN_COAST.shoreZ },
        waterShoreRect: { value: new T.Vector4(...(shore ?? [0, 0, 0, 0])) },
        waterShoreOn: { value: shore ? 1 : 0 },
        waterLand: {
          value: CITY_LAND.map((b) => new T.Vector4(b.minX, b.maxX, b.minZ, b.maxZ)),
        },
        // City coast is dry sand until the waterline; foam and depth start there.
        waterCoastShift: { value: ocean && !shore && !("mountain" in body) ? CITY_WATERLINE : 0 },
        waterShallow: { value: new T.Color(colors?.[0] ?? (source ? "#74d8c4" : "#8bd4c1")) },
        waterDeep: { value: new T.Color(colors?.[1] ?? (source ? "#12587a" : "#358fae")) },
      });
      shader.vertexShader = "varying vec2 waterXZ;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nwaterXZ=(modelMatrix*vec4(transformed,1.)).xz;",
      );
      if (source) {
        shader.vertexShader = "uniform float oceanReach;\n" + shader.vertexShader;
        // Keep the original 32x32 waves near the pier. Stretch only the outer
        // rows to the horizon so there is no second plane or seam in the sea.
        shader.vertexShader = shader.vertexShader.replace(
          "#include <morphtarget_vertex>",
          `
          #include <morphtarget_vertex>
          vec2 edge=smoothstep(vec2(8200.,14200.),vec2(11000.,19000.),abs(transformed.xy));
          transformed.xy+=sign(transformed.xy)*edge*edge*oceanReach;
          transformed.z*=1.-max(edge.x,edge.y);
          waterXZ=(modelMatrix*vec4(transformed,1.)).xz;
        `,
        );
      }
      if (depthMap) shader.uniforms["shoreDepth"] = { value: depthMap };
      shader.fragmentShader =
        `${depthMap ? "uniform sampler2D shoreDepth;" : ""}
    varying vec2 waterXZ;
    uniform float waterTime; uniform vec2 waterCenter; uniform vec2 waterRadius; uniform vec4 waterLand[${CITY_LAND.length}];
    uniform float waterDepth; uniform float waterOcean; uniform float waterMountain; uniform float waterShoreZ; uniform vec4 waterShoreRect; uniform float waterShoreOn; uniform float waterCoastShift; uniform vec3 waterShallow; uniform vec3 waterDeep;
   ` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    float coast=10000.;
    for(int i=0;i<${CITY_LAND.length};i++){
      vec4 b=waterLand[i];
      vec2 edge=max(b.xz-waterXZ,waterXZ-b.yw);
      float dist=max(edge.x,edge.y);
      if(i==${CITY_LAND.length - 1} && waterXZ.x<b.x+7. && edge.y> -7.) dist=length(edge+7.)-7.;
      coast=min(coast,dist);
    }
    if(waterMountain>.5) coast=waterXZ.y-waterShoreZ;
    if(waterShoreOn>.5) coast=max(max(waterShoreRect.x-waterXZ.x,waterXZ.x-waterShoreRect.y),max(waterShoreRect.z-waterXZ.y,waterXZ.y-waterShoreRect.w));
    ${
      depthMap
        ? `
    vec2 shoreUV = (waterXZ - waterShoreRect.xz) / (waterShoreRect.yw - waterShoreRect.xz);
    vec2 shoreSample = texture2D(shoreDepth,shoreUV).rg;
    coast = (shoreSample.r * 255. - 64.) * .5;
    if(coast < -3.) discard;
    `
        : ""
    }
    float slope=waterOcean>.5?(coast-waterCoastShift)/(12.-waterCoastShift):(1.-length((waterXZ-waterCenter)/waterRadius))/.6;
    float depth=clamp(slope,0.,1.);
    float swell=sin(waterXZ.x*.74+waterXZ.y*1.18+waterTime*.8);
    float crossWave=sin(-waterXZ.x*1.31+waterXZ.y*.44-waterTime*1.05);
    float wave=swell+crossWave*.55+sin(waterXZ.x*2.7+waterXZ.y*1.9+waterTime*1.4)*.2;
    float wash=sin(depth*85.-waterTime*1.4+swell*.6)*.5+.5;
    float foam=(1.-smoothstep(.008,.065,depth))*(.2+.45*wash);
    float glint=pow(max(0.,wave/1.75),10.)*.16;
    diffuseColor.rgb=mix(waterShallow,waterDeep,smoothstep(0.,.85,depth))*(1.+wave*.025)+vec3(glint);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.98,.91),max(0.,foam));
   `,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal=normalize(normal+vec3(cos(waterXZ.x*.74+waterXZ.y*1.18+waterTime*.8)*.075,cos(-waterXZ.x*1.31+waterXZ.y*.44-waterTime*1.05)*.055,0.));\nfloat waterFresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.75,.8),waterFresnel*.22);",
      );
      if (source) {
        // Both maps are packed in the lower-right corner of the source atlas.
        shader.fragmentShader =
          `
          ${surfShader}
          uniform sampler2D seaNormal;
          uniform sampler2D seaColor;
          vec2 seaUV(vec2 p){return vec2(.707,.832)+abs(fract(p)*2.-1.)*vec2(.288,.162);}
        ` +
          shader.fragmentShader.replace(
            "#include <normal_fragment_maps>",
            `
          #include <normal_fragment_maps>
          vec2 uvA=seaUV(waterXZ/vec2(32.,21.)+waterTime*vec2(.009,.014));
          vec2 uvB=seaUV(vec2(.8*waterXZ.x+.6*waterXZ.y,.6*waterXZ.x-.8*waterXZ.y)/vec2(19.,12.)-waterTime*vec2(.017,.013));
          vec2 ripples=(texture2D(seaNormal,uvA).rg+texture2D(seaNormal,uvB).rg-vec2(1.004))*4.6;
          ${
            depthMap
              ? `
          float fade=smoothstep(40.,240.,length(vViewPosition));
          ripples *= 1.-fade;
          normal=normalize(mix(normal,viewMatrix[1].xyz,fade));`
              : ""
          }
          normal=normalize(normal+mat3(viewMatrix)*vec3(ripples.x,0.,ripples.y));
          vec3 tint=texture2D(seaColor,uvA).rgb;
          float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          diffuseColor.rgb*=.76+tint.g*.84;
          ${
            lagoon
              ? `
          // Clear resort water. Keep the reefs visible nearby, then blend to open sea.
          float deep=smoothstep(.08,.79,shoreSample.g);
          vec3 aqua=mix(vec3(.028,.74,.64),vec3(.006,.16,.33),deep);
          diffuseColor.rgb=mix(diffuseColor.rgb,aqua,.76);
          // Look through the lagoon near the swimmer. Grazing views still catch reflections.
          float openWater = smoothstep(10.,26.,length(vViewPosition));
          diffuseColor.a=mix(.35+.14*deep,1.,max(openWater,fresnel));`
              : depthMap
                ? `
          // Shallow shelf, broken white lines on the reef and open water beyond.
          float shelf=shoreSample.g*510.;
          float shelfNoise=tideNoise(waterXZ*.024);
          float reef=shelf + 65.*tideNoise(waterXZ*.004) + 9.*shelfNoise;
          float reefGrain=tideNoise(waterXZ*.27);
          vec3 lagoon=mix(vec3(.004,.18,.24),vec3(.018,.34,.34),shelfNoise);
          lagoon*=.72+.55*reefGrain;
          vec3 sea=mix(lagoon,vec3(.001,.036,.092),smoothstep(135.,360.,reef));
          diffuseColor.rgb=mix(diffuseColor.rgb,sea,.68+.31*fade);
          // Southerly swell dissipates inside the sheltered bay.
          float exposure=smoothstep(.605,.661,shoreUV.y);
          float roll=reef+sin(tideTime*1.4+reef*.1)*3.+reefGrain*5.;
          float crest=1.-smoothstep(1.,6.,abs(roll-150.));
          crest+=.65*(1.-smoothstep(1.,4.,abs(roll-161.)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.98,.96),exposure*crest*smoothstep(.18,.72,shelfNoise));
          `
                : ""
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.76,.87),fresnel*${depthMap ? ".055" : ".52"});
          float bed=waterMountain>.5 ? -3.*smoothstep(0.,1.,slope)
                    : waterShoreOn>.5 ? -3.*coast/14. : -(waterDepth+.04)*(coast-waterCoastShift)/12.;
          if(bed> -1.6){
            normal=normalize(mix(viewMatrix[1].xyz,normal,smoothstep(.06,.45,-bed)));
            vec3 surge=shoreWash(diffuseColor.rgb,waterXZ,bed);
            diffuseColor.rgb=mix(diffuseColor.rgb,surge,smoothstep(-1.6,-.55,bed));
          }
        `,
          );
      }
      shader.fragmentShader =
        "uniform float moonLight; uniform vec3 waterSun;\n" +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
        vec3 towards=mat3(viewMatrix)*waterSun;
        vec3 reflected=reflect(-normalize(vViewPosition),normal);
        float lobe=dot(reflected,towards);
        float glimmer=pow(max(0.,-lobe),42.);
        totalEmissiveRadiance+=vec3(.27,.46,.76)*moonLight*glimmer;
        float dusk=smoothstep(0.,.09,waterSun.y)*(1.-smoothstep(.12,.42,waterSun.y));
        totalEmissiveRadiance+=vec3(.76,.31,.085)*dusk*pow(max(0.,lobe),50.);`,
        );
    };
    m.customProgramCacheKey = () =>
      lagoon
        ? "ocean-resort"
        : depthMap
          ? "ocean-island"
          : source
            ? "ocean-glb"
            : "cartoon-water-v3";
    return { m, time };
  }, [body, shore, depthMap, lagoon, colors, source, horizon]);
  useEffect(() => () => value.m.dispose(), [value]);
  useFrame(({ clock }) => {
    value.time.value = reducedMotion() ? 0 : clock.elapsedTime;
    if (source) tideTime.value = value.time.value;
  });
  return <primitive object={value.m} attach="material" />;
}
