import { CanvasTexture, SRGBColorSpace } from "three";

type Ink = CanvasRenderingContext2D;
function artwork(height: number, paint: (ctx: Ink) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function sparkle(ctx: Ink, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  for (const [a, b] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ] as const)
    ctx.quadraticCurveTo(x, y, x + a * r, y + b * r);
  ctx.fill();
}

// One luminous fascia, legible from the far side of Jalan Utama.
export const marquee = () =>
  artwork(112, (ctx) => {
    ctx.fillStyle = "#102336";
    ctx.fillRect(0, 0, 1024, 112);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "1000 82px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2;
    ctx.fillStyle = ctx.strokeStyle = "#fff5d8";
    ctx.strokeText("CUNG", 396, 61, 244);
    ctx.fillText("CUNG", 396, 61, 244);
    ctx.beginPath();
    ctx.fillStyle = "#ff455b";
    ctx.roundRect(528, 14, 210, 84, 23);
    ctx.fill();
    ctx.fillStyle = "#fffbeb";
    ctx.font = "1000 72px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.strokeText("LIVE", 633, 61, 174);
    ctx.fillText("LIVE", 633, 61, 174);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(512, 56);
      ctx.scale(side, 1);
      ctx.fillStyle = "#ffe595";
      sparkle(ctx, 262, 0, 16);
      const wave = [1, 2, 4, 7, 5, 3, 6, 9, 6, 3, 2, 4, 6, 4, 2, 1];
      for (const [i, a] of wave.entries()) {
        ctx.beginPath();
        ctx.fillStyle = i >= 6 && i <= 8 ? "#ffbf5b" : "#61ebdd";
        ctx.roundRect(288 + i * 13, -a * 4, 8, a * 8, 4);
        ctx.fill();
      }
      ctx.restore();
    }
  });

// Jakarta at sunset, drawn once. The back wall still frames the live screen during a set.
export const panorama = () =>
  artwork(350, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 298);
    ["#15215b", "#593692", "#c74993", "#ff7167", "#ffc157"].forEach((c, i) =>
      sky.addColorStop(i / 4, c),
    );
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 350);
    ctx.fillStyle = "#ffeab1";
    for (let i = 0; i < 48; i++)
      sparkle(ctx, (i * 137) % 1024, 18 + ((i * 97) % 134), i % 5 === 0 ? 8 : 3);
    const sun = ctx.createLinearGradient(0, 56, 0, 274);
    sun.addColorStop(0, "#fffacc");
    sun.addColorStop(1, "#ffac34");
    ctx.save();
    ctx.beginPath();
    ctx.arc(512, 189, 125, 0, 2 * Math.PI);
    ctx.clip();
    ctx.fillStyle = sun;
    ctx.fillRect(380, 62, 264, 92);
    for (let i = 0; i < 9; i++) ctx.fillRect(380, 157 + i * 16, 264, 14 - i);
    ctx.restore();
    // Layers grow taller at the sides so the band remains silhouetted against the sunset.
    for (let row = 0; row < 2; row++) {
      let x = 0;
      for (let i = 0; x < 1024; i++) {
        const w = 14 + ((i * 17 + row * 11) % 29);
        const y =
          263 +
          row * 42 -
          Math.pow(Math.abs(x - 512) / 512, 0.8) * (44 + ((i * 53 + row * 31) % 124));
        ctx.fillStyle = row ? "#17254b" : "#62316a";
        ctx.fillRect(x, y, w + 1, 350 - y);
        if (i % 3 === 1) ctx.fillRect(x + 5, y - 14, w - 10, 15);
        if (i % 5 === 0) ctx.fillRect(x + w * 0.5, y - 36, 2, 36);
        ctx.fillStyle = row ? "#59c3d0" : "#ffbb89";
        for (let j = 0; j < 7; j++)
          if ((j + i) % 3 !== 0) ctx.fillRect(x + 4, y + 8 + j * 10, w * 0.5, 3);
        x += w;
      }
    }
    // The obelisk, observation deck and flame of Monas.
    ctx.fillStyle = "#39285b";
    ctx.fill(
      new Path2D(
        "M449 284L449 263L480 253L474 238L550 238L544 253L575 263L575 284Z M503 242L508 121H516L521 242Z M501 121L494 112H530L523 121Z M505 110L502 103H522L519 110Z",
      ),
    );
    ctx.fillStyle = "#ff7144";
    ctx.fill(new Path2D("M511 102 Q500 97 511 81 Q511 87 519 92 Q524 103 511 102"));
    ctx.fillStyle = "#132746";
    ctx.fillRect(0, 311, 1024, 39);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 2 ? "#fc9167" : "#fece85";
      ctx.fillRect(426 + ((i * 37) % 141), 311 + ((i * 11) % 38), 12 + ((i * 5) % 46), 2);
    }
    ctx.fillStyle = "#10173022";
    for (let y = 0; y < 350; y += 4) ctx.fillRect(0, y, 1024, 1);
  });

// Inlaid record on the plaza. One textured disc instead of separate meshes for every groove.
export const danceFloor = () =>
  artwork(1024, (ctx) => {
    ctx.translate(512, 512);
    function circle(r: number, color: string, width = 0) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle = color;
      if (width) {
        ctx.lineWidth = width;
        ctx.stroke();
      } else ctx.fill();
    }
    circle(512, "#d9aa70");
    circle(501, "#3a5360");
    for (let i = 0; i < 36; i++) {
      ctx.rotate(Math.PI / 18);
      ctx.fillStyle = i % 3 === 0 ? "#ffce81" : "#8bc9c9";
      ctx.fillRect(-1, 414, 2, 83);
      ctx.fillRect(-5, 463, 10, 25);
      if (i % 3 === 0) sparkle(ctx, 0, 438, 14);
    }
    circle(419, "#e5ba7a", 5);
    circle(407, "#79b8b9", 4);
    for (let r = 188; r < 406; r += 12) circle(r, "#223e4c", 4);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) {
        ctx.beginPath();
        ctx.arc(0, 0, 342 - j * 12, 0, 0.58 + j * 0.09);
        ctx.strokeStyle = "#89bebd";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.rotate(Math.PI / 2);
    }
    circle(180, "#df9264");
    circle(171, "#eeb376");
    circle(155, "#a86145", 3);
    circle(48, "#f9d99f");
    circle(31, "#334856");
    for (const s of [-1, 1]) {
      ctx.fillStyle = "#a86145";
      sparkle(ctx, 101 * s, 0, 23);
    }
  });
