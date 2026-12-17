import * as T from "three";
import type { RenderTier } from "../engine/quality.ts";

// One additive draw for the soft rim and drifting specks. The Blender ornaments
// remain visible without this pass on the low graphics tier.
function createSparks() {
  const geometry = new T.BufferGeometry();
  const positions = [];
  for (let i = 0; i < 96; i++) {
    const a = (i * Math.PI) / 36;
    const radius = i < 72 ? 0.594 : 0.62 + 0.14 * Math.sin(i * 5.3);
    positions.push(
      radius * Math.cos(a),
      i < 72 ? 0.084 + 0.034 * Math.sin(a * 3) : 0.18 + 1.09 * ((i * 0.618) % 1),
      radius * Math.sin(a),
    );
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  const material = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color() }, time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float time;
      varying float intensity;
      void main(){
        vec3 p=position;
        bool spark=p.y>.15;
        float pulse=sin(time*2.4+p.x*26.+p.z*8.);
        if(spark)p.y+=pulse*.125;
        intensity=spark?.65+.35*pulse:.22;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((spark?75.:130.)/max(.1,-view.z),2.,85.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float intensity;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float d=dot(uv,uv);
        gl_FragColor=vec4(tint+vec3(.35*exp(-65.*d)),intensity*exp(-5.*d));
        #include <colorspace_fragment>
      }`,
  });
  return new T.Points(geometry, material);
}

export function createWardrobeEffects(scene: T.Object3D) {
  const wings: T.Object3D[] = [];
  const aura = scene.getObjectByName("Socket_aura");
  // The ring follows the character's scale, independent of the spine's lean.
  if (aura) scene.getObjectByName("VisualAge")?.add(aura);
  let sparks: ReturnType<typeof createSparks> | undefined;
  let phase = 0;
  return {
    apply(back: T.Object3D | undefined, id: string, color: string) {
      wings.length = 0;
      for (const child of back?.children ?? []) if (child.userData["wing"]) wings.push(child);
      if (!aura) return;
      aura.visible = id !== "none";
      const selected = aura.children.find((item) => item.name === id);
      if (selected) {
        sparks ??= createSparks();
        selected.add(sparks);
        sparks.material.uniforms["tint"]!.value.set(color);
        sparks.visible = false;
      }
      for (const item of aura.children) item.visible = item === selected;
    },
    update(dt: number, tier: RenderTier) {
      if (!wings.length && !aura?.visible) return;
      phase += dt;
      if (aura?.visible && sparks) {
        sparks.visible = tier === "HIGH";
        if (sparks.visible) sparks.material.uniforms["time"]!.value = phase;
        aura.rotation.y = phase * 0.73;
        aura.position.y = 0.038 + 0.034 * Math.sin(phase * 2.3);
      }
      const beat = phase * 2.45;
      const angle = tier === "LOW" ? 0.13 : 0.196 + 0.151 * Math.sin(beat);
      const rise = tier === "LOW" ? 0 : 0.066 * Math.sin(beat - 0.66);
      const flex = tier === "HIGH" ? 0.5 + 0.5 * Math.sin(beat - 1.34) : 0;
      for (const wing of wings) {
        const side = wing.userData["wing"];
        wing.rotation.set(0, side * angle, side * rise);
        for (const panel of wing.children)
          if (panel instanceof T.Mesh && panel.morphTargetInfluences)
            panel.morphTargetInfluences[0] = flex;
      }
    },
    dispose() {
      sparks?.geometry.dispose();
      sparks?.material.dispose();
    },
  };
}
