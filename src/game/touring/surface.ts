/** Relief from a height in metres. `dx` and `dy` are its change towards the next pixel. */
export const bumpGlsl = `
  vec3 bumped(vec3 n,float dx,float dy){
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
    vec3 a=cross(sy,n),b=cross(n,sx);
    float det=dot(sx,a);
    return normalize(abs(det)*n-sign(det)*(dx*a+dy*b));
  }
`;
