import { MeshStandardMaterial } from "three";
import { wetness, sunVeil, windTime } from "../time/atmosphere";
import { sceneLighting } from "../time/lighting";
import { SNOW_ENABLED, snowShader } from "./snow";
import { SEMANGGI } from "./semanggi";
import { ROAD_SEGMENTS } from "./outdoor-layout";

// The guide follows the shared street plan, so it cannot drift when a road moves.
const guideDistance = ROAD_SEGMENTS.map((r) => {
  const across =
    r.axis === "x" ? `pavingXZ.y-(${r.z.toFixed(2)})` : `pavingXZ.x-(${r.x.toFixed(2)})`;
  const along =
    r.axis === "x" ? `pavingXZ.x-(${r.x.toFixed(2)})` : `pavingXZ.y-(${r.z.toFixed(2)})`;
  return `if(abs(${along})<${(r.length / 2).toFixed(2)}) guide=min(guide,abs(abs(${across})-${(r.width / 2 + 1).toFixed(2)}));`;
}).join("\n");

/** Two-tone square tiles with a darker band every fifth row, for town plazas and shop walks. */
export function plazaMaterial() {
  const material = new MeshStandardMaterial({ roughness: 0.8 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 plazaXZ;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        plazaXZ=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xz;`,
      );
    shader.fragmentShader =
      snowShader +
      "varying vec2 plazaXZ;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 tile=plazaXZ/.8, cell=floor(tile), edge=fract(tile);
        vec2 aa=max(fwidth(tile),vec2(.001));
        float fade=1.-smoothstep(.3,1.,max(aa.x,aa.y));
        vec2 joint=smoothstep(vec2(.012),vec2(.012)+aa,min(edge,1.-edge));
        float band=max(step(4.,mod(cell.x,5.)),step(4.,mod(cell.y,5.)));
        float tone=mix(.8+.09*mod(cell.x+cell.y,2.),.56,band)+.09*(snowHash(cell)-.5);
        diffuseColor.rgb*=mix(.76,tone*(.68+.32*joint.x*joint.y),fade);
        diffuseColor.rgb*=.93+.14*snowNoise(plazaXZ*1.7);
        ${
          SNOW_ENABLED
            ? `diffuseColor.rgb=mix(diffuseColor.rgb,snowColor(plazaXZ),
          .8*smoothstep(.6,.74,snowNoise(plazaXZ*.23)*.7+snowNoise(plazaXZ*1.3)*.3));`
            : ""
        }`,
      );
  };
  material.customProgramCacheKey = () => "town-plaza-v1";
  return material;
}

/** World-space brickwork, tactile paving and asphalt aggregate; no repeated image downloads. */
export const SIDEWALK_COLOR = "#998e83";
export function pavingMaterial(color: string, sidewalk: boolean, instanced = false) {
  const material = new MeshStandardMaterial({ color, roughness: sidewalk ? 0.93 : 0.83 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 pavingXZ; varying float curbDistance; varying float roadHalfWidth;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
         #ifdef USE_INSTANCING
           pavingXZ=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xz;
           float sx=length(instanceMatrix[0].xyz), sz=length(instanceMatrix[2].xyz);
           roadHalfWidth=.5*min(sx,sz);
           curbDistance=${sidewalk ? "(position.z+.5)*sz" : "sx<sz ? position.x*sx : position.z*sz"};
         #else
           pavingXZ=(modelMatrix*vec4(transformed,1.)).xz;
           roadHalfWidth=0.;
           curbDistance=normal.y;
         #endif`,
    );
    shader.uniforms["rainLevel"] = wetness;
    shader.uniforms["windTime"] = windTime;
    shader.uniforms["sunVeil"] = sunVeil;
    shader.uniforms["wetSky"] = { value: sceneLighting.horizon };
    shader.fragmentShader =
      (sidewalk
        ? SNOW_ENABLED
          ? snowShader
          : ""
        : "uniform float rainLevel,windTime,sunVeil; uniform vec3 wetSky;\n") +
      `varying vec2 pavingXZ; varying float curbDistance; varying float roadHalfWidth;
float pavingHash(vec2 p){vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float pavingNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(pavingHash(i),pavingHash(i+vec2(1,0)),f.x),mix(pavingHash(i+vec2(0,1)),pavingHash(i+1.),f.x),f.y);}
` +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
    ${
      sidewalk
        ? `
      vec2 brick=pavingXZ/vec2(.36,.18);brick.x+=mod(floor(brick.y),2.)*.5;
      vec2 aa=max(fwidth(brick),vec2(.001));vec2 cell=fract(brick);
      vec2 joint=smoothstep(vec2(.025),vec2(.025)+aa,min(cell,1.-cell));
      float mortar=1.-joint.x*joint.y;
      float shade=.82+.26*pavingHash(floor(brick));
      float fade=1.-smoothstep(.25,.9,max(aa.x,aa.y));
      diffuseColor.rgb*=mix(1.,shade*(1.-mortar*.32),fade);
      diffuseColor.rgb*=.95+.1*pavingNoise(pavingXZ*30.);
      ${instanced ? "float guide=abs(curbDistance-1.);" : `float guide=1000.;${guideDistance}`}
      float guideMask=1.-smoothstep(.19,.21,guide);
      vec2 tile=fract(pavingXZ/.4);float tileJoint=step(.025,min(min(tile.x,1.-tile.x),min(tile.y,1.-tile.y)));
      float ribs=.86+.14*smoothstep(.35,.65,fract((pavingXZ.x+pavingXZ.y)*24.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.405,.085)*ribs*(.82+.18*tileJoint),guideMask);
      ${
        SNOW_ENABLED
          ? `
      float swept=${instanced ? "curbDistance-1." : "guide"}+.9*(snowNoise(pavingXZ*.9)-.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,snowColor(pavingXZ),.95*smoothstep(.75,1.05,swept));
      `
          : ""
      }
    `
        : `
      float gloss=0., wet=0.;
      if(sunVeil>.01){
        float cloud=pavingNoise(pavingXZ*.023+vec2(windTime*.049,0.));
        diffuseColor.rgb*=1.-.18*sunVeil*smoothstep(.36,.79,cloud);
      }
      // Only the upper surface of a non-instanced bridge deck is asphalt.
      ${instanced ? "" : "if (curbDistance>.5) {"}
      float grain=pavingNoise(pavingXZ*17.);
      float aggregate=pavingHash(floor(pavingXZ*52.));
      float micro=1.-smoothstep(.1,.6,max(fwidth(pavingXZ.x),fwidth(pavingXZ.y)));
      diffuseColor.rgb*=.76+.46*grain+.43*(aggregate-.5)*micro;
      diffuseColor.rgb*=.88+.21*pavingNoise(pavingXZ*vec2(.53,.31));
      float seam = abs(pavingNoise(pavingXZ*.79+pavingNoise(pavingXZ*7.1)*.14)-.51);
      diffuseColor.rgb*=1.-.32*(1.-smoothstep(.001,.004+min(.012,fwidth(seam)),seam))*micro;
      // Stagger repairs so their seams never form a continuous grid across an intersection.
      vec2 patchCell = pavingXZ/vec2(7.5,9.);
      float seed = pavingHash(floor(patchCell));
      vec2 border=abs(fract(patchCell)-.5)-vec2(.115+.08*seed,.09+.09*seed);
      float cut=max(border.x,border.y)+.008*(grain-.5);
      float repair = step(.64,seed)*(1.-smoothstep(-.003,.004+fwidth(cut),cut));
      diffuseColor.rgb*=mix(1.,.65+.16*grain,repair);
      gloss=.3*(grain-.5)+.12*repair;
      if(rainLevel>0.){
        float pooling=pavingNoise(pavingXZ*vec2(.43,.63))+.13*grain;
        wet=rainLevel*(.35+.65*smoothstep(.49,.69,pooling));
        diffuseColor.rgb*=1.-wet*.48;
      }
      ${
        instanced
          ? `
      // Two polished wheel paths in each 3.2 m lane, with grit collecting in the gutter.
      // Take abs after interpolation so the lane centre does not inherit two zero edge distances.
      float fromEdge=roadHalfWidth-abs(curbDistance);
      float lateral=abs(mod(fromEdge+.09*(grain-.5),3.2)-1.6);
      float wear=1.-smoothstep(.08,.54,abs(lateral-.79));
      diffuseColor.rgb*=vec3(.88,.94,1.08)*(1.-.17*wear-.32*(1.-smoothstep(.0,.65,fromEdge)));
      gloss+=.3*wear;
      // Recessed rectangular drain grates on the gutter line, every 24 metres.
      float run=pavingXZ.x+pavingXZ.y-fromEdge;
      float grate=(1.-smoothstep(.14,.17,abs(fromEdge-.27)))*(1.-smoothstep(.31,.34,abs(mod(run,24.)-12.)));
      float bars=smoothstep(.32,.43,fract(run*16.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014+.045*bars),grate*micro);
      vec2 viaduct=abs(pavingXZ-vec2(${SEMANGGI.x.toFixed(1)},${SEMANGGI.z.toFixed(1)}));
      float underpass=(1.-smoothstep(7.,13.,viaduct.y))*(1.-smoothstep(11.,17.,viaduct.x));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.65,.69,.79),underpass);`
          : ""
      }
      ${instanced ? "" : "}"}
    `
    }
   `,
    );
    // Tyres polish the wheel paths, so they catch the sky while the coarse stone stays matte.
    if (!sidewalk)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor=mix(clamp(roughnessFactor-gloss,.42,.95),.18,wet);
        float grazing=1.-max(0.,dot(normalize(vViewPosition),normalize(vNormal)));
        totalEmissiveRadiance+=wetSky*wet*wet*grazing*grazing*.21;`,
      );
  };
  material.customProgramCacheKey = () => `city-paving-v2-${sidewalk}-${instanced}`;
  return material;
}
