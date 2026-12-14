/** Both the room and the street facade supply wallUV in metres along the wall and upwards. */
export const BRICK_FINISH = `
  vec2 courses = wallUV / vec2(0.76, 0.35);
  vec2 aa = max(fwidth(courses), vec2(0.002));
  courses.x += 0.5 * mod(floor(courses.y), 2.0);
  vec2 edge = min(fract(courses), 1.0 - fract(courses));
  vec2 mortar = vec2(0.016, 0.034);
  vec2 face = smoothstep(mortar - aa * 0.5, mortar + aa * 0.5, edge);
  float shade = fract(sin(dot(floor(courses), vec2(127.1, 311.7))) * 43758.5453);
  diffuseColor.rgb *= 0.92 + 0.13 * shade;
  diffuseColor.rgb = mix(vec3(0.63, 0.49, 0.35), diffuseColor.rgb, min(face.x, face.y));
`;
