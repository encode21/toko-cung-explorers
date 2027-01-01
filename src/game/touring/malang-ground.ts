import { malangX, malangZ } from "./model.ts";
import * as T from "three";
import { wetness } from "../time/atmosphere";
import { fadeShadow } from "./atmosphere";
import { bumpGlsl } from "./surface";

// One repeating 3.2 m tile. Pack mortar height, roughness, stone albedo and grass
// grain together so a distant tile still filters to the right material at grazing angles.
export function pavingTile() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 521;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const slabs = Array.from({ length: 32 }, random);
  for (let y = 0; y < size; y++) {
    const row = y >> 5;
    for (let x = 0; x < size; x++) {
      const u = (x + (row % 2) * 32) % size;
      const stone = slabs[row * 4 + (u >> 6)]!;
      const d = Math.min(u % 64, 63 - (u % 64), y % 32, 31 - (y % 32));
      const grain = random() - 0.5;
      const edge = T.MathUtils.smoothstep(d + grain * 0.62, -1.2, 2);
      const i = (y * size + x) * 4;
      data[i] = 26 + edge * (134 + stone * 49) + grain * 43;
      data[i + 1] = 231 - edge * (39 + stone * 52) + grain * 38;
      data[i + 2] = (141 + 66 * stone + 47 * grain) * (0.48 + 0.52 * edge);
      data[i + 3] = 96 + 132 * random() + 24 * grain;
    }
  }
  const tile = new T.DataTexture(data, size, size);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.magFilter = T.LinearFilter;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}

export function plazaGround(tile: T.Texture) {
  const mat = new T.MeshStandardMaterial();
  mat.onBeforeCompile = (shader) => {
    fadeShadow(shader);
    Object.assign(shader.uniforms, { pavingTile: { value: tile }, damp: wetness });
    shader.vertexShader =
      "varying vec2 plaza;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       plaza=(modelMatrix*vec4(position,1.)).xz-vec2(${malangX.toFixed(1)},${(malangZ - 32).toFixed(1)});`,
      );
    shader.fragmentShader =
      "varying vec2 plaza; uniform sampler2D pavingTile; uniform float damp;\n" +
      shader.fragmentShader
        .replace("void main() {", bumpGlsl + "\nvoid main() {")
        .replace(
          "#include <map_fragment>",
          `
          vec2 q=abs(plaza);
          float radius=length(q);
          float edge=min(31.-q.x,19.-q.y);
          float walk=min(min(q.x,q.y)-2.,radius-7.8);
          float lawn=smoothstep(.08,.19,min(edge,walk));
          vec4 tex=texture2D(pavingTile,plaza/3.2);
          float speckle=texture2D(pavingTile,plaza.yx*.77).a;
          float shade=sin(plaza.x*.52+cos(plaza.y*.6))*sin(plaza.y*.89);
          vec3 grass=mix(vec3(.069,.211,.031),vec3(.29,.48,.078),tex.a*speckle+.22*shade);
          grass*=.75+.25*smoothstep(.1,.78,min(edge,walk));
          vec3 stone=mix(vec3(.55,.51,.44),vec3(.92,.743,.48),step(0.,edge));
          // Dark inlay and thin brass courses following the circular walk and its four paths.
          float trim=min(edge>0.?abs(walk+.22):10.,abs(edge+.18));
          float band=min(trim,abs(radius-5.46));
          stone=mix(stone,vec3(.124,.192,.186),1.-smoothstep(.14,.17,band));
          stone=mix(stone,vec3(.96,.58,.19),1.-smoothstep(.016,.04,abs(band-.113)));
          float curb=abs(abs(plaza.y-32.)-6.55);
          stone*=1.-.5*(1.-smoothstep(.12,.16,curb));
          stone*=tex.b*(.92+.14*speckle+.052*shade);
          stone*=.58+.42*smoothstep(4.45,5.15,radius);
          diffuseColor.rgb=mix(stone,grass,lawn)*(1.-damp*.23);
          float relief=mix(tex.r*.012,tex.a*.018,lawn);
        `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=mix(tex.g*(1.-.68*damp),.96,lawn);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          "normal=bumped(normal,dFdx(relief),dFdy(relief));",
        );
  };
  return mat;
}
