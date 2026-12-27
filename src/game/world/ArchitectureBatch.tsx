/** @jsxImportSource @/game/jsx */
import { useOwnedInstancedMesh } from "@/game/engine/use-owned-instanced-mesh";
import { BRICK_FINISH } from "@/game/assets/brick-finish";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import { BoxGeometry, Color, MeshStandardMaterial, Object3D } from "three";
import type { OutdoorPart } from "./OutdoorBatch";
import { quietHours } from "../time/atmosphere";
import { streetLevel } from "../time/lighting";
import { snowTop } from "./snow";

const geometry = new BoxGeometry(1, 1, 1);
const wallMaterial = new MeshStandardMaterial({ roughness: 0.96 });
const trimMaterial = new MeshStandardMaterial({ roughness: 0.76, metalness: 0.12 });
const glazingMaterial = new MeshStandardMaterial({ roughness: 0.23, metalness: 0.3 });
// Thin panes get a recessed edge, a sky reflection and a stable light per room.
// Exclude solid display counters and lamp covers that also use the glazing batch.
glazingMaterial.onBeforeCompile = (shader) => {
  shader.uniforms["night"] = streetLevel;
  shader.uniforms["quietHours"] = quietHours;
  shader.vertexShader =
    "varying vec4 pane;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
    vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 room=(modelMatrix*instanceMatrix[3]).xyz;
    pane.xy=vec2(size.x>size.z ? position.x : position.z,position.y);
    pane.z=fract(dot(floor(room*vec3(.24,.33,.24)),vec3(.381,.735,.627)));
    pane.w=step(.55,size.y)*(1.-step(.24,min(size.x,size.z)));`,
    );
  shader.fragmentShader =
    "varying vec4 pane; uniform float night, quietHours;\n" +
    shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
    if(pane.w>.5){
      float rim=smoothstep(.0,.095,.5-max(abs(pane.x),abs(pane.y)));
      float sky=smoothstep(-.48,.5,pane.y);
      float blind=smoothstep(.25,.27,pane.y+.39*pane.z);
      diffuseColor.rgb*=mix(.46,1.,rim)*(.66+.62*sky);
      totalEmissiveRadiance+=vec3(.052,.115,.16)*sky*rim*(1.-night);
      vec3 bulb=mix(vec3(.97,.47,.16),vec3(.97,.8,.49),pane.z);
      totalEmissiveRadiance+=bulb*night*rim*smoothstep(.34,.38,pane.z-.37*quietHours)*(.3+.26*sky)*(1.-.68*blind);
    }`,
    );
};

wallMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWallPosition;")
    .replace(
      "#include <project_vertex>",
      `vec4 wallPoint = vec4(transformed, 1.0);
     #ifdef USE_INSTANCING
       wallPoint = instanceMatrix * wallPoint;
     #endif
     vWallPosition = (modelMatrix * wallPoint).xyz;
     #include <project_vertex>`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
     varying vec3 vWallPosition;
     float wallHash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.5453); }
     float wallNoise(vec2 p) {
       vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
       return mix(mix(wallHash(i),wallHash(i+vec2(1.,0.)),f.x),
                  mix(wallHash(i+vec2(0.,1.)),wallHash(i+vec2(1.,1.)),f.x),f.y);
     }`,
    )
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
     vec2 wallUV=vec2(vWallPosition.x+vWallPosition.z, vWallPosition.y);
     float plaster=wallNoise(wallUV*9.0);
     float stains=wallNoise(wallUV*vec2(4.0,0.65));
     float damp=exp(-max(0.0,vWallPosition.y)*2.1);
     diffuseColor.rgb *= 0.88 + 0.12*plaster - 0.09*smoothstep(0.58,0.87,stains) - damp*0.1;`,
    );
};
wallMaterial.customProgramCacheKey = () => "city-plaster-v1";

const plasterFinish = wallMaterial.onBeforeCompile;
const brickMaterial = new MeshStandardMaterial({ roughness: 0.97 });
brickMaterial.onBeforeCompile = (shader, renderer) => {
  plasterFinish(shader, renderer);
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <roughnessmap_fragment>",
    "#include <roughnessmap_fragment>\n" + BRICK_FINISH,
  );
};
brickMaterial.customProgramCacheKey = () => "warung-brick-v1";
// Roofs and awnings only: steps and ledges near the street stay swept.
for (const material of [wallMaterial, brickMaterial, trimMaterial]) snowTop(material, 2.4);
const materials = {
  masonry: wallMaterial,
  trim: trimMaterial,
  glazing: glazingMaterial,
  brick: brickMaterial,
};

/** Shared geometry/materials retain a small draw-call budget even with dense facades. */
export function ArchitectureBatch({
  items,
  surface,
}: {
  items: OutdoorPart[];
  surface: "masonry" | "trim" | "glazing";
}) {
  const split = useMemo(
    () =>
      surface === "masonry" && items.some((p) => p.brick)
        ? { plaster: items.filter((p) => !p.brick), brick: items.filter((p) => p.brick) }
        : null,
    [items, surface],
  );
  if (split)
    return (
      <>
        <SurfaceBatch items={split.plaster} surface="masonry" />
        <SurfaceBatch items={split.brick} surface="brick" />
      </>
    );
  return <SurfaceBatch items={items} surface={surface} />;
}
function SurfaceBatch({
  items,
  surface,
}: {
  items: OutdoorPart[];
  surface: keyof typeof materials;
}) {
  const [ref, attachMesh] = useOwnedInstancedMesh();
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const transform = new Object3D(),
      color = new Color();
    items.forEach((part, index) => {
      transform.position.set(...part.p);
      transform.scale.set(...part.s);
      transform.rotation.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
      transform.updateMatrix();
      ref.current!.setMatrixAt(index, transform.matrix);
      ref.current!.setColorAt(index, color.set(part.color));
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
    ref.current!.computeBoundingSphere();
    invalidate();
  }, [items, ref, invalidate]);
  return (
    <instancedMesh
      ref={attachMesh}
      args={[geometry, materials[surface], items.length]}
      castShadow={surface !== "glazing"}
      receiveShadow
      dispose={null}
    />
  );
}
