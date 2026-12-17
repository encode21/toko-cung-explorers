import * as T from "three";
import { WARDROBE } from "../../identity/wardrobe.ts";
import type { ExplorerAppearance } from "../../identity/explorer.ts";
import type { RenderTier } from "../engine/quality.ts";
import { createMotionTrail } from "./motion-trail.ts";

const sets = WARDROBE.filter((item) => item.preset && item.auraColor);

// Wing motes follow actual feather vertices in hinge space. Set motes rise
// around the torso, independent of the back slot and the purchased trail.
function createAura(target: T.Object3D, tint: string, wing: boolean) {
  const geometry = new T.BufferGeometry();
  const points = [];
  const panels = wing ? target.children.filter((o): o is T.Mesh => o instanceof T.Mesh) : [];
  const point = new T.Vector3();
  for (const panel of panels) panel.updateMatrix();
  for (let i = 0; i < 72; i++) {
    if (panels.length) {
      // Meshopt stores each layer in a different normalized coordinate frame.
      const panel = panels[i % panels.length]!;
      const vertices = panel.geometry.getAttribute("position");
      point.fromBufferAttribute(vertices, (i * 137) % vertices.count).applyMatrix4(panel.matrix);
      points.push(point.x, point.y, point.z);
    } else {
      const a = i * 2.4;
      points.push(0.61 * Math.sin(a), (i * 0.754877) % 1, 0.405 * Math.cos(a));
    }
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const material = new T.ShaderMaterial({
    uniforms: {
      tint: { value: new T.Color(tint) },
      time: { value: 0 },
      flex: { value: 0 },
      wing: { value: wing },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time, flex;
      uniform bool wing;
      varying float pulse;
      void main(){
        float seed=float(gl_VertexID)*1.8712;
        float phase=seed+time*2.;
        vec3 p=position;
        pulse=.5+.5*sin(phase);
        if(wing){
          p.yz+=vec2(-.115,.155)*smoothstep(.52,2.1,abs(p.x))*flex;
          p.x*=1.075;
          p+=vec3(.05*cos(phase),.14*sin(phase+.6),.17*cos(seed));
        }else{
          float t=fract(p.y+time*.34);
          p.y=.61+t*1.14;
          p.x+=.079*sin(phase);
          pulse*=sqrt(max(0.,sin(t*3.14159)));
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((68.+155.*pulse)/max(.25,-eye.z),1.,96.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float pulse;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float star=exp(-13.*r-270.*abs(p.x*p.y));
        float glow=exp(-5.*r);
        gl_FragColor=vec4(mix(tint, vec3(1.), star),pulse*(.56*glow+star));
        #include <colorspace_fragment>
      }`,
  });
  const aura = new T.Points(geometry, material);
  aura.name = wing ? "WingAura" : "OutfitAura";
  aura.raycast = () => {};
  target.add(aura);
  return aura;
}

export function createWardrobeEffects(scene: T.Object3D) {
  const frame = scene.getObjectByName("VisualAge");
  const wings: T.Object3D[] = [];
  const auras: ReturnType<typeof createAura>[] = [];
  const waist = new T.Vector3();
  let trail: ReturnType<typeof createMotionTrail> | undefined;
  let phase = 0;
  function clearAuras() {
    for (const aura of auras) {
      aura.removeFromParent();
      aura.geometry.dispose();
      aura.material.dispose();
    }
    auras.length = 0;
  }
  return {
    apply(back: T.Object3D | undefined, look: ExplorerAppearance, silhouette: boolean) {
      wings.length = 0;
      for (const child of back?.children ?? []) if (child.userData["wing"]) wings.push(child);
      clearAuras();
      if (!frame) return;
      if (!silhouette) {
        const wingColor = WARDROBE.find((item) => item.wing && item.id === look.back)?.auraColor;
        if (wingColor) for (const wing of wings) auras.push(createAura(wing, wingColor, true));
        const setColor = sets.find(
          ({ preset }) =>
            preset!.top === look.top &&
            preset!.bottom === look.bottom &&
            preset!.footwear === look.footwear,
        )?.auraColor;
        if (setColor) auras.push(createAura(frame, setColor, false));
      }
      // The legacy "aura" field stores only the independently owned trailing item.
      if (!silhouette && look.aura !== "none") {
        if (!trail) {
          trail = createMotionTrail();
          scene.add(trail.mesh);
        }
        trail.select(look.aura, look.colors.glow);
      } else {
        trail?.dispose();
        trail = undefined;
      }
    },
    update(dt: number, tier: RenderTier, stepping = false, preview = false) {
      if (!wings.length && !auras.length && !trail) return;
      phase += dt;
      if (trail && frame) {
        const origin = stepping || preview ? frame.localToWorld(waist.set(0, 1.25, 0)) : undefined;
        trail.update(dt, tier, origin, preview);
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
      for (const aura of auras) {
        aura.geometry.setDrawRange(0, tier === "HIGH" ? 72 : tier === "MEDIUM" ? 42 : 20);
        aura.material.uniforms["time"]!.value = phase;
        aura.material.uniforms["flex"]!.value = flex;
      }
    },
    dispose() {
      clearAuras();
      trail?.dispose();
      trail = undefined;
    },
  };
}
