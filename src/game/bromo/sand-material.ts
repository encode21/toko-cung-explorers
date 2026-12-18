import * as T from "three";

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
const hollows = new T.DataTexture(pixels, size, size, T.RedFormat);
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
