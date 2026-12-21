/** @jsxImportSource @/game/jsx */
import { useMemo, type RefObject } from "react";
import type { Group } from "three";
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import { shape, orb, rod, sides } from "./lamp-details";
import { homeItem } from "./design";
import { dimensions, passageHeight, usePanel, type Brush } from "./opening-parts";
import { doorArt } from "./door-art";

const gold = "#edad4a",
  ivory = "#ffefd3",
  oak = "#a55b30",
  steel = "#303845";
const frames: Record<string, [string, string]> = {
  pintuvip: ["#472524", gold],
  pintukamar: ["#322528", "#dfaf65"],
  pintupesta: ["#7b4128", "#ffce75"],
  pintupohon: ["#8c4b26", "#d89044"],
  pintuunicorn: ["#ffecf0", "#fc8fc7"],
  pintuhati: ["#ef526a", ivory],
  pintuaman: [steel, "#97b7c5"],
  pintunatural: ["#efd4aa", oak],
  pintulucu: ["#fff3ed", "#ed8fa9"],
  pintupastel: [ivory, "#7dcfbf"],
  pintumodern: ["#211f2b", "#9c9fa8"],
};
function casing(id: string, opening: number) {
  const [w, d, h] = dimensions(id),
    post = (w - opening) / 2;
  const [body, accent] = frames[id]!;
  const parts = [shape([0, h - 0.08, 0], [w, 0.16, d - 0.04], body)];
  for (const s of sides) {
    parts.push(shape([(s * (w - post)) / 2, 1.35, 0], [post, 2.7, d - 0.04], body));
    parts.push(shape([(s * (w - post)) / 2, 1.35, 0], [0.045, 2.7, d], accent));
  }
  parts.push(shape([0, h - 0.08, 0], [w - 0.028, 0.048, d], accent));
  return parts;
}
function towers() {
  const pieces: AssetPart[] = [shape([0, 2.57, 0], [2.74, 0.18, 0.32], "#5d3324")];
  for (const s of sides) {
    const x = s * 1.47;
    for (let i = 0; i < 8; i++)
      pieces.push(
        shape(
          [x, 0.18 + i * 0.32, 0],
          [0.565, 0.324, 0.65],
          i % 2 ? "#625663" : "#524958",
          "bevel",
        ),
      );
    for (const y of [0.105, 2.59])
      pieces.push(shape([x, y, 0], [0.64, 0.21, 0.75], "#393644", "bevel"));
    for (const y of [0.29, 2.42]) pieces.push(shape([x, y, 0], [0.62, 0.12, 0.73], "#8b7880"));
    pieces.push(
      shape([x, 1.35, 0.35], [0.25, 0.42, 0.1], "#312932"),
      rod([x, 1.23, 0.38], [x, 1.85, 0.57], 0.1, oak),
      shape([x, 1.79, 0.56], [0.28, 0.24, 0.28], "#38323b", "taper"),
      shape([x, 1.87, 0.56], [0.32, 0.065, 0.32], gold, "cylinder"),
      orb(x, 2.04, 0.56, 0.26, "#ff7617", 0.36),
      shape([x, 2.22, 0.56], [0.22, 0.37, 0.22], "#ff8c1f", "cone", { rz: s * 0.26 }),
      orb(x, 2, 0.655, 0.15, "#ffec65", 0.25, 0.13),
    );
  }
  return pieces;
}
function parkSign(c: Brush) {
  c.font = "1000 96px Arial, sans-serif";
  c.textAlign = "center";
  c.lineWidth = 14;
  c.strokeStyle = "#4a2923";
  for (const [i, ch] of Array.from("DINOPARK").entries()) {
    c.save();
    const dx = i - 3.5;
    c.translate(256 + dx * 58 + (dx < 0 ? -9 : 9), 96 + dx * dx * 2.1);
    c.rotate(dx * 0.065);
    c.strokeText(ch, 0, 0, 58);
    c.fillStyle = i < 4 ? "#ffe755" : "#ff9534";
    c.fillText(ch, 0, 0, 58);
    c.restore();
  }
}
function Arch() {
  const map = usePanel("park", parkSign, 512, 140);
  return (
    <group position={[0, 2.965, 0]}>
      {sides.map((s) => (
        <mesh key={s} position-z={s * 0.1} rotation-y={s < 0 ? Math.PI : 0}>
          <planeGeometry args={[3.02, 0.7]} />
          <meshStandardMaterial map={map} alphaTest={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function fittings(id: string, w: number) {
  const parts: AssetPart[] = [];
  const metal =
    id === "pintumodern"
      ? "#d0dceb"
      : id === "pintuhati"
        ? "#6fc8dd"
        : id === "pintupesta"
          ? "#261e26"
          : gold;
  for (const s of sides) {
    const x = w / 2 - 0.134;
    if (id === "gerbangdino") {
      for (const y of [0.32, 2.16])
        parts.push(shape([0, y, 0.105 * s], [w, 0.15, 0.09], "#6f3826"));
      parts.push(rod([-0.45, 0.4, s * 0.108], [0.45, 2.08, s * 0.108], 0.14, "#7f4228", "box"));
    } else if (id === "pintuaman") {
      parts.push(
        shape([x, 1.33, 0.089 * s], [0.22, 0.4, 0.08], steel, "bevel"),
        shape([x, 1.44, 0.135 * s], [0.153, 0.083, 0.02], "#44faff"),
      );
      for (let j = 0; j < 9; j++)
        parts.push(
          shape(
            [x + ((j % 3) - 1) * 0.051, 1.33 - Math.floor(j / 3) * 0.05, 0.136 * s],
            [0.03, 0.03, 0.02],
            "#a4c2ce",
          ),
        );
    } else if (["pintuvip", "pintupesta", "pintumodern"].includes(id)) {
      const len = id === "pintuvip" ? 0.62 : 0.34;
      for (const y of [1.3 - len, 1.3 + len])
        parts.push(shape([x, y, 0.108 * s], [0.058, 0.066, 0.113], metal, "bevel"));
      parts.push(shape([x, 1.3, 0.16 * s], [0.055, len * 2, 0.06], metal, "bevel"));
    } else {
      parts.push(
        shape([x, 1.19, 0.075 * s], [0.112, 0.23, 0.046], metal, "bevel"),
        rod([x, 1.23, 0.078 * s], [x, 1.23, 0.145 * s], 0.062, metal),
      );
      if (w < 1) parts.push(orb(x, 1.23, 0.14 * s, 0.11, metal));
      else parts.push(shape([x - 0.081, 1.23, 0.145 * s], [0.22, 0.057, 0.062], metal, "bevel"));
      if (id === "pintunatural")
        parts.push(
          shape([0, 1.94, 0.091 * s], [0.183, 0.183, 0.32], gold, "rim"),
          orb(0, 2.02, 0.1 * s, 0.086, metal),
        );
    }
  }
  return parts;
}

// The left hinge has its pivot at -opening/2. Mirror the second leaf about the centre.
export function HomeDoor({ itemId, hinges }: { itemId: string; hinges?: RefObject<Group | null> }) {
  const gate = itemId === "gerbangdino";
  const double = gate || ["pintupesta", "pintupohon", "pintupastel"].includes(itemId);
  const width = homeItem(itemId)!.doorWidth!;
  const leaf = width / (double ? 2 : 1);
  const h = passageHeight(itemId);
  const map = usePanel(itemId, doorArt, 256, 512);
  const frame = useMemo(() => (gate ? towers() : casing(itemId, width)), [gate, itemId, width]);
  const hardware = useMemo(() => fittings(itemId, leaf), [itemId, leaf]);
  return (
    <>
      <StyledBatch items={frame} />
      {gate && <Arch />}
      <group ref={hinges ?? null} name="HomeDoorHinges">
        {(double ? sides : [-1]).map((s) => (
          <group key={s} position-x={(s * width) / 2}>
            <group position-x={(-s * leaf) / 2} scale-x={-s}>
              <mesh position-y={h / 2} castShadow receiveShadow>
                <boxGeometry args={[leaf - 0.015, h - 0.035, 0.1]} />
                <meshStandardMaterial color={gate ? oak : frames[itemId]![0]} />
              </mesh>
              {sides.map((side) => (
                <mesh
                  key={side}
                  position={[0, h / 2, side * 0.052]}
                  scale-x={side}
                  rotation-y={side < 0 ? Math.PI : 0}
                  receiveShadow
                >
                  <planeGeometry args={[leaf - 0.017, h - 0.038]} />
                  <meshStandardMaterial map={map} roughness={0.64} />
                </mesh>
              ))}
              <StyledBatch items={hardware} />
            </group>
          </group>
        ))}
      </group>
    </>
  );
}
