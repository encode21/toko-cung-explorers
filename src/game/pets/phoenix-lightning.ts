import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  type Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

// Face the strip towards the camera. A small minimum projected width keeps
// the core legible on phones, capped so distant pets don't light up the map.
const glow = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  toneMapped: false,
  forceSinglePass: true,
  vertexShader: `
    attribute vec3 along;
    attribute vec2 pulse;
    varying vec2 arc;
    void main() {
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      vec2 d = (mat3(modelViewMatrix) * along).xy;
      vec2 n = vec2(-d.y,d.x) / max(length(d),0.0001);
      float scale = length(modelViewMatrix[0].xyz);
      float width = max(scale, min(2.8 * scale, 0.411 * p.w / projectionMatrix[1][1]));
      vec2 proj = vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
      p.xy += n * proj * (pulse.y * scale + uv.x * uv.y * width * (0.64 + 0.36 * pulse.x));
      gl_Position = p;
      arc = vec2(uv.x,pulse.x);
    }`,
  fragmentShader: `
    varying vec2 arc;
    void main() {
      float d = abs(arc.x);
      float core = 1. - smoothstep(.112,.34,d);
      float glow = (1. - d) * (1. - d);
      vec3 color = mix(vec3(1.,.36,.001),vec3(1.,.915,.005),glow);
      gl_FragColor = vec4(mix(color,vec3(1.,1.,.705),core), arc.y * max(core,glow*1.10));
      #include <colorspace_fragment>
    }`,
});

type Point = [number, number, number];
type Zone = "Head" | "Body" | "Wing" | "Tail";
const period = 1.92;

export function phoenixLightning(parent: Group, zone: Zone, side = 1, neck = 0) {
  const positions: number[] = [],
    tangents: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const paths: { start: number; count: number; delay: number }[] = [];
  // Each branch shares its parent's mesh, with the ends pinned to the feathers.
  function path(points: Point[], delay: number, width: number, mirror = 1) {
    const start = positions.length / 3;
    paths.push({ start, count: points.length, delay });
    const strip = points.map(([x, y, z]) => new Vector3(mirror * x, y, z));
    const tangent = new Vector3();
    strip.forEach((p, j) => {
      tangent
        .subVectors(strip[Math.min(strip.length - 1, j + 1)]!, strip[Math.max(0, j - 1)]!)
        .normalize();
      const u = j / (strip.length - 1);
      const radius = width * (j === 0 || j === strip.length - 1 ? 0.04 : 1.1 - 0.48 * u);
      for (const k of [-1, 1]) {
        positions.push(p.x, p.y, p.z);
        tangents.push(tangent.x, tangent.y, tangent.z);
        uv.push(k, radius);
      }
      const v = start + j * 2;
      if (j) indices.push(v - 2, v - 1, v, v - 1, v + 1, v);
    });
  }

  if (zone === "Head") {
    // Curl behind the eye, across the cheek plumes and above the crown.
    for (const s of [-1, 1]) {
      const at = s > 0 ? 0 : 0.96;
      path(
        [
          [0.12, -0.18, 0.085],
          [0.26, -0.104, 0.04],
          [0.227, -0.055, -0.068],
          [0.333, -0.037, -0.111],
          [0.267, 0.051, -0.186],
          [0.303, 0.135, -0.255],
          [0.133, 0.252, -0.109],
          [0.183, 0.316, -0.154],
          [0.052, 0.436, -0.05],
        ],
        at,
        0.052,
        s,
      );
      path(
        [
          [0.267, 0.051, -0.186],
          [0.386, 0.141, -0.095],
          [0.39, 0.113, -0.041],
          [0.469, 0.22, -0.026],
        ],
        at + 0.12,
        0.031,
        s,
      );
    }
  } else if (zone === "Body") {
    for (const s of [-1, 1]) {
      const at = s > 0 ? 0.12 : 1.08;
      // Trace the neck, curve outside the chest, then fork towards the talons.
      path(
        [
          [0.152, neck - 0.041, 0.525],
          [0.207, neck - 0.121, 0.649],
          [0.178, 0.271, 0.663],
          [0.336, 0.235, 0.585],
          [0.309, 0.103, 0.539],
          [0.424, 0.041, 0.464],
          [0.302, -0.102, 0.39],
          [0.399, -0.126, 0.227],
          [0.259, -0.218, 0.133],
          [0.272, -0.36, 0.038],
          [0.117, -0.461, -0.061],
        ],
        at,
        0.064,
        s,
      );
      path(
        [
          [0.309, 0.103, 0.539],
          [0.213, 0.018, 0.639],
          [0.198, -0.066, 0.613],
          [0.073, -0.033, 0.692],
          [-0.086, -0.172, 0.544],
          [-0.142, -0.189, 0.362],
        ],
        at + 0.13,
        0.04,
        s,
      );
      path(
        [
          [0.337, 0.074, 0.388],
          [0.494, 0.002, 0.235],
          [0.387, -0.036, 0.184],
          [0.418, -0.161, 0.061],
          [0.315, -0.179, -0.027],
          [0.365, -0.256, -0.223],
          [0.233, -0.182, -0.355],
        ],
        at + 0.375,
        0.042,
        s,
      );
      // Sweep around the rider's outside flank, behind the saddle and down
      // the rump. The arcs stay below the rider's face when the mount banks.
      path(
        [
          [0.35, 0.132, 0.274],
          [0.481, 0.313, 0.096],
          [0.429, 0.157, -0.029],
          [0.546, 0.237, -0.232],
          [0.303, 0.185, -0.273],
          [0.339, 0.091, -0.418],
          [0.17, 0.265, -0.523],
          [0.206, 0.094, -0.614],
          [0.014, 0.12, -0.724],
          [-0.16, -0.019, -0.758],
        ],
        at + 0.61,
        0.067,
        s,
      );
      path(
        [
          [0.339, 0.091, -0.418],
          [0.271, -0.105, -0.448],
          [0.329, -0.183, -0.361],
          [0.208, -0.253, -0.283],
          [0.255, -0.409, -0.159],
          [0.144, -0.461, -0.08],
        ],
        at + 0.73,
        0.043,
        s,
      );
    }
  } else if (zone === "Wing") {
    const at = side === 1 ? 0.365 : 1.325;
    // Follow the wrist, with a fork over the leading edge and another flick
    // underneath. Keep the sparks visible when the wings fold on landing.
    path(
      [
        [-0.45, 0.075, 0.089],
        [-0.256, 0.203, 0.128],
        [-0.195, 0.131, 0.058],
        [-0.033, 0.198, 0.014],
        [0.098, 0.135, -0.052],
        [0.304, 0.289, 0.064],
        [0.293, 0.171, 0.09],
        [0.543, 0.212, 0.083],
        [0.673, 0.133, 0.013],
        [0.821, 0.238, 0.12],
        [0.876, 0.171, 0.054],
        [1.184, 0.124, 0.078],
      ],
      at,
      0.067,
      side,
    );
    path(
      [
        [0.304, 0.289, 0.064],
        [0.48, 0.385, -0.033],
        [0.544, 0.298, -0.112],
        [0.693, 0.362, -0.169],
        [0.745, 0.265, -0.31],
      ],
      at + 0.1,
      0.038,
      side,
    );
    path(
      [
        [-0.054, 0.089, -0.126],
        [0.133, 0.116, -0.258],
        [0.13, 0.188, -0.423],
        [0.274, 0.072, -0.391],
        [0.474, 0.153, -0.626],
        [0.483, 0.078, -0.504],
        [0.717, 0.104, -0.505],
        [0.942, 0.012, -0.322],
      ],
      at + 0.82,
      0.048,
      side,
    );
  } else {
    for (const s of [-1, 1]) {
      const at = s > 0 ? 0.592 : 1.552;
      path(
        [
          [0.104, 0.115, -0.056],
          [0.307, 0.154, -0.287],
          [0.258, 0.212, -0.424],
          [0.47, 0.126, -0.52],
          [0.371, 0.067, -0.652],
          [0.605, -0.112, -0.799],
          [0.403, -0.08, -0.855],
          [0.455, -0.136, -1.067],
          [0.29, 0.02, -1.225],
          [0.316, 0.009, -1.39],
          [0.09, 0.125, -1.66],
        ],
        at,
        0.067,
        s,
      );
      path(
        [
          [0.371, 0.067, -0.652],
          [0.214, 0.193, -0.716],
          [0.243, 0.236, -0.863],
          [0.047, 0.299, -0.952],
          [-0.079, 0.075, -1.164],
        ],
        at + 0.105,
        0.042,
        s,
      );
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("along", new Float32BufferAttribute(tangents, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  const pulse = new Float32BufferAttribute(new Float32Array(uv.length), 2).setUsage(
    DynamicDrawUsage,
  );
  geometry.setAttribute("pulse", pulse);
  geometry.setIndex(indices);
  const bolt = new Mesh(geometry, glow);
  bolt.name = zone + "Lightning";
  bolt.visible = false;
  parent.add(bolt);

  return (t: number, strength: number) => {
    bolt.visible = false;
    if (motion?.matches || strength < 0.04) return;
    for (const { start, count, delay } of paths) {
      const time = t - delay;
      const beat = Math.floor(time / period);
      const age = time - beat * period;
      for (let j = 0; j < count; j++) {
        const u = j / (count - 1);
        const phase = (age - 0.245 * u) / 0.694;
        const charge = phase > 0 && phase < 1 ? strength * Math.sin(Math.PI * phase) ** 0.62 : 0;
        if (charge > 0) bolt.visible = true;
        const bend =
          charge && j && j < count - 1 ? 0.034 * Math.sin(beat * 15.14 + j * 36.21 + age * 7.7) : 0;
        const k = start + j * 2;
        pulse.setXY(k, charge, bend);
        pulse.setXY(k + 1, charge, bend);
      }
    }
    if (bolt.visible) pulse.needsUpdate = true;
  };
}
