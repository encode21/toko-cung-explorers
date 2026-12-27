/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CanvasTexture, PlaneGeometry, SRGBColorSpace } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// A single static print sheet for both counters, the gate and two destination murals.
function printSheet() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const planes: PlaneGeometry[] = [];
  function panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    u: number,
    v: number,
    width: number,
    height: number,
    angle = -Math.PI / 2,
  ) {
    const plane = new PlaneGeometry(w, h).rotateY(angle).translate(x, y, z);
    const uv = plane.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (u + 2 + uv.getX(i) * (width - 4)) / 512,
        1 - (v + 2 + (1 - uv.getY(i)) * (height - 4)) / 512,
      );
    planes.push(plane);
  }
  ctx.fillStyle = "#142c39";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3; i++) {
    const gate = i === 2;
    ctx.save();
    ctx.translate(0, i * 104);
    if (gate) {
      // Only the middle of this board is visible between the two desks on approach.
      ctx.textAlign = "center";
      ctx.font = "bold 50px sans-serif";
      ctx.fillStyle = "#ffca76";
      ctx.fillText("↑  A1", 256, 50);
      ctx.font = "bold 32px sans-serif";
      ctx.fillStyle = "#fff6da";
      ctx.fillText("GARBARATA", 256, 87, 176);
      panel(3170.75, 4.03, 0, 9.4, 1.51, 0, 208, 512, 104);
    } else {
      ctx.fillStyle = i ? "#225384" : "#14676c";
      ctx.fillRect(0, 4, 120, 96);
      ctx.fillStyle = "#fff6da";
      ctx.font = "bold 66px sans-serif";
      ctx.fillText(i ? "02" : "01", 18, 75);
      ctx.translate(154, 0);
      ctx.scale(1.35, 1);
      ctx.font = "bold 45px sans-serif";
      ctx.fillText("CHECK-IN", 0, 49);
      ctx.font = "bold 28px sans-serif";
      ctx.fillStyle = "#ffca76";
      ctx.fillText("MLG   /   MALANG", 0, 87);
      panel(3163.805, 3.02, i ? 3.35 : -3.35, 4.1, 1.16, 0, i * 104, 512, 104);
    }
    ctx.restore();
  }
  for (const side of [-1, 1]) {
    const city = side > 0;
    const u = city ? 256 : 0;
    ctx.save();
    ctx.translate(u, 312);
    const sky = ctx.createLinearGradient(0, 0, 0, 170);
    sky.addColorStop(0, city ? "#223e64" : "#237079");
    sky.addColorStop(1, city ? "#dc7957" : "#ffbe75");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 200);
    ctx.fillStyle = "#ffda88";
    ctx.beginPath();
    ctx.arc(195, 86, 34, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = "#fff2d5";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(city ? "JAKARTA" : "MALANG", 18, 40);
    if (city) {
      ctx.fillRect(104, 73, 8, 82);
      ctx.fillRect(95, 72, 26, 6);
      ctx.fillRect(86, 134, 44, 8);
      ctx.fillRect(105, 59, 6, 10);
      ctx.fillStyle = "#294659";
      for (let i = 0; i < 16; i++) ctx.fillRect(i * 16, 112 + ((i * 31) % 46), 15, 88);
    } else {
      ctx.fillStyle = "#406276";
      ctx.fill(new Path2D("M0 143L47 117L99 68L156 130L174 123L256 148V200H0Z"));
      ctx.fillStyle = "#b1bbac";
      ctx.fill(new Path2D("M99 68L128 100L102 87L88 99Z"));
    }
    ctx.fillStyle = "#143741";
    ctx.fill(new Path2D("M0 139Q85 182 155 155T256 132V200H0Z"));
    ctx.fillStyle = "#e0a75b";
    ctx.fillRect(16, 179, 224, 3);
    ctx.restore();
    panel(3162, 2.86, side * 5.55, 3.23, 2.71, u, 312, 256, 200, city ? Math.PI : 0);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return { map, geometry: mergeGeometries(planes) };
}

export function TerminalSigns() {
  const { map, geometry } = useMemo(printSheet, []);
  useEffect(
    () => () => {
      map.dispose();
      geometry.dispose();
    },
    [map, geometry],
  );
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}
