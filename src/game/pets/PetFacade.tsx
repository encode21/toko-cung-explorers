/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import { doorOpen } from "./layout";
import { useMemo, useEffect, useRef } from "react";
import { CanvasTexture, SphereGeometry, SRGBColorSpace, TorusGeometry, type Mesh } from "three";
import { flowerBox } from "./pet-foliage";
import { Pieces } from "./pieces";
import { TabletDetail } from "@/game/world/TabletDetail";

export function Sign({
  text,
  x,
  y,
  z,
  w,
  h,
  color = "#fff9e8",
}: {
  text: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  color?: string;
}) {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 160;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = color;
    ctx.font = "900 120px system-ui,sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 384, 76, 738);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, [text, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[x, y, z]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
export function Structure({ make }: { make: () => Mesh }) {
  const mesh = useMemo(make, [make]);
  useEffect(() => () => mesh.geometry.dispose(), [mesh]);
  return <primitive object={mesh} />;
}
const ivory = "#fff2dc",
  wood = "#cb8850",
  teal = "#157772",
  dark = "#342436",
  orange = "#ff8636";
/** The same shapes with few faces and no leaves, for phones and tablets further down the street. */
class DistantPieces extends Pieces {
  override box(...[c, p, s, , r]: Parameters<Pieces["box"]>) {
    super.box(c, p, s, 0, r);
  }
  override ball(...[c, p, s, r = [0, 0, 0]]: Parameters<Pieces["ball"]>) {
    this.geometry(
      new SphereGeometry(1, 8, 5)
        .scale(...s)
        .rotateZ(r[2])
        .translate(...p),
      c,
    );
  }
  override ring(...[c, p, radius, width]: Parameters<Pieces["ring"]>) {
    this.geometry(new TorusGeometry(radius, width, 4, 16).translate(...p), c);
  }
}
function planter(b: Pieces, at: [number, number, number], width: number, clumps: number) {
  if (!(b instanceof DistantPieces)) return flowerBox(b, at, width, clumps);
  const step = width / (clumps * 2);
  for (let i = 0; i < clumps * 2; i++) {
    const x = at[0] - width / 2 + step * (i + 0.5);
    b.ball(
      i % 2 ? "#4f9a3f" : "#1d5f43",
      [x, at[1] + 0.2, at[2]],
      [step * 0.8, i % 3 ? 0.38 : 0.52, 0.24],
    );
  }
}
function exterior(b = new Pieces()) {
  b.box(ivory, [0, 3.54, -0.22], [6.96, 7, 5.48], 0.23);
  b.box(teal, [0, 6.87, -0.08], [7.07, 0.24, 5.89], 0.11);
  b.box(ivory, [-1.81, 3.7, 2.37], [3.29, 7.24, 1.16], 0.38);
  b.box("#884929", [1.66, 3.27, 2.49], [3.48, 6.54, 0.46], 0.21);
  for (let j = 0; j < 26; j++) {
    const x = 0.013 + j * 0.132,
      top = 5.92 + 0.81 * Math.cos((x - 1.62) * 0.95);
    b.box(
      j % 3 === 1 ? "#e9b477" : wood,
      [x, top / 2, 2.766 + 0.204 * Math.sin(x * 0.97)],
      [0.103, top, 0.143],
      0.03,
    );
  }
  for (const i of [-1, 1]) {
    b.box(ivory, [1.45 + i * 1.285, 1.62, 3.057], [0.236, 3.24, 0.32], 0.092);
  }
  b.box(teal, [1.45, 3.1, 3.29], [3.347, 0.23, 1.164], 0.107);
  b.box(ivory, [1.45, 3.25, 3.29], [3.457, 0.151, 1.23], 0.074);
  b.paw(dark, [1.586, 4.907, 3.05], 2.12);
  b.paw(orange, [1.586, 4.94, 3.134], 1.87);
  // Cat mascot in a porthole.
  const x = -1.846;
  b.ball(teal, [x, 2.935, 2.989], [1.42, 1.42, 0.102]);
  b.ring("#ffbb58", [x, 2.935, 3.077], 1.355, 0.086, [0, 0, 0]);
  b.ball(orange, [x, 2.866, 3.065], [0.978, 0.856, 0.32]);
  for (const i of [-1, 1]) {
    b.tube(orange, [x + i * 0.636, 3.534, 3.114], 0.044, 0.462, 0.83, [0, 0, -i * 0.273], 6);
    b.ball(dark, [x + i * 0.386, 2.997, 3.372], [0.094, 0.15, 0.047]);
    b.ball(ivory, [x + i * 0.35, 3.045, 3.42], [0.03, 0.039, 0.02]);
    b.ball(ivory, [x + i * 0.149, 2.665, 3.372], [0.161, 0.137, 0.048]);
    b.ball(ivory, [x + i * 0.597, 1.892, 3.193], [0.295, 0.208, 0.186]);
    for (let k = 0; k < 2; k++)
      b.box(dark, [x + i * 0.828, 2.751 - 0.153 * k, 3.331], [0.412, 0.029, 0.024], 0, [
        0,
        0,
        i * (0.12 - 0.3 * k),
      ]);
  }
  b.ball(dark, [x, 2.771, 3.409], [0.093, 0.069, 0.047]);
  b.box(orange, [x, 5.635, 3.05], [3.26, 1.622, 0.443], 0.212);
  b.box(teal, [x, 5.647, 3.217], [3.135, 1.503, 0.237], 0.106);
  // Keep the recess for the open door clear of the planter.
  b.box(ivory, [-2, 0.35, 3.042], [2.9, 0.637, 0.959], 0.186);
  planter(b, [-2, 0.668, 3.22], 2.9, 5);
  b.box(teal, [1.45, 0.099, 3.6], [2.653, 0.083, 1.208], 0.04);
  b.box("#ffd698", [1.45, 1.56, 3.05], [2.35, 3, 0.09]);
  b.box("#fff5d5", [1.45, 1.55, 3.11], [2.16, 2.9, 0.03]);
  // The threshold recedes into a lit lobby behind the moving glass.
  b.box("#bc7955", [1.45, 1.55, 3.132], [2.14, 2.87, 0.01]);
  b.box("#f8c994", [1.45, 1.54, 3.141], [1.79, 2.41, 0.008]);
  b.box("#ffefc9", [1.45, 1.51, 3.151], [1.43, 2.04, 0.009]);
  b.paw("#ffac53", [1.45, 1.5, 3.159], 0.73);
  for (let j = 0; j < 3; j++) {
    const w = 1.5 + j * 0.24;
    b.box(j % 2 ? "#f1bc81" : "#ffedc7", [1.45, 0.43 - 0.132 * j, 3.157], [w, 0.135, 0.015]);
    b.box(ivory, [1.45, 2.61 + 0.13 * j, 3.158], [w, 0.122, 0.012]);
  }
  return b.mesh();
}
function wingWall(b = new Pieces()) {
  for (let j = 0; j < 26; j++) {
    const x = -2.55 + 0.2 * j,
      h = 3.48 + 0.9 * Math.sin(x * 1.18);
    b.box(j % 3 ? wood : "#e8aa62", [x, h / 2, 0.02], [0.184, h, 0.1], 0.032);
    b.ball(orange, [x, h, 0.025], [0.14, 0.13, 0.08]);
  }
  for (let j = -1; j <= 1; j++) {
    const x = j * 1.6,
      y = 3.85 + 0.8 * Math.sin(x * 1.18);
    b.ball(teal, [x, y, 0.12], [0.68, 0.54, 0.1]);
    b.ring("#ffc15a", [x, y, 0.216], 0.57, 0.064, [0, 0, 0]);
    b.paw(ivory, [x, y, 0.225], 0.57);
  }
  b.box(teal, [0, 0.33, 0.14], [5.19, 0.58, 0.52], 0.13);
  planter(b, [0, 0.62, 0.236], 5.19, 9);
  return b.mesh();
}
function leaf(i: number) {
  const b = new Pieces();
  b.box(teal, [i * 0.57, 1.54, 0], [1.15, 3, 0.17], 0.057);
  b.box("#77bcbc", [i * 0.57, 1.72, 0.103], [1.008, 2.39, 0.06], 0.026);
  b.box("#b5ebda", [i * 0.57, 2.18, 0.143], [0.964, 0.153, 0.02], 0, [0, 0, 0.38]);
  b.box("#ffd488", [i * 0.132, 1.406, 0.167], [0.062, 0.71, 0.097], 0.027);
  return b.mesh();
}
export function SlidingDoors({ exitLeaf }: { exitLeaf?: (side: number) => Mesh }) {
  const exit = !!exitLeaf;
  const left = useRef<Group>(null),
    right = useRef<Group>(null);
  const parts = useMemo(() => {
    const make = exitLeaf ?? leaf;
    return [() => make(-1), () => make(1)] as const;
  }, [exitLeaf]);
  useFrame((_, dt) => {
    if (!left.current || !right.current) return;
    const x = MathUtils.damp(
      right.current.position.x,
      doorOpen[exit ? "exit" : "enter"] ? (exit ? 1.82 : 0.82) : 0,
      12,
      Math.min(0.1, dt),
    );
    right.current.position.x = x;
    left.current.position.x = -x;
  });
  return (
    <group position={exit ? [0, 0, 0] : [1.45, 0, 3.23]}>
      <group ref={left}>
        <Structure make={parts[0]} />
      </group>
      <group ref={right}>
        <Structure make={parts[1]} />
      </group>
    </group>
  );
}
const distantExterior = () => exterior(new DistantPieces());
const distantWingWall = () => wingWall(new DistantPieces());
function Walls({ front, wing }: { front: () => Mesh; wing: () => Mesh }) {
  return (
    <>
      {[-1, 1].map((i) => (
        <group key={i} position={[i * 3.48, 0, -0.2]} rotation-y={(i * Math.PI) / 2}>
          <Structure make={wing} />
        </group>
      ))}
      <Structure make={front} />
    </>
  );
}
export function PetFacade() {
  return (
    <group name="Cung Pet House" scale={[1.3, 1.29, 1]}>
      <SlidingDoors />
      <TabletDetail
        phones
        distance={16}
        far={<Walls front={distantExterior} wing={distantWingWall} />}
      >
        <Walls front={exterior} wing={wingWall} />
      </TabletDetail>
      <Sign x={-1.85} y={5.96} z={3.35} text="CUNG" w={2.76} h={0.746} />
      <Sign x={-1.85} y={5.35} z={3.35} text="PET HOUSE" w={2.66} h={0.556} color="#ffdb73" />
    </group>
  );
}
