import { swellFunction, waveShader } from "../swimming/wave-contact";

// Both surfaces use the same sunset direction and haze at the horizon.
export const crossingVertex = `
  varying vec3 point;
  void main() {
    point = (modelMatrix * vec4(position, 1.)).xyz;
    #ifdef SEA
      point.y += surfaceHeight(point.xz);
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
  }
`;

export const seaVertex = waveShader + "\n#define SEA\n" + crossingVertex;

const weather = `
  varying vec3 point;
  uniform float seconds;
  const vec3 sun = normalize(vec3(-.96, .129, .26));
  const vec3 horizon = vec3(1., .795, .605);
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * .1031);
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
  }
  float noise2d(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f *= f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
  }
`;

export const crossingSky =
  weather +
  `
  void main() {
    vec3 ray = normalize(point - cameraPosition);
    float height = max(0., ray.y);
    vec3 color = mix(horizon, vec3(.24,.64,.88), smoothstep(0.,.46,height));
    vec2 p = ray.xz / (height+.035) + seconds * .012;
    float cloud = .63 * noise2d(p) + .26 * noise2d(3.*p) + .11 * noise2d(9.*p);
    color = mix(color, vec3(1.,.944,.835), smoothstep(.49,.79,cloud)*smoothstep(.04,.24,height));
    float d = length(ray - sun);
    color += vec3(1.,.66,.27)*(.53*exp(-5.*d) + .75*(1.-smoothstep(.033,.036,d)));
    gl_FragColor = vec4(color,1.);
  }
`;

export const crossingWater =
  weather +
  `
  ${swellFunction}
  uniform float tideTime;
  uniform vec3 craft;
  uniform bool sailing;
  uniform float wakeScale;
  void main() {
    vec3 ray = normalize(point - cameraPosition);
    vec2 p = point.xz;
    vec2 gradient = swellAt(p,tideTime).yz*(1.-smoothstep(1.,6.,length(fwidth(p))));
    float t = seconds;
    float ripple = noise2d(p*vec2(.75,2.)+vec2(t*.7,t)) - .5;
    float chop = noise2d(p*vec2(1.7,5.)+vec2(-t,2.*t)) - .5;
    float swell = sin(.69*p.x + .87*p.y - 2.*t + ripple + 7.*noise2d(p*.092)) * .5;
    vec3 normal = normalize(vec3(ripple*.28 + chop*.13-gradient.x,1.,swell*.09 + chop*.3-gradient.y));
    float glint = max(0., dot(reflect(ray,normal),sun));
    float depth = noise2d(p*.017) + .16*swell + .27*ripple;
    vec3 sea = mix(vec3(.022,.255,.405),vec3(.045,.67,.71),depth);
    sea = mix(sea,vec3(.76,.855,.88),pow(1.-max(0.,dot(-ray,normal)),4.)*.62);
    vec2 local = (p - craft.xz) / wakeScale;
    sea *= 1. - .58 * exp(-length(local / (sailing ? vec2(2.7,9.) : vec2(6.,5.))));
    sea += vec3(1.,.78,.46)*(.48*pow(glint,32.) + 1.35*pow(glint,350.));
    if (sailing) {
      float trail = 7. - local.y;
      float width = abs(local.x + ripple*.46 + chop*.27);
      float edge = min(1.85,.38*trail) + .155*trail;
      float wash = exp(-abs(width-edge)/(.38+.047*max(0.,trail))) * smoothstep(0.,3.,trail);
      wash += smoothstep(13.,18.,trail)*(1.-smoothstep(edge*.24,edge,width))*.94;
      float foam = smoothstep(.24,1.,wash+ripple*.64+chop*.62 + .54*(noise2d(p*12. + t) - .5)) * (1.-smoothstep(21.,78.,trail));
      sea = mix(sea,vec3(.89,1.,1.),foam * smoothstep(.05,.48,wash));
    }
    sea = mix(sea,horizon,smoothstep(180.,770.,length(point-cameraPosition)));
    gl_FragColor = vec4(sea,1.);
  }
`;
