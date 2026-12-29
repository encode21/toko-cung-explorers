/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { Sign, SlidingDoors, Structure } from "./PetFacade";
import { PET_RADIUS } from "./layout";
import { Pieces } from "./pieces";

const aluminium = "#e0dcd1",
  edge = "#958d84";
function doorPanel(side: number) {
  const b = new Pieces();
  b.box("#34494f", [side * 0.995, 1.69, 0], [1.982, 3.38, 0.115], 0.023);
  b.box("#506267", [side * 0.996, 1.705, 0.057], [1.94, 3.31, 0.026], 0.012);
  for (const y of [1.13, 1.79])
    b.tube(edge, [side * 0.226, y, 0.12], 0.043, 0.043, 0.104, [Math.PI / 2, 0, 0]);
  b.tube("#fff5de", [side * 0.226, 1.46, 0.169], 0.034, 0.034, 0.79);
  return b.mesh();
}

function frame() {
  const b = new Pieces();
  // A bright threshold behind both sliding panels, contained inside the atrium wall.
  b.box("#a1653e", [0, 2.87, -0.31], [8.42, 5.97, 0.46], 0.22);
  b.box("#d0955a", [0, 2.85, -0.183], [8.19, 5.79, 0.235], 0.11);
  b.box("#fffbec", [0, 1.73, -0.058], [4.04, 3.46, 0.009]);
  b.box(edge, [0, 4.16, 0.18], [7.29, 1.71, 0.124]);
  b.box("#b3a598", [0, 4.54, 0.253], [7.19, 0.79, 0.03]);
  b.box("#302a2b", [0, 3.761, 0.267], [3.65, 0.65, 0.055], 0.026);
  for (const side of [-1, 1]) {
    // Recess the leaves behind the two fixed sidelights when opened.
    b.box("#9a8c7e", [side * 2.775, 2.064, 0.212], [1.72, 4.128, 0.104]);
    b.box("#ab9c8b", [side * 2.775, 2.072, 0.268], [1.59, 3.929, 0.018]);
    for (const x of [1.94, 3.63])
      b.box(aluminium, [x * side, 2.48, 0.32], [0.144, 4.96, 0.15], 0.014);
  }
  for (const y of [0.058, 4.126, 4.969])
    b.box(aluminium, [0, y, 0.321], [7.398, 0.136, 0.15], 0.016);
  b.box(aluminium, [0, 3.366, 0.32], [3.84, 0.154, 0.15], 0.014);
  for (let i = 0; i < 4; i++)
    b.paw("#895232", [-2.8 + (i % 2 ? 0.268 : -0.268), 0.71 + i * 0.674, 0.296], 0.398 - i * 0.045);
  // Exit arrow on the dark transom.
  b.box("#fffbee", [1.456, 3.756, 0.311], [0.396, 0.05, 0.017]);
  for (const side of [-1, 1])
    b.box("#fffbee", [1.581, 3.756 + side * 0.075, 0.312], [0.217, 0.049, 0.018], 0, [
      0,
      0,
      (side * -Math.PI) / 4,
    ]);
  return b.mesh();
}

function DogDecal() {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 384;
    const ctx = c.getContext("2d")!;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.fillStyle = "#924f2d";
    ctx.strokeStyle = "#ffcd57";
    ctx.lineWidth = 8;
    for (const path of [
      "M210 317Q314 344 317 280Q319 254 278 219Q361 208 366 277Q375 367 215 350Z",
      "M80 348Q69 334 92 323L122 319L110 238L116 142Q26 144 23 84L78 72Q109 14 175 38Q228 53 210 117Q193 150 219 177Q310 273 254 348Z",
      "M173 46Q165 133 215 129Q267 116 228 73Q206 49 173 46Z",
      "M154 235L161 321Q123 324 130 348H253",
      "M221 241Q164 251 193 322Q171 328 176 347",
    ]) {
      const shape = new Path2D(path);
      ctx.fill(shape);
      ctx.stroke(shape);
    }
    ctx.fillStyle = "#392526";
    for (const [x, y, r] of [
      [109, 79, 8],
      [30, 89, 10],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const texture = new CanvasTexture(c);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[2.764, 0.879, 0.292]}>
      <planeGeometry args={[1.56, 1.61]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
export function PetExit() {
  return (
    <group position-z={PET_RADIUS - 0.82} rotation-y={Math.PI}>
      <Structure make={frame} />
      <SlidingDoors exitLeaf={doorPanel} />
      <DogDecal />
      <Sign text="Kembali ke kota" x={-0.22} y={3.76} z={0.303} w={2.85} h={0.526} />
    </group>
  );
}
