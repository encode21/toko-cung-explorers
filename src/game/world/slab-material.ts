import { MeshStandardMaterial } from "three";
import { wetness } from "../time/atmosphere";

/** World-scale concrete or stone. Filter narrow joints as they recede toward the horizon. */
export function slabMaterial(color: string, meters: number) {
  const material = new MeshStandardMaterial({
    color,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetUnits: -2,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms["slabSize"] = { value: meters };
    shader.uniforms["wet"] = wetness;
    shader.vertexShader =
      "varying vec2 yard;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nyard=(modelMatrix*vec4(transformed,1.)).xz;",
      );
    shader.fragmentShader =
      `varying vec2 yard;
      uniform float slabSize, wet;
      float slabHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
    ` +
      shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
      #include <roughnessmap_fragment>
      vec2 coord=yard/slabSize;
      vec2 dx=max(fwidth(coord),vec2(.0001));
      vec2 edge=.5-abs(fract(coord)-.5);
      float joint=min(.012,.014/slabSize);
      vec2 line=(1.-smoothstep(vec2(0.),dx+joint,edge))*min(vec2(1.),joint*2./dx);
      float grain=(slabHash(floor(yard*26.))-.5)*(1.-smoothstep(.012,.09,length(dx)*slabSize));
      float shade=slabHash(floor(coord))-.5;
      float film=wet*(.78+.35*shade);
      diffuseColor.rgb*=(.98+shade*.14+grain*.12-.37*max(line.x,line.y))*(1.-film*.31);
      roughnessFactor-=film*.66;
    `,
      );
  };
  return material;
}
