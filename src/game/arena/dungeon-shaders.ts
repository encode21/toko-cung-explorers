// One instanced quad for each luminous surface. The floor uses world scale, plumes face the eye.
export const vertex = /* glsl */ `
attribute vec4 fx;
varying vec2 p;
varying vec3 tint;
varying vec4 params;
void main() {
  p = uv * 2.0 - 1.0;
  tint = instanceColor;
  params = fx;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;

/** One clock for the lake, its bursts and the hot joints in the stone. */
export const lavaTime = { value: 0 };

export const noise = /* glsl */ `
float hash(vec2 a) {
  vec3 v = fract(a.xyx * vec3(.1031,.11369,.13787));
  v += dot(v, v.yzx + 19.19);
  return fract((v.x + v.y) * v.z);
}
float noise(vec2 a) {
  vec2 i = floor(a), f = fract(a);
  f *= f * (3.0 - 2.0 * f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
`;

const common =
  noise +
  /* glsl */ `
varying vec2 p;
varying vec3 tint;
varying vec4 params;
float line(float d, float w) { return 1.0 - smoothstep(0., w, abs(d)); }
`;

export const ground =
  common +
  /* glsl */ `
void main(){
  float r = length(p);
  if (r>1.) discard;
  float a = atan(p.y,p.x);
  float t = params.x, mode = params.y, seed = params.z;
  float light = 0.;
  if (mode < .5) {
    // A pressure front races past the short-lived glowing fissures.
    float front = 1. - pow(1.-t, 3.);
    float n = noise(p*11.+seed);
    float crack = abs(sin(8.*a + 2.6*n + 1.25*noise(p*38.)));
    float rim = r - front + (n-.5)*.05;
    light = (line(rim, .022)*1.5 + line(rim, .105)*.58)*(1.-t);
    light += (line(crack,.13)+.28*line(crack,.6)+.15) *
             (1.-smoothstep(front*.42,front+.01,r)) * (1.-t);
  } else if (mode < 1.5) {
    // Rotating rosette and counter-rotating notches for a protective cast.
    float petal = .53 + .17*cos(8.*a + 4.*t);
    light = line(r-.84,.013) + .8*line(r-.9,.022) + .36*line(r-.85,.11);
    light += .9*line(r-petal,.018) + .9*line(r-1.06+petal,.018);
    light += line(r-.76,.06) * pow(abs(cos(24.*a - 8.*t)),16.);
    light += .23*(1.-r);
  } else if (mode < 2.5) {
    // The warning contracts INSIDE the damage boundary.
    light = line(r-(1.-t)*.96,.035) + .8*line(r-.93,.045)*step(.2,cos(a*24.));
  } else if (mode < 3.5) {
    float heat = noise(p*6. + seed) + .35*noise(p*15. - t*4.);
    light = (.27+smoothstep(.52,1.12,heat))*(1.-smoothstep(.48,1.,r));
  } else if (mode < 4.5) {
    // A fixed, fractured surface. The rupture outruns the magma, then cools from the tips.
    float n = noise(p*8.+seed);
    float grit = noise(p*36.-seed);
    float edge = r + .12*(n-.5) + .044*(grit-.5);
    float front = 1.-pow(max(0.,1.-t*5.),3.);
    float spread = 1.-smoothstep(front*.77,front+.01,edge);
    float angle = 5.*a+seed+2.6*n+.82*grit;
    float mainSeam = abs(sin(angle))*(r+.08);
    float fork = abs(sin(angle+12.*r+2.*n))*(r+.18);
    float d = min(mainSeam, fork*1.39 + .18*smoothstep(.08,.53,mainSeam));
    d = min(d, max(0.,(edge-.076)*1.65));
    float width = (.081+.104*n)*(1.-.66*r);
    float aa = clamp(.51*fwidth(d),.004,.07);
    float hot = 1.-smoothstep(width*.54-aa,width*.54+aa,d);
    float wall = 1.-smoothstep(width*.83,width*1.65+aa,d);
    float heat = 1.-smoothstep(.25,1.,t+.24*r);
    vec3 lava = vec3(.82,.043,.001)*line(d,width*1.6) + vec3(1.3,.68,.065)*hot*(.48+.94*grit);
    wall = max(wall, .35*line(d, width*3.5));
    float fade = spread*params.w*(1.-smoothstep(.74,1.,t));
    gl_FragColor=vec4((vec3(.021,.008,.007)*wall+lava*heat)*fade, wall*fade);
    return;
  } else if (mode < 5.5) {
    // Three curved gouges. The hot lip fades first, leaving chipped, shadowed stone.
    float grit = noise(p*53.+seed);
    float y = p.y-.21*p.x*p.x+.075;
    float lane = clamp(floor(y/.235+.5),-1.,1.);
    float cut = y-lane*(.235+.026*p.x)+.042*(grit-.5);
    float u = p.x+.065*lane;
    float tip = min(1.16,t*13.-1.);
    float edge = 1.-smoothstep(tip-.16,tip,u);
    float taper = max(0.,1.-u*u*1.14-.26*abs(lane));
    float w = taper*(.052+.038*grit);
    float aa = clamp(fwidth(cut),.006,.032);
    float trench = 1.-smoothstep(w,w+aa,abs(cut));
    float rim = line(cut+w*.58,.009+w*.45);
    float glow = line(cut,.023+2.6*w);
    float heat = (1.-smoothstep(.07,.68,t))*(.74+.54*grit);
    float fade = params.w*edge*smoothstep(.0,.17,taper)*(1.-smoothstep(.61,1.,t));
    vec3 ember = (vec3(1.2,.31,.039)*rim+vec3(.53,.027,.009)*glow)*heat;
    vec3 lip = vec3(.23,.104,.068)*rim*grit;
    gl_FragColor=vec4((vec3(.043,.014,.01)*trench+lip+ember)*fade,.94*trench*fade);
    return;
  } else if (mode > 11.5) {
    // Two crossed cuts open from the point of impact and cool from the tips.
    float front = 1. - pow(max(0., 1.-t*5.), 3.);
    float grit = noise(p*39.+seed);
    float d = abs(p.x)-abs(p.y)+.064*(noise(p*12.+seed)-.5)+.031*(grit-.5);
    float w = (.023+.046*(1.-r))*(1.-.63*t);
    float core = line(d,w);
    float rim = line(d,w*3.6);
    float edge = 1.-smoothstep(front-.19,front,r);
    float heat = (1.-smoothstep(.14,.94,t+.27*r))*(.72+.51*grit);
    vec3 light = tint*(2.*core+.84*rim)+vec3(.88*core);
    gl_FragColor = vec4(light*heat*edge, rim*edge*params.w);
    return;
  } else if (mode > 10.5) {
    // The lip splits first, then the glowing cracks race out along the stone.
    float n = noise(p*9.+seed);
    float d = r + .16*(n-.5) + .05*(noise(p*32.)-.5);
    float lip = d - .48*smoothstep(.0,.29,t);
    float hole = 1.-smoothstep(-.03,.04,lip);
    float crack = abs(sin(6.*a+seed+2.8*n))*(.15+r);
    float branches = line(crack,.07)*(1.-smoothstep(.58,.93,d))*smoothstep(.0,.22,lip);
    float seam = line(lip,.055)+branches;
    float light = line(lip,.21)*.6 + seam*1.7;
    float fade = params.w * smoothstep(.0,.1,t)*(1.-smoothstep(.61,1.,t));
    gl_FragColor = vec4((tint*light+vec3(.46*seam))*fade, hole*fade);
    return;
  } else if (mode > 9.5) {
    // A tapered crescent. The outer edge leads the wider, fading afterglow.
    float u = fract(a * .159155 - t * .71 + .54);
    float width = smoothstep(0., .53, u) * (1. - smoothstep(.53, .66, u));
    float d = r - (.69 + .19 * u);
    float core = line(d, .006 + .018 * width);
    float trail = line(d+.055*width, .014 + .12 * width);
    gl_FragColor = vec4((tint*(trail+core)+vec3(core)) * width * params.w,0.);
    return;
  } else if (mode > 7.5) {
    // What a cast leaves behind: charred stone with cooling seams, or a sheet of frost.
    float n = noise(p*7.+seed);
    float grit = noise(p*31.-seed);
    float edge = r+.34*(n-.5);
    float stain = (1.-smoothstep(.42,.92,edge))*(.55+.45*grit);
    float seam = abs(sin(5.*a+seed+3.4*n))*(r+.1);
    float hot = (1.-smoothstep(.015,.075,seam))*(1.-smoothstep(.3,.86,edge));
    float fade = params.w*smoothstep(0.,.06,t)*(1.-smoothstep(.55,1.,t));
    bool ice = mode > 8.5;
    vec3 color = ice ? tint*.34*stain+vec3(.55,.8,.95)*hot*.62
                     : vec3(.012,.009,.014)*stain+tint*hot*(1.-smoothstep(.1,.9,t));
    gl_FragColor=vec4(color*fade,stain*(ice?.5:.78)*fade);
    return;
  } else if (mode > 6.5) {
    // A black hole facing the camera. Only this blended layer can darken what is behind it.
    float core = 1.-smoothstep(.5,.54,r);
    float ring = 1.7*line(r-.55,.05)+.65*line(r-.57,.21);
    float arms = pow(.5+.5*sin(3.*a+11.*r+22.*t),4.)*smoothstep(.5,.58,r)*(1.-smoothstep(.6,.98,r));
    float fade = params.w;
    gl_FragColor=vec4((tint*(ring+.85*arms)+vec3(.5*line(r-.55,.03)))*(1.-.9*core)*fade,core*fade);
    return;
  } else {
    // Crushed jade and a low shock front around each boulder landing.
    float grit = noise(p*19.+seed);
    float d = r + .16*(grit-.5);
    float pit = 1.-smoothstep(.12,.49,d);
    float ring = line(d-.87*(1.-pow(1.-t,6.)),.082)*(1.-smoothstep(.07,.47,t));
    vec3 dust = tint*(ring*.82+pit*grit*(1.-t));
    float fade = params.w*(1.-smoothstep(.54,1.,t));
    gl_FragColor=vec4((vec3(.05,.043,.022)*pit+dust)*fade,pit*fade);
    return;
  }
  // With premultiplied blending, zero alpha adds light without covering the floor.
  gl_FragColor=vec4(tint*light*params.w*(1.-smoothstep(.93,1.,r)),0.);
}`;

export const plume =
  common +
  /* glsl */ `
void main(){
  float t=params.x, mode=params.y, seed=params.z;
  float h=p.y*.5+.5;
  float x=abs(p.x);
  float light;
  if(mode<.5) {
    // Two scales of advected noise break up the top of a vent into tongues of flame.
    vec2 v=vec2(p.x*3.,h*3.-t*6.+seed);
    float n=noise(v)+.42*noise(v*2.45);
    float edge=.48*(1.-h)+.42*(n-.68) - abs(p.x + .34*h*sin(5.*h+seed+6.*t));
    light = smoothstep(-.13,.11,edge)*1.0 + smoothstep(.04,.3,edge)*1.36;
    light += .62*pow(1.-x,2.)*(1.-h);
    light *= (1.-smoothstep(.46,1.,h)) * smoothstep(0.,.15,h) * (1.-smoothstep(.7,1.,x));
  } else if(mode<1.5) {
    // Soft shaft with a bright core and streaks of light.
    float threads = pow(abs(cos(19.*p.x + seed + t*3.)), 16.);
    light = (.25+threads*.45)*pow(1.-x,2.) + 1.6*pow(1.-x,13.);
    light *= (1.-smoothstep(.22,1.,h)) * smoothstep(0.,.035,h);
  } else if(mode<2.5) {
    float halo = max(0.,1.-length(p));
    light = halo*halo * (1. + line(p.x,.036) + 2.*line(p.y,.06));
  } else if(mode<3.5){
    float r = length(p);
    float plus = (1.-smoothstep(.079,.101,min(x,abs(p.y))))*(1.-smoothstep(.27,.3,r));
    vec3 orb = tint*(line(r-.42,.045)+.28*line(r-.38,.54)+.36*(1.-smoothstep(.37,.44,r)));
    gl_FragColor=vec4(orb+plus,1.);
    return;
  } else if(mode<4.5) {
    float strands = abs(sin(p.x*24.+.15*sin(t*3.+h*7.)));
    light = (.16+.58*line(strands,.15)+.27*noise(vec2(p.x*17.,h*2.-t))) * (1.-smoothstep(.4,1.,h));
  } else if(mode<5.5) {
    float r=length(p);
    float rays=.5+.5*cos(atan(p.y,p.x)*18.+t*1.5);
    light = .8*line(r-.79,.06)+.32*line(r-.8,.18)+.48*line(r-.68,.08)*rays+.26*(1.-smoothstep(.6,.8,r));
  } else if (mode>9.5) {
    float dust = noise(p*3.+vec2(seed,t))+.44*noise(p*7.-t);
    light = smoothstep(.18,.96,dust)*(1.-smoothstep(.04,1.,length(p)));
  } else if (mode>8.5) {
    // A liquid head with a tapered, breaking tail and a softer orange fringe.
    float n = noise(vec2(p.x*2.4,h*7.-t*6.+seed));
    float w = .051+.52*h+.21*(n-.5);
    float d = abs(p.x+.16*(n-.5)*(1.-h))-w;
    float body = (1.-smoothstep(-.05,.055,d))*smoothstep(.04,.41,h);
    body *= 1.-smoothstep(.74,.82,h+.089*pow(x/.48,2.));
    float halo = pow(max(0.,1.-length(vec2(p.x,p.y-.17))),2.);
    vec3 lava = vec3(1.,.146,.008)*(body+.92*halo) + vec3(1.,.69,.068)*body*line(x,w*.9+.01);
    gl_FragColor=vec4(lava*params.w,1.);
    return;
  } else {
    // Impact sprite in camera space. The hot core fades before the cutting edge.
    float r=length(p);
    float a=atan(p.y,p.x);
    float fade=1.-t;
    float core=pow(max(0.,1.-r*4.8),2.)*fade;
    float rays=pow(max(0.,cos(11.*a+seed)),20.)*pow(max(0.,1.-r),2.);
    float ring=line(r-.17-.54*t,.025+.038*fade);
    float edge=line(p.y+.11*p.x*p.x,.012+.042*fade)*(1.-smoothstep(.1,.98,x));
    float halo=line(p.y,.16)*(1.-smoothstep(.1,.85,x));
    if (mode>7.5) {
      gl_FragColor=vec4((tint*(edge+.43*halo)+vec3(.34*edge))*params.w,1.);
      return;
    }
    float flare = mode<6.5 ? edge*1.35+halo*.39+.36*ring : ring*1.6+.8*line(r-.09-.54*t,.02);
    gl_FragColor=vec4((tint*(flare+1.5*rays+core)+vec3(core*3.+edge*.58))*params.w,1.);
    return;
  }
  gl_FragColor = vec4(tint * light*params.w,1.);
}`;
