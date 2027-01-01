import * as T from "three";
import { HAIR_GRADIENTS } from "../../../identity/avatar.ts";

import { paintedCut } from "./painted.ts";
import type { Detail } from "./groom.ts";

let atlas: T.DataTexture | undefined;

// Two monochrome swatches, straight and curly. Pack fiber luminance, a broken
// sheen mask and a transverse height derivative into one bilinear sample.
// The atlas is periodic across the strand and shared by every color and head.
export function fibers() {
  if (atlas) return atlas;
  const size = 512,
    tau = 2 * Math.PI;
  const data = new Uint8Array(size * size * 4);
  const wave = new Float32Array(size);
  const value = new Float32Array(size);
  let seed = 1357;
  for (let x = 0; x < size; x++) {
    const a = (tau * x) / size;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    wave[x] = Math.sin(a);
    value[x] =
      0.5 +
      0.115 * Math.sin(a * 7 + 0.58 * Math.sin(a * 5)) +
      0.09 * Math.sin(a * 17) +
      0.075 * Math.cos(a * 41 + Math.sin(a * 7)) +
      0.072 * Math.sin(a * 79) +
      0.18 * (seed / 4294967296 - 0.5);
  }
  for (let y = 0; y < size; y++) {
    const curl = y >= 256,
      row = y & 255;
    for (let x = 0; x < size; x++) {
      const wiggle = wave[(5 * x + row * 2) & 511]!;
      const bend = curl
        ? 18 * wave[(row * 7 + x * 4) & 511]! + 14 * wave[(row * 11 - x * 7) & 511]!
        : 0;
      const k = Math.round(x + 5 * wiggle + 2 * wave[(3 * x - 3 * row) & 511]! + bend) & 511;
      const luminance = value[k]!;
      const band = (row - 106 + 11 * wiggle + 15 * wave[(x * 3) & 511]! + bend) / 53;
      const i = 4 * (y * size + x);
      data[i] = 255 * luminance;
      data[i + 1] = (255 * (0.24 + 0.76 * luminance)) / (1 + band * band);
      data[i + 2] = 128 + 115 * (value[(k + 1) & 511]! - value[(k - 1) & 511]!);
      // Short broken strands in the thinning edge, mip-filtered together with the sheen.
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const root = wave[(k * 37 + (row >> 2) * 19) & 511]!;
      data[i + 3] =
        128 + 18 * root + 87 * (seed / 4294967296 - 0.5) + 32 * wave[(k * 61 + row) & 511]!;
    }
  }
  atlas = new T.DataTexture(data, size, size);
  atlas.name = "Salon · fiber atlas";
  atlas.wrapS = T.RepeatWrapping;
  atlas.generateMipmaps = true;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  atlas.magFilter = T.LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}

export function createSilk(lod: Detail) {
  const distant = lod === 2;
  const common = { vertexColors: true, side: T.DoubleSide };
  const material =
    lod > 0
      ? new T.MeshLambertMaterial({ ...common, map: distant ? null : fibers() })
      : new T.MeshStandardMaterial({ ...common, map: fibers(), metalness: 0, roughness: 0.78 });
  const painted = { value: false };
  const reference = { value: new T.Color() };
  // Read the current texture at draw time. One avatar can switch styles
  // while another atlas is still loading in the background.
  const atlasReady = {
    get value() {
      return material.map?.image != null;
    },
  };
  const skin = { value: new T.Color() };
  const tip = { value: new T.Color() },
    settings = { value: new T.Vector3() };
  material.name = ["Salon · silk", "Salon · brushed", "Salon · distant"][lod]!;
  // Every dye uses the same program at a given detail level. Fixed-color
  // beads, clips and the silhouette are masked out of the satin highlight.
  material.customProgramCacheKey = () => "salon-satin-" + lod;
  material.onBeforeCompile = (shader) => {
    shader.uniforms["paintedHair"] = painted;
    shader.uniforms["paintedReady"] = atlasReady;
    shader.uniforms["paintedBase"] = reference;
    shader.uniforms["skinTint"] = skin;
    shader.uniforms["hairTip"] = tip;
    shader.uniforms["hairSettings"] = settings;
    // uv.y travels along the clump even when the underlying geometry is a bun.
    shader.vertexShader =
      "attribute vec4 hairAxis; varying vec4 vFiber; varying vec3 vStroke;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       vStroke=vec3(uv,clamp((0.568-position.y)*1.98,0.0,1.0));
       vFiber=vec4(normalMatrix*hairAxis.xyz,hairAxis.w);`,
      );
    shader.fragmentShader =
      "varying vec4 vFiber; varying vec3 vStroke; uniform bool paintedHair; uniform bool paintedReady; uniform vec3 paintedBase; uniform vec3 skinTint; uniform vec3 hairTip; uniform vec3 hairSettings;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        float dyeable=step(.0039,vFiber.w)+clamp(-1.38*vFiber.w-.18,0.,1.);
        float coverage=vFiber.w<=0.?1.:clamp((vFiber.w*127.-1.)/126.,0.,1.);
        float strand=dyeable*coverage;

        float lengthOnLock=vStroke.y;
        // On short ringlets the dye continues across curls at the same height.
        // Leave fiber texture coordinates local so each curl retains its turn.
        float dyeLength=mix(lengthOnLock,vStroke.z,1.78*hairSettings.x);
        vec3 ink=mix(diffuse,hairTip,smoothstep(0.39,0.96,dyeLength));
        vec4 detail=vec4(0.5);
        #ifdef USE_MAP
          detail=texture2D(map, paintedHair ? vStroke.xy : vec2(vStroke.x,0.012+0.476*lengthOnLock+hairSettings.x));
        #endif
        // Use the filtered fiber grain along the contour. The short crest
        // blends into the actual skin color of this particular rig.
        float edge=4.*coverage*(1.-coverage);
        coverage=clamp(coverage+edge*((detail.a-.5)*.44+(detail.r-.5)*.057),0.,1.);
        float value=.905+.095*smoothstep(0.,.42,lengthOnLock)+.046*smoothstep(.68,1.,lengthOnLock);
        value*=1.+(.18+.24*coverage)*(detail.r-.5);
        vec3 fixedTint=mix(vec3(1.),diffuse,hairSettings.y);
        // On broad ribbons let the darker valleys follow the comb direction.
        // A quieter, wider glint leaves the silhouette legible on light dyes.
        value*=1.+hairSettings.z*(.26*(detail.r-.5)-.076);
        vec3 rootTone=ink*value+vec3(.0075,.0055,.005)*hairSettings.z;
        diffuseColor.rgb=mix(fixedTint,rootTone,dyeable);
      `,
        )
        .replace(
          "#include <color_fragment>",
          `
        vec3 shaded=mix(vColor.rgb,mix(vColor.rgb,vec3(1.),.18),dyeable);
        diffuseColor.rgb*=mix(shaded,vec3(1.),hairSettings.y);
        diffuseColor.rgb=mix(skinTint,diffuseColor.rgb,coverage);
      `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
        totalEmissiveRadiance=mix(.28,.105,coverage)*diffuseColor.rgb*(1.-hairSettings.y);
      `,
        );
    // Preserve the authored unlit colors at the default dye.
    // Height is independent of the source UV islands. Both LOW and the
    // loading fallback use vertex samples from that exact same map.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `if(paintedHair){
        vec3 base=vColor.rgb;
        #ifdef USE_MAP
          if(paintedReady)base=detail.rgb;
        #endif
        vec3 tint=mix(diffuse,hairTip,smoothstep(.39,.96,vStroke.z));
        outgoingLight=mix(vFiber.w<.5 ? base : base*tint/paintedBase,diffuse,hairSettings.y);
      }
      #include <opaque_fragment>`,
    );
    if (distant) return;
    if (lod === 1) {
      // At playing distance the atlas carries the sheen. Skip the PBR lighting
      // path, normal perturbation and per-fragment directional lobe.
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `if(!paintedHair)outgoingLight+=(0.014+0.078*diffuseColor.rgb)*detail.g*strand*(1.-hairSettings.y);
         #include <opaque_fragment>`,
      );
      return;
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <normal_fragment_maps>",
        `
        vec3 flow=vFiber.xyz * inversesqrt(max(dot(vFiber.xyz,vFiber.xyz),0.00001));
        normal=normalize(normal+0.25*strand*(detail.b-0.5)*cross(normal,flow));
      `,
      )
      .replace(
        "vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;",
        `
        vec3 eye=normalize(vViewPosition);
        vec3 sun=normalize(vec3(0.26,0.72,0.64));
        #if NUM_DIR_LIGHTS > 0
          sun=directionalLights[0].direction;
        #endif
        vec3 halfRay=normalize(eye+sun);
        float tilt=dot(flow,halfRay)+.078+.12*(detail.r-.5);
        float exposure=.29+.71*max(dot(sun,normal),0.);
        float rim=1.-clamp(dot(eye,normal),0.,1.);
        float lobe=exp2(-8.4*tilt*tilt);
        float sheen=(lobe*(.58+.59*detail.g)+.19*rim*rim)*exposure;
        vec3 satin=vec3(1.,.91,.84)*(.024+.215*sqrt(diffuseColor.rgb))*sheen;
        vec3 outgoingLight=totalDiffuse+mix(1.,.09,coverage)*totalSpecular
          +totalEmissiveRadiance+satin*hairSettings.z*strand;
      `,
      );
  };
  return {
    material,
    dye(style: string, shade: string, silhouette: boolean, complexion: string) {
      const cut = paintedCut(style);
      painted.value = !!cut;
      if (cut) reference.value.copy(cut.base);
      if (!distant) material.map = cut ? cut.texture() : fibers();
      skin.value.set(silhouette ? "#131b24" : complexion);
      const root = silhouette ? "#131b24" : shade;
      material.color.set(root);
      tip.value.set(silhouette ? root : (HAIR_GRADIENTS[shade]?.tip ?? root));
      settings.value.set(
        style === "salon-flat" || style === "salon-puff" ? 0.5 : 0,
        silhouette ? 1 : 0,
        silhouette ? 0 : style === "salon-wet" ? 1.55 : 1,
      );
    },
  };
}
