import * as T from "three";
import { wetness } from "../time/atmosphere";

// Shared by all Bromo tiles and the thin layers of worn ground above them.
export const sandMoisture = { value: 0 };
export const dustStrength = () => Math.max(0, 1 - 1.6 * sandMoisture.value);

// A 16 KiB lookup keeps the same hollows in place as tiles stream in and out.
const size = 128;
const pixels = new Uint8Array(size * size);
let seed = 721;
for (let i = 0; i < pixels.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  pixels[i] = seed >>> 24;
}
export const hollows = new T.DataTexture(pixels, size, size, T.RedFormat);
hollows.wrapS = hollows.wrapT = T.RepeatWrapping;
hollows.minFilter = hollows.magFilter = T.LinearFilter;
hollows.needsUpdate = true;

/** The terrain has a sand mask. Unpaved strips and humps are entirely loose ground. */
export function shadeSand(shader: T.WebGLProgramParametersWithUniforms, terrain: boolean) {
  shader.uniforms["sandMoisture"] = sandMoisture;
  shader.uniforms["hollows"] = { value: hollows };
  const varyings = "varying vec3 worldPoint; varying float worldUp, sandMask;\n";
  shader.vertexShader =
    varyings +
    (terrain ? "attribute float sandCoverage;\n" : "") +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      worldPoint=position; worldUp=abs(normal.y); sandMask=${terrain ? "sandCoverage" : "1."};`,
    );
  shader.fragmentShader =
    varyings +
    "uniform float sandMoisture; uniform sampler2D hollows;\n" +
    shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
      float wet=sandMoisture*sandMask*smoothstep(.93,.985,worldUp);
      if(wet>0.) {
        float detail=1.-smoothstep(42.,135.,length(vViewPosition));
        float basin=.5;
        if(detail>0.) {
          vec2 p=worldPoint.xz/${size.toFixed(1)};
          basin=mix(.5,.60*texture2D(hollows,p*.38).r
                        +.27*texture2D(hollows,mat2(.86,.73,-.73,.86)*p).r
                        +.13*texture2D(hollows,p.yx*4.5).r,detail);
        }
        // Dark silt around the waterline. Only flat hollows collect a reflective film.
        float silt=smoothstep(.26,.68,basin);
        float pool=wet*smoothstep(.994,.9995,worldUp)*smoothstep(.82,.86,basin+.22*wet);
        vec3 clay=diffuseColor.rgb*vec3(.68,.55,.44)*(1.-.42*silt);
        diffuseColor.rgb=mix(diffuseColor.rgb,clay,wet);
        float grazing=1.-abs(normalize(cameraPosition-worldPoint).y);
        vec3 sky=vec3(.15,.18,.21)*(.35+.65*grazing*grazing);
        diffuseColor.rgb=mix(diffuseColor.rgb,sky,pool*.78);
        roughnessFactor=mix(mix(roughnessFactor,min(.56,roughnessFactor),wet),.25,pool);
      }`,
    );
}

export const shadeTrack = (shader: T.WebGLProgramParametersWithUniforms) =>
  shadeSand(shader, false);

/** Asphalt: fine aggregate, worn wheel tracks, resurfaced patches and road paint from `uv` metres. */
export function shadeRoad(shader: T.WebGLProgramParametersWithUniforms, paint: string) {
  shader.uniforms["sandMoisture"] = sandMoisture;
  shader.uniforms["roadWetness"] = wetness;
  shader.uniforms["hollows"] = { value: hollows };
  shader.vertexShader =
    "varying vec2 roadAt;\n" +
    shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nroadAt=uv;");
  shader.fragmentShader =
    `varying vec2 roadAt; uniform float sandMoisture, roadWetness; uniform sampler2D hollows;
    // Thin paint keeps its average brightness far away instead of flickering.
    float stripe(float d,float h){ float a=max(fwidth(roadAt.x),.004);
      return clamp((h-abs(d))/a+.5,0.,1.)*min(1.,2.*h/a); }
    float dash(float period,float on){ float a=max(fwidth(roadAt.y),.01),
      p=abs(fract(roadAt.y/period)-.5)*period;
      return mix(clamp((on*.5-p)/a+.5,0.,1.),on/period,smoothstep(.25,.8,a/period)); }
    float wheel(float w,float lane){ float d=abs(abs(w-lane)-.78); return 1.-smoothstep(.1,.5,d); }
    ` +
    shader.fragmentShader
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float w=abs(roadAt.x),paint=0.,white=0.,tracks=0.;
        ${paint}
        float grey=1.-smoothstep(.0,.05,diffuseColor.r-diffuseColor.b);
        float near=1.-smoothstep(12.,60.,length(vViewPosition));
        float fine=texture2D(hollows,roadAt*.31).r-.5;
        float broad=texture2D(hollows,roadAt*vec2(.013,.0021)).r-.5;
        float chips=texture2D(hollows,roadAt.yx*.47).r;
        // Now and then a newer, darker rectangle where the surface was repaired.
        vec2 cell=vec2(floor(roadAt.x/3.2),floor(roadAt.y/17.));
        float patched=step(.9,fract(sin(dot(cell,vec2(12.99,78.23)))*437.58));
        float shade=1.+near*(.34*fine+.3*smoothstep(.86,.97,chips))+.3*broad;
        diffuseColor.rgb*=mix(1.,shade*(1.-.14*tracks)*(1.-.16*patched),grey);
        float worn=.9-.28*near*smoothstep(.55,.8,chips);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.86,.82),white*worn*grey);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.55,.06),paint*worn*grey);
        float film=max(sandMoisture,roadWetness)*grey;
        diffuseColor.rgb*=1.-.3*film;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.38-.13*tracks,film);`,
      );
}
