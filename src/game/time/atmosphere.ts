import type { DataTexture, WebGLProgramParametersWithUniforms } from "three";
import { smoothRange, wrapMinutes } from "./model";

// The storm and its sound share a clock, even if audio starts after the rain.
export const STORM_INTERVAL = 27000;
export function lightning(now: number, rain: number, reduced: boolean) {
  if (reduced || rain < 0.78) return 0;
  const t = (now % STORM_INTERVAL) / 1100;
  return t < 1 ? Math.sin(t * Math.PI) ** 2 * smoothRange(0.78, 1, rain) : 0;
}

export function lateNight(minutes: number) {
  const m = wrapMinutes(minutes);
  return (
    smoothRange(1290, 1485, m < 720 ? m + 1440 : m) * (m < 720 ? 1 - smoothRange(270, 375, m) : 1)
  );
}

export function drying(previous: number, rain: number, seconds: number, sun: number) {
  return Math.max(rain, previous - (seconds * (1 + sun)) / 100);
}

// Shared by pavement, glass, traffic and sky. No render targets or post-processing passes.
export const wetness = { value: 0 };
export const quietHours = { value: 0 };
export const stormLight = { value: 0 };
export const windTime = { value: 0 };
export const sunVeil = { value: 0 };
export const moonlight = { value: 0 };

export const valleyLevel = { value: null as DataTexture | null };
export const valleyNoise = { value: null as DataTexture | null };
export const morning = { value: 0 };
export const lowSun = { value: 0 };
export const highland = { value: 0 };

// Keep sunlit crests cooler than the warm blanket of fog in the valley.
// The standard fog colour is already in display space at this point.
export function ridgeFog(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms["valleyLevel"] = valleyLevel;
  shader.uniforms["valleyNoise"] = valleyNoise;
  shader.uniforms["driftTime"] = windTime;
  shader.uniforms["morning"] = morning;
  shader.uniforms["lowSun"] = lowSun;
  shader.uniforms["highland"] = highland;
  shader.fragmentShader =
    `uniform float highland,lowSun,morning,driftTime;
    uniform sampler2D valleyLevel,valleyNoise;
    ` +
    shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `
    vec3 terrain = gl_FragColor.rgb;
    #include <fog_fragment>
    #ifdef USE_FOG
      if (highland > .001 && vFogDepth > 30.-20.*morning) {
        vec3 delta = -vViewPosition * mat3(viewMatrix);
        vec3 dir = normalize(delta);
        float crest = highland * smoothstep(-.025,.185,dir.y) * fogFactor;
        vec3 blue = fogColor.bgr * vec3(.50,.65,.74);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, blue*.8+terrain*.2, crest*.86);
        vec3 p = cameraPosition + delta;
        // A thin, warm middle distance beneath pale, cool summits.
        if(morning>0.){
          float reach = smoothstep(46.,222.,vFogDepth);
          float peak = smoothstep(.002,.168,dir.y)*smoothstep(60.,286.,vFogDepth);
          vec3 air=mix(fogColor,vec3(.58,.70,.79),peak*.92);
          vec3 graded=mix(terrain,air,clamp(.31*reach+.66*fogFactor,.0,.975));
          // Project each view ray onto the cloud top. Blend to the actual
          // surface at contact, so a tree crown can emerge above its base.
          vec2 layer=texture2D(valleyLevel,(p.xz-vec2(-2520.,800.))/vec2(11520.,9600.)).rg;
          float level=layer.r*637.5;
          if(layer.g>.001 && p.y < level+21.){
            float down=max(.1,-delta.y);
            float t=clamp((cameraPosition.y-level-6.)/down,0.,1.);
            vec2 sheet=mix(p.xz,cameraPosition.xz+t*delta.xz,smoothstep(3.,12.,-delta.y));
            vec2 q=(sheet+driftTime*vec2(.21,.08))/14.;
            float n=texture2D(valleyNoise,q/256.).r*.50+
                    texture2D(valleyNoise,(q*2.47+15.)/256.).r*.29+
                    texture2D(valleyNoise,(q*6.23+37.)/256.).r*.21;
            float head=level+9.3+6.*(n-.5);
            float density=1.-smoothstep(head-3.5,head+6.,p.y);
            vec3 cloud=mix(vec3(.68,.725,.81),vec3(.99,.964,.922),smoothstep(.21,.705,n));
            cloud=mix(cloud,fogColor,.17+.72*fogFactor);
            graded=mix(graded,cloud,density*layer.g*smoothstep(21.,46.,length(delta))*.98);
          }
          gl_FragColor.rgb=mix(gl_FragColor.rgb,graded,morning);
        }
        float roll = sin(p.x*.037+p.z*.025) + .5*sin(p.x*.08-p.z*.078);
        float valley = 1.-smoothstep(-.16,.105,dir.y+roll*.032);
        float mist = lowSun*valley*smoothstep(30.,122.,vFogDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor*vec3(1.,1.02,1.08), mist*.49*(1.-morning));
      }
    #endif`,
    );
}
