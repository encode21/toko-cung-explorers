/** @jsxImportSource @/game/jsx */
import { useMemo, useEffect } from "react";
import { CanvasTexture, PlaneGeometry, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { StyledGeometry } from "@/game/assets/StyledBatch";
import { counterArt } from "./cinema-counters";

// One small atlas for three backlit marquees, the ticket screens and rows of drinks.
const art = {
  ticket: [0, 0, 1024, 168],
  self: [0, 168, 1024, 168],
  snack: [0, 336, 1024, 168],
  oyen: [0, 544, 256, 384],
  flying: [256, 544, 256, 384],
  combo: [512, 544, 256, 384],
  drinks: [768, 544, 256, 384],
} as const;

function displays() {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 1024;
  const ctx = sheet.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const dot = (x: number, y: number, r: number, c: string) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const white = "#fff1d6",
    red = "#ff364d",
    ink = "#231f25",
    yellow = "#ffd162";
  const text = (s: string, y: number, px: number, c: string) => {
    ctx.textAlign = "center";
    ctx.font = "900 " + px + "px system-ui, sans-serif";
    ctx.fillStyle = c;
    ctx.fillText(s, 128, y, 232);
  };
  for (const [i, label] of ["Tickets", "Self Ticketing", "Snack Bar"].entries()) {
    ctx.save();
    ctx.translate(512, 168 * i + 84);
    rect(-512, -84, 1024, 168, ink);
    ctx.font = "800 103px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#ff2031";
    ctx.shadowBlur = 9;
    ctx.lineWidth = 4;
    ctx.strokeStyle = white;
    ctx.strokeText(label, 0, -17);
    ctx.shadowBlur = 0;
    ctx.fillStyle = red;
    ctx.fillText(label, 0, -17);
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillStyle = white;
    ctx.fillText(["LOKET TIKET", "TIKET MANDIRI", "CAMILAN & MINUMAN"][i]!, 0, 55);
    if (i !== 1) {
      ctx.translate(i === 0 ? -266 : -350, -14);
      if (i === 0) {
        rect(-47, -18, 94, 59, white);
        rect(-40, 9, 80, 25, ink);
        for (let j = 0; j < 2; j++) {
          ctx.save();
          ctx.translate(-47, -19);
          ctx.rotate(-0.27 * j);
          rect(0, -17, 94, 17, white);
          ctx.transform(1, 0, 0.61, 1, 0, 0);
          for (let k = 0; k < 4; k++) rect(12 + 20 * k, -16, 10, 16, ink);
          ctx.restore();
        }
      } else {
        for (let j = 0; j < 6; j++) dot(-29 + j * 11, -31 + (j % 2) * 9, 18, white);
        for (let j = -2; j <= 2; j++) rect(-8 + j * 16, -19, 16, 67, j % 2 ? white : red);
      }
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, 544);
  rect(0, 0, 256, 384, "#58cbca");
  dot(128, 163, 107, "#fff5bc");
  for (const x of [74, 182]) {
    ctx.fillStyle = "#fa8e34";
    ctx.beginPath();
    ctx.moveTo(x - 25, 153);
    ctx.lineTo(x, 66);
    ctx.lineTo(x + 33, 153);
    ctx.fill();
  }
  dot(128, 177, 86, "#fa8e34");
  for (const x of [91, 165]) {
    dot(x, 174, 10, ink);
    dot(x - 3, 170, 3, white);
    dot(128 + (x - 128) * 0.43, 205, 19, white);
  }
  dot(128, 193, 8, ink);
  text("OYEN", 317, 58, ink);
  text("DAN LAYANG-LAYANG", 350, 18, ink);

  ctx.translate(256, 0);
  rect(0, 0, 256, 384, "#504884");
  dot(137, 180, 106, "#ff9568");
  for (let j = 0; j < 19; j++) {
    const y = 190 + 28 * Math.sin(j * 4);
    rect(j * 14, y, 16, 384 - y, "#26304b");
    rect(j * 14 + 3, y + 5, 5, 8, yellow);
  }
  ctx.save();
  ctx.translate(104, 113);
  ctx.rotate(-0.58);
  rect(-33, -33, 66, 66, yellow);
  rect(-32, -32, 32, 32, "#ed414f");
  ctx.restore();
  text("LANGIT", 301, 47, white);
  text("JAKARTA", 346, 43, yellow);

  ctx.translate(256, 0);
  rect(0, 0, 256, 384, "#cf2340");
  dot(128, 176, 102, yellow);
  for (let j = 0; j < 13; j++) dot(66 + ((j * 33) % 116), 153 + 33 * Math.sin(j * 7), 20, white);
  for (let j = -3; j <= 3; j++) rect(117 + j * 21, 164, 21, 104, j % 2 ? red : white);
  text("POP!", 84, 74, white);
  text("KARAMEL", 345, 43, white);

  ctx.translate(256, 0);
  rect(0, 0, 256, 384, "#242934");
  const cans = ["#f04039", "#eb9e1a", "#199a79", "#3ea9ed", "#884db9"];
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 8; i++) {
      const x = 8 + i * 31,
        y = 16 + 75 * j;
      rect(x, y, 23, 53, cans[(j + Math.floor(i / 2)) % 5]!);
      rect(x, y, 23, 4, white);
      rect(x, y + 48, 23, 3, "#c7ced1");
      dot(x + 12, y + 22, 7, white);
      rect(x + 1, y, 4, 49, "#ffffff40");
    }
    rect(0, 70 + 75 * j, 256, 6, "#b1ccde");
  }
  ctx.restore();

  const texture = new CanvasTexture(sheet);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const planes = counterArt.boards.map(({ print, width, height, angle, position }) => {
    const [x, y, w, h] = art[print];
    const plane = new PlaneGeometry(width, height);
    const uv = plane.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        (x + 2 + uv.getX(i) * (w - 4)) / 1024,
        1 - (y + 2 + (1 - uv.getY(i)) * (h - 4)) / 1024,
      );
    }
    return plane.rotateY(angle).translate(...position);
  });
  const geometry = mergeGeometries(planes);
  return { texture, geometry };
}

export function CinemaCounters() {
  const signs = useMemo(displays, []);
  useEffect(
    () => () => {
      signs.texture.dispose();
      signs.geometry.dispose();
    },
    [signs],
  );
  return (
    <group name="Loket dan camilan">
      <mesh>
        <StyledGeometry items={counterArt.boxes} />
        <meshLambertMaterial
          vertexColors
          onBeforeCompile={(shader) => {
            // The counters receive warm indoor fill even after the sun sets.
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.45,.425,.4);`,
            );
          }}
        />
      </mesh>
      <mesh>
        <StyledGeometry items={counterArt.bulbs} />
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <mesh>
        <StyledGeometry items={counterArt.glass} />
        <meshBasicMaterial vertexColors transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <mesh geometry={signs.geometry}>
        <meshBasicMaterial map={signs.texture} toneMapped={false} />
      </mesh>
    </group>
  );
}
