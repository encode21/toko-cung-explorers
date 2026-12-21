/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import { shape, orb, sides, rod } from "./lamp-details";
import { dimensions, usePanel } from "./opening-parts";
import { paneArt } from "./window-art";

const cream = "#fff4da",
  cocoa = "#603427",
  pink = "#ff829b";
function shades(id: string): [string, string] {
  if (id.startsWith("jendelanatural")) return [cream, "#92502c"];
  if (id.startsWith("jendelamodern")) return ["#252832", "#414657"];
  if (id.startsWith("jendelapastel")) return ["#83d7bf", "#fffef5"];
  if (id.startsWith("jendelalucu")) return ["#f8a7bc", cream];
  switch (id) {
    case "jendelalavender":
      return ["#d7c7f2", "#9881c4"];
    case "jendelabening":
      return ["#37323c", "#ada393"];
    case "jendelalolipop":
      return [pink, cocoa];
    case "jendelahati":
      return ["#e93653", cream];
    case "jendelabelang":
    case "jendelakopi":
      return [cocoa, "#ab663c"];
    default:
      return ["#fffbed", "#e1d5cd"];
  }
}
function awning(p: AssetPart[], stripe: boolean) {
  const base = stripe ? "#e9a73e" : "#713927";
  for (let i = 0; i < 9; i++) {
    const color = stripe && i % 2 === 1 ? cream : base;
    const x = (i - 4) * 0.17;
    p.push(
      shape([x, 1.5, 0.048], [0.17, 0.055, 0.64], color, "box", { rx: 0.54 }),
      shape([x, 1.27, 0.302], [0.17, 0.16, 0.05], color),
      orb(x, 1.19, 0.302, 0.17, color, 0.12, 0.052),
    );
  }
  if (!stripe) {
    p.push(
      shape([0, 1.27, 0.33], [0.14, 0.089, 0.017], cream, "bevel"),
      shape([0, 1.21, 0.33], [0.192, 0.016, 0.013], cream),
      shape([0.076, 1.27, 0.336], [0.069, 0.069, 0.122], cream, "rim"),
    );
    for (const x of [-0.035, 0.016])
      p.push(rod([x, 1.32, 0.33], [x + 0.013, 1.358, 0.33], 0.01, cream));
  }
}
function sweets(p: AssetPart[]) {
  for (const s of sides) {
    const x = s * 0.618;
    for (let i = 0; i < 12; i++)
      p.push(
        shape(
          [x, 0.197 + i * 0.122, 0.018],
          [0.155, 0.126, 0.155],
          i % 2 ? "#fff7df" : "#f23852",
          "cylinder",
        ),
      );
    p.push(orb(x, 1.614, 0.018, 0.194, pink, 0.184));
  }
  for (const y of [0.075, 1.58]) p.push(shape([0, y, -0.01], [1.48, 0.15, 0.265], cocoa, "bevel"));
  p.push(
    shape([0, 1.67, 0], [1.36, 0.066, 0.22], "#ffde95", "bevel"),
    orb(0, 1.764, 0, 0.74, pink, 0.397, 0.42),
    orb(0, 1.895, 0.003, 0.476, "#ffd5cb", 0.24, 0.32),
    orb(0.03, 2.029, 0.05, 0.166, "#ed3045"),
    rod([0.03, 2.06, 0.045], [0.108, 2.145, 0.045], 0.021, "#4e8632"),
  );
  for (let i = 0; i < 5; i++)
    p.push(orb((i - 2) * 0.147, 1.672, 0.134, 0.155, pink, 0.13 + (i % 2) * 0.078, 0.124));
}
function buildWindow(id: string) {
  const [w, d, h] = dimensions(id);
  const [body, trim] = shades(id);
  const p: AssetPart[] = [];
  const candy = id === "jendelalolipop";
  const plain = id === "jendelabening";
  const cafe = id === "jendelabelang" || id === "jendelakopi";
  const shutter = id === "jendelalavender";
  const stained = id === "jendelabintang" || id === "jendelapatri";
  const span = shutter ? w * 0.66 : candy ? w - 0.15 : w;
  const height = candy ? 1.615 : h;
  const back = -d / 2,
    depth = cafe ? 0.129 : candy ? 0.205 : d * 0.75;
  const face = back + depth;
  const size = plain ? 0.036 : stained ? 0.122 : 0.077;
  const thickness = plain ? 0.013 : 0.027;
  const glassW = span - 2 * size,
    glassH = height - 2 * size;
  for (const s of sides) {
    p.push(
      shape([(s * (span - size)) / 2, height / 2, back + depth / 2], [size, height, depth], body),
      shape(
        [0, height / 2 + (s * (height - size)) / 2, back + depth / 2],
        [glassW, size, depth],
        body,
      ),
      shape([(s * glassW) / 2, height / 2, face], [thickness, glassH, thickness], trim),
      shape(
        [0, height / 2 + (s * glassH) / 2, face],
        [glassW + thickness, thickness, thickness],
        trim,
      ),
    );
    if (shutter) {
      const x = (s * (span + w)) / 4;
      p.push(shape([x, h / 2, -0.036], [(w - span) / 2, h, 0.16], body, "bevel"));
      for (let k = 0; k < 11; k++)
        p.push(
          shape([x, 0.16 + k * 0.118, 0.069], [0.234, 0.102, 0.052], trim, "box", { rx: -0.33 }),
        );
    }
  }
  function bars(cols: number, rows: number, t = 0.038) {
    for (let i = 1; i < cols; i++)
      p.push(
        shape([(i / cols - 0.5) * glassW, height / 2, face - 0.014], [t, glassH, 0.045], trim),
      );
    for (let i = 1; i < rows; i++)
      p.push(shape([0, size + (i * glassH) / rows, face - 0.01], [glassW, t, 0.045], trim));
  }
  if (candy) sweets(p);
  else if (!plain && !stained) {
    p.push(
      shape([0, 0.029, back + (cafe ? 0.22 : d) / 2], [w, 0.058, cafe ? 0.22 : d], body, "bevel"),
    );
    if (cafe) {
      bars(3, 1, 0.047);
      p.push(shape([0, 1.66, face], [span, 0.074, 0.07], body));
      awning(p, id === "jendelabelang");
    } else if (id === "jendelahati") bars(2, 1, 0.088);
    else if (id.startsWith("jendelalucu")) bars(2, h < 1 ? 5 : 9, 0.031);
    else if (id.startsWith("jendelanatural") || id.startsWith("jendelamodern")) {
      const modern = id.startsWith("jendelamodern");
      bars(modern && w > 2 ? 6 : w < 1 ? 3 : 4, 1, modern ? 0.025 : 0.044);
      p.push(shape([0, h * 0.34, face - 0.008], [glassW, 0.048, 0.045], trim));
    } else bars(w > 2 ? 4 : 2, 2, 0.049);
  }
  return { p, glassW, glassH, height, z: face - 0.041 };
}
export function HomeWindow({ itemId }: { itemId: string }) {
  const frame = useMemo(() => buildWindow(itemId), [itemId]);
  const map = usePanel(itemId, paneArt, 320, 320);
  const clear = itemId === "jendelabening";
  return (
    <>
      <StyledBatch items={frame.p} />
      <mesh position={[0, frame.height / 2, frame.z]} receiveShadow>
        <planeGeometry args={[frame.glassW + 0.009, frame.glassH + 0.009]} />
        <meshStandardMaterial
          map={map}
          roughness={0.24}
          emissiveMap={map}
          emissive="#ffffff"
          emissiveIntensity={0.23}
          transparent={clear}
          opacity={clear ? 0.67 : 1}
        />
      </mesh>
    </>
  );
}
