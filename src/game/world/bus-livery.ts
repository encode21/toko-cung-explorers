import { CanvasTexture, SRGBColorSpace } from "three";

/** Painted panels and glazing; all artwork is local, so the bus never waits on fonts or downloads. */
export function busLivery(face: "left" | "right" | "front" | "rear", line?: number) {
  const side = face === "left" || face === "right";
  const canvas = document.createElement("canvas");
  canvas.width = side ? 1536 : 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / (side ? 1100 : 250), 512 / 328);
  const width = side ? 1100 : 250;
  ctx.fillStyle = "#f1f3f1";
  ctx.fillRect(0, 0, width, 328);
  const glass = ctx.createLinearGradient(0, 18, 0, 206);
  glass.addColorStop(0, "#07131d");
  glass.addColorStop(0.48, "#223c49");
  glass.addColorStop(0.52, "#304c57");
  glass.addColorStop(1, "#0a1b25");
  ctx.fillStyle = glass;
  ctx.fillRect(0, 13, width, side ? 166 : 225);
  ctx.fillStyle = line ? "#183062" : "#0876cf";
  ctx.fillRect(0, 0, width, 12);
  ctx.fillRect(0, 314, width, 14);

  if (side) {
    const front = face === "left" ? 1100 : 0;
    ctx.fillStyle = line ? "#183062" : "#0768c4";
    ctx.beginPath();
    ctx.moveTo(front, 175);
    ctx.lineTo(front + (front ? -110 : 110), 175);
    ctx.lineTo(front + (front ? -155 : 155), 328);
    ctx.lineTo(front, 328);
    ctx.fill();
    for (let x = 18; x < 1100; x += 112) {
      ctx.fillStyle = "#070f16";
      ctx.fillRect(x, 14, 7, 166);
      ctx.fillRect(x, 62, 108, 4);
      // Muted interior seats behind the tinted glazing.
      ctx.fillStyle = "#315264";
      ctx.fillRect(x + 22, 145, 28, 28);
      ctx.fillRect(x + 60, 145, 28, 28);
      ctx.fillStyle = "#78969b22";
      ctx.beginPath();
      ctx.moveTo(x + 10, 22);
      ctx.lineTo(x + 52, 22);
      ctx.lineTo(x + 100, 137);
      ctx.lineTo(x + 80, 137);
      ctx.fill();
    }
    if (line) {
      // Wrap the rear half, leaving the doors, fleet number and front glazing uncovered.
      ctx.save();
      if (!front) {
        ctx.translate(1100, 0);
        ctx.scale(-1, 1);
      }
      ctx.fillStyle = "#eec343";
      for (let x = 568; x < 1030; x += 112) ctx.fillRect(x, 40, 4, 134);
      ctx.fillRect(543, 47, 470, 4);
      const purple = ctx.createLinearGradient(0, 0, 470, 300);
      purple.addColorStop(0, "#211e40");
      purple.addColorStop(0.64, "#433063");
      purple.addColorStop(1, "#201938");
      ctx.fillStyle = purple;
      ctx.fillRect(0, 0, 507, 328);
      ctx.fillStyle = "#7842b8";
      ctx.beginPath();
      ctx.moveTo(55, 265);
      ctx.lineTo(230, 4);
      ctx.lineTo(437, 302);
      ctx.lineTo(366, 302);
      ctx.lineTo(230, 104);
      ctx.fill();
      ctx.strokeStyle = "#de65de";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(243, 163, 218, 54, -0.34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#e4d2ff";
      for (let i = 0; i < 55; i++) ctx.fillRect((i * 93) % 502, (i * i * 29) % 278, 3, 3);
      ctx.restore();
      ctx.fillStyle = "#fff6ff";
      ctx.font = "italic 900 76px sans-serif";
      ctx.fillText("CUNG", front ? 130 : 733, 185);
    } else {
      const rear = front ? 100 : 1000;
      const direction = front ? 1 : -1;
      for (const [offset, color] of [
        [0, "#0370bd"],
        [40, "#23b7e2"],
      ] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(rear + direction * offset, 25);
        ctx.lineTo(rear + direction * (offset + 85), 300);
        ctx.lineTo(rear + direction * (offset + 165), 20);
        ctx.stroke();
      }
      ctx.fillStyle = "#e9f4f5";
      ctx.font = `600 ${front ? 25 : 22}px sans-serif`;
      ctx.fillText("ELECTRIC BUS", front ? 380 : 560, 115);
    }
    ctx.fillStyle = "#0876bd";
    ctx.font = "italic 600 27px sans-serif";
    ctx.fillText(line ? "transjakarta" : "transcung", front ? 700 : 180, 210);
    ctx.fillStyle = "#66767e";
    ctx.font = "12px sans-serif";
    ctx.fillText("Bersih • Nyaman", front ? 705 : 290, 248);
    if (!line) {
      ctx.strokeStyle = "#aebac2";
      ctx.lineWidth = 1;
      ctx.strokeRect(430, 202, 190, 103);
      ctx.fillStyle = "#6f7f86";
      ctx.fillRect(598, 220, 13, 4);
    }
    ctx.fillStyle = line ? "#19162d" : "#6f7f86";
    for (let i = 0; i < 7; i++) ctx.fillRect(front ? 28 : 985, 227 + i * 9, 74, 3);
    if (face === "right") {
      for (const [x, w] of [
        [412, 123],
        [28, 110],
      ] as const) {
        ctx.fillStyle = "#070f16";
        ctx.fillRect(x, 17, w, 300);
      }
    }
    for (const x of [55, 420, 790, 1060]) {
      ctx.fillStyle = "#ebaa32";
      ctx.fillRect(x, 286, 10, 5);
    }
    ctx.fillStyle = "#536b79";
    ctx.font = "12px sans-serif";
    ctx.fillText("TCG • 240378", front ? 735 : 310, 278);
  } else {
    const front = face === "front";
    ctx.fillStyle = "#040b10";
    ctx.fillRect(14, 20, 222, 39);
    ctx.fillStyle = "#ffb542";
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      line === 3
        ? "3  CAWANG"
        : line === 2
          ? "2  KEMANG"
          : line === 1
            ? "1  RASUNA"
            : front
              ? "1  TOKO CUNG"
              : "1  KOTA",
      125,
      47,
    );
    ctx.fillStyle = "#eef6f6";
    ctx.font = "600 19px sans-serif";
    ctx.fillText("Bus Listrik", 125, 82);
    ctx.fillStyle = "#89afb51c";
    ctx.beginPath();
    ctx.moveTo(28, 93);
    ctx.lineTo(80, 93);
    ctx.lineTo(172, 220);
    ctx.lineTo(125, 220);
    ctx.fill();
    if (line && !front) {
      ctx.fillStyle = "#30234f";
      ctx.fillRect(0, 85, width, 155);
      ctx.fillStyle = "#c5cbd7";
      ctx.fillRect(16, 92, 218, 94);
      ctx.fillStyle = "#6b3eab";
      ctx.beginPath();
      ctx.moveTo(95, 164);
      ctx.lineTo(125, 115);
      ctx.lineTo(155, 164);
      ctx.fill();
    }
    ctx.fillStyle = line ? (front ? "#183062" : "#30234f") : "#096dcc";
    ctx.fillRect(0, 240, 250, 88);
    ctx.fillStyle = "#092032";
    ctx.fillRect(55, 252, 140, 28);
    ctx.fillStyle = "#899ca6";
    for (let y = 258; y < 278; y += 5) ctx.fillRect(64, y, 122, 1);
    ctx.fillStyle = "#f1b931";
    ctx.fillRect(89, 284, 72, 16);
    ctx.fillStyle = "#17212a";
    ctx.font = "bold 10px monospace";
    ctx.fillText("B 2403 TCG", 125, 296);
    ctx.fillStyle = "#c8e8fb";
    ctx.font = "10px sans-serif";
    ctx.fillText("TCG-240378", 125, 235);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
