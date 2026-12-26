/** @jsxImportSource @/game/jsx */
import { forwardRef } from "react";
import * as T from "three";
import { sceneLighting } from "../time/lighting";
import { weatherSheltered } from "../weather/exposure";
import { useRenderBudget, selectBudgetLow } from "../engine/AdaptiveQuality";

/** Dynamic shadow maps already draw the long shadow above the LOW tier; indoors there is no sun. */
const castStrength = () =>
  selectBudgetLow(useRenderBudget.getState()) && !weatherSheltered()
    ? sceneLighting.sunVisibility
    : 0;

const geometry = new T.PlaneGeometry(1, 1);
// Drawn in world axes, so a turning avatar never swings its shadow away from the sun.
// The mesh scale carries jump height: the shadow shrinks and fades as the feet leave the ground.
const material = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
  uniforms: {
    sun: { value: sceneLighting.direction },
    sunlit: {
      get value() {
        return castStrength();
      },
    },
  },
  vertexShader: `
    uniform vec3 sun; uniform float sunlit;
    varying vec2 ground; varying float reach; varying float near;
    void main(){
      vec3 origin = modelMatrix[3].xyz;
      near = length(modelMatrix[0].xyz);
      vec2 away = -normalize(sun.xz + vec2(1e-4));
      reach = sunlit > .01 ? min(1.5, 1.74*length(sun.xz)/max(sun.y,.05)) : 0.;
      ground = vec2(position.x*1.1, mix(-.5, reach+.5, position.y+.5));
      vec2 p = away*ground.y + vec2(-away.y,away.x)*ground.x;
      vec4 view = viewMatrix * vec4(origin + vec3(p.x,0.,p.y)*near, 1.);
      // Slide the far end along the view ray, so kerbs and slopes cannot swallow it. Always
      // less than its distance from the feet, so it never paints over the legs.
      view.xyz -= normalize(view.xyz) * .4 * (position.y+.5) * step(.01,reach);
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: `
    uniform float sunlit;
    varying vec2 ground; varying float reach; varying float near;
    float blob(vec2 p, vec2 r, float soft){ return 1.-smoothstep(1.-soft, 1.+soft, length(p/r)); }
    void main(){
      float contact = 1.-smoothstep(.0,1.,length(ground/vec2(.36,.3)));
      // The edge softens with distance from the feet, like a real penumbra.
      float along = clamp(ground.y/max(reach,.01),0.,1.);
      float body = blob(vec2(ground.x,ground.y-reach*.34), vec2(.17+.05*along,reach*.4+.06), .3+.35*along);
      float head = blob(vec2(ground.x,ground.y-reach*.82), vec2(.25,.12+reach*.17), .55);
      float shade = 1.-(1.-.42*contact)*(1.-.3*sunlit*max(body,head)*step(.01,reach));
      gl_FragColor = vec4(.07,.08,.14, shade*near*near);
      if (gl_FragColor.a < .004) discard;
    }`,
});

export const SoftShadow = forwardRef<T.Mesh>(function SoftShadow(_, ref) {
  return (
    <mesh
      ref={ref}
      name="AvatarSoftShadow"
      geometry={geometry}
      material={material}
      dispose={null}
      position-y={0.028}
      frustumCulled={false}
      raycast={() => null}
    />
  );
});
