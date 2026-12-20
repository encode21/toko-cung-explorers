import { MathUtils } from "three";

export const vent = { x: -5423, z: -5499 };

/** The 30 m DEM smooths over the vent and the ribs between erosion channels.
 * Carve them into the same samples the renderer, ground queries and Rapier use.
 * Leave the rim trail, stair foundations and the horse approach untouched. */
export function detailCrater(grid: Uint16Array) {
  const smooth = MathUtils.smoothstep;
  for (let z = -5710; z <= -5150; z += 10) {
    for (let x = -5680; x <= -5140; x += 10) {
      const u = x + 5410,
        v = z + 5430;
      const r = Math.hypot(u / 274, v / 282);
      if (r >= 0.99) continue;
      const angle = Math.atan2(u, v);
      const channel = angle * 39 + 1.6 * Math.sin(13 * angle) + r * 3;
      const ribs = 7 * Math.sin(channel) + 3 * Math.sin(67 * angle - 6 * r);
      const ledge = 2.6 * Math.cos(91 * r + 2 * Math.sin(7 * angle));
      const walls = smooth(r, 0.14, 0.57) * (1 - smooth(r, 0.84, 0.96));
      const throat = Math.hypot(x - vent.x, (z - vent.z) * 1.18);
      // The DEM rounds the lip into a convex shoulder, hiding the floor
      // from the lookout. Cut an inward face behind the northern crest.
      const inset = z + 5710 - 0.24 * Math.abs(x + 5445);
      const face =
        smooth(inset, 2, 15) *
        (1 - smooth(inset, 114, 193)) *
        (1 - smooth(Math.abs(x + 5445), 45, 106));
      const dy =
        walls * (ribs + ledge) - 18 * (1 - smooth(throat, 12, 66)) - face * (10 + ribs * 0.4);
      const k = ((z + 9900) / 10) * 901 + (x + 9900) / 10;
      grid[k] = Math.max(0, grid[k]! + Math.round(50 * dy));
    }
  }
}

// The stone scan and erosion lookup are already bound by the terrain. Project
// layers by height, with darker gullies running across them down the slope.
export const volcanicAsh = `
  vec2 cone = worldPoint.xz + vec2(5410.,5430.);
  float radius = length(cone);
  if (radius < 510.) {
    float mask = 1. - smoothstep(335.,510.,radius);
    vec2 slope = cone / max(radius,1.);
    float grit = texture2D(hollows,cone*.0015).r;
    float patches = texture2D(hollows,cone*.00042).r;
    float rubble = texture2D(stone,worldPoint.xz*.06 + worldPoint.y*.046).r;
    float bed = worldPoint.y + 5.*patches + 1.6*grit + 1.3*rubble;
    float strata = .5 + .5*cos(bed*1.3 + 2.*sin(bed*.42));
    float ridge = texture2D(hollows, slope*.42 + vec2(grit,patches)*.011).r;
    float cliff = (1. - smoothstep(.82,.988,worldUp))*smoothstep(50.,135.,radius);
    float scar = smoothstep(.54,.77,ridge+.22*(grit-.5));
    vec3 tint = mix(vec3(.78,.74,.72),vec3(1.32,1.17,.98),patches);
    tint *= (.77 + .29*grit + .46*rubble);
    tint *= 1. + cliff * (.15*(strata-.5)*(.4+patches) + .61*(ridge-.5) - .38*scar);
    float ventDist = length(worldPoint.xz - vec2(${vent.x.toFixed(1)}, ${vent.z.toFixed(1)}));
    float deposit = (1. - smoothstep(58.,129.,ventDist))*smoothstep(.53,.8,grit*.4+patches*.5+rubble*.6);
    tint = mix(tint,vec3(2.35,1.98,.82),deposit);
    tint *= .29+.71*smoothstep(21.,58.,ventDist);
    diffuseColor.rgb *= mix(vec3(1.),tint,mask);
  }
`;
