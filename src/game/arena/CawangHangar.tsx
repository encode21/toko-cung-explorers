/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { BoxGeometry, Color, Float32BufferAttribute } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Batch the steel frame, skyline and freight into a single static draw.
function hangar() {
  const parts: BoxGeometry[] = [];
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: string,
    tilt = 0,
  ) {
    const g = new BoxGeometry(w, h, d);
    g.rotateZ(tilt);
    g.translate(x, y, z);
    const color = new Color(paint);
    const colors = new Float32Array(g.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  block(0, -0.12, -1, 18, 0.18, 16, "#344554");
  block(0, 2.85, -1, 18, 0.2, 14, "#202c3c");
  for (let i = -13; i <= 13; i++) {
    const h = 1.15 + Math.cos(i * 4.7) * 0.94;
    const x = i * 1.25;
    block(x, h / 2 - 0.5, -13, 1.18, h + 1, 1, "#8797ae");
    for (let y = 0.23; y < h; y += 0.32) block(x, y, -12.48, 1.14, 0.13, 0.04, "#49677f");
  }
  for (const z of [-6, -3, -0.4]) {
    block(0, 2.56, z, 15, 0.44, 0.46, "#1e2837");
    block(0, 2.36, z, 14, 0.07, 0.54, "#657482");
    for (const s of [-1, 1]) {
      const x = 3.25 - z * 0.13;
      block(s * x, 1.17, z, 0.42, 2.4, 0.48, "#252f41");
      block(s * x, 1.07, z + 0.25, 0.19, 2.25, 0.06, "#617080");
      block(s * (x - 0.54), 1.92, z, 0.31, 1.65, 0.46, "#364353", s * 0.88);
      block(s * (x - 0.54), 1.92, z + 0.24, 0.057, 1.4, 0.018, "#ffae47", s * 0.88);
      block(s * 1.72, 2.29, z, 1.82, 0.085, 0.12, "#f1faff");
      for (let y = 0.14; y < 0.8; y += 0.16)
        block(s * x, y, z + 0.31, 0.38, 0.06, 0.02, "#ffad34", s * 0.25);
    }
  }
  for (const s of [-1, 1]) {
    block(s * 4, 1.35, -1, 0.22, 3, 9, "#101c2d");
    block(s * 2.86, 0.48, -4.55, 2.08, 1, 1.75, "#28384b");
    for (let i = 0; i < 3; i++) {
      const x = s * (2.42 + i * 0.73),
        y = 0.35 + (i === 1 ? 0.66 : 0);
      block(x, y, -2.5, 0.69, 0.68, 0.75, "#5b5d57");
      for (const v of [-1, 1]) {
        block(x + v * 0.26, y, -2.11, 0.056, 0.67, 0.034, "#242937");
        block(x, y + v * 0.28, -2.1, 0.7, 0.065, 0.05, "#303542");
      }
      block(x, y, -2.1, 0.27, 0.1, 0.05, "#dda449");
      for (let k = 0; k < 3; k++)
        block(x - 0.09 + k * 0.07, y - 0.13, -2.1, 0.04, 0.08, 0.05, "#373f47", -0.25);
    }
    for (let i = 1; i < 20; i++) block(s * (i * 0.125), 0.012, 1.64, 0.062, 0.012, 0.11, "#d99f45");
  }
  return mergeGeometries(parts);
}

export function CawangHangar({ red }: { red: boolean }) {
  const frame = useMemo(hangar, []);
  const accent = red ? "#ff4d42" : "#4fc6ff";
  return (
    <>
      <color attach="background" args={["#bad9f4"]} />
      <fog attach="fog" args={["#adc9e8", 5.5, 22]} />
      <mesh position={[0, 1, -18]}>
        <planeGeometry args={[40, 17]} />
        <shaderMaterial
          depthWrite={false}
          vertexShader="varying vec2 sky; void main(){ sky=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }"
          fragmentShader={`varying vec2 sky;
          void main(){
            vec3 rgb=mix(vec3(1.,.86,.67),vec3(.34,.64,.94),smoothstep(.43,.87,sky.y));
            rgb+=vec3(1.,.75,.42)*.48*exp(-length(sky-vec2(.61,.58))*14.);
            gl_FragColor=vec4(rgb,1.);
          }`}
        />
      </mesh>
      <mesh geometry={frame}>
        <meshStandardMaterial vertexColors />
      </mesh>
      <mesh position-y={-0.062}>
        <cylinderGeometry args={[3.15, 3.24, 0.11, 80]} />
        <meshStandardMaterial color="#505e6b" metalness={0.36} roughness={0.49} />
      </mesh>
      {[2.42, 2.52, 3.04].map((r, i) => (
        <mesh key={r} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[r, r + 0.048, 80]} />
          <meshBasicMaterial color={i === 1 ? accent : "#192331"} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 1.72, 2.29, -5.91]}>
            <boxGeometry args={[1.8, 0.05, 0.03]} />
            <meshBasicMaterial color={accent} />
          </mesh>
          <mesh position={[s * 2.85, 0.85, -3.65]}>
            <boxGeometry args={[1.93, 0.076, 0.07]} />
            <meshBasicMaterial color={accent} />
          </mesh>
          <mesh position={[s * 3.23, 1.35, -0.1]}>
            <boxGeometry args={[0.06, 1.7, 0.07]} />
            <meshBasicMaterial color={accent} />
          </mesh>
          <pointLight
            color={accent}
            position={[s * 1.55, 0.4, -0.95]}
            intensity={1.8}
            distance={3.3}
          />
        </group>
      ))}
    </>
  );
}
