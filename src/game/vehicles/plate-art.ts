import type { PlateTheme } from "./license-plate";

type Brush = CanvasRenderingContext2D;
const designs = {
  // Paper, ink, frame, trim, upper and lower inscriptions.
  jakarta: ["#f7fafc", "#101e32", "#142e51", "#d9eafe", "JAKARTA", "INDONESIA"],
  cung: ["#ffefd1", "#8c1822", "#ac1924", "#ffdc86", "TOKO CUNG WORLD", "MAMPANG  •  1965"],
  bromo: ["#e7f6f4", "#153e4a", "#114853", "#a8e3d9", "BROMO", "LAUTAN PASIR"],
  mandalika: ["#ffd54e", "#161822", "#161822", "#ffcc28", "MANDALIKA", "CUNG RACING"],
  senja: ["#ffdebc", "#502544", "#712952", "#ffba86", "SENJA", "PANTAI CUNG"],
  klasik: ["#121820", "#fff3cc", "#121820", "#d5ae65", "TCW", "SEJAK 1965"],
  temuan: ["#e9d9b8", "#3d2417", "#5a3322", "#e0a95c", "TEMUAN", "GUDANG TUA  •  1999"],
} as const;

function disc(ctx: Brush, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

// Themed details stay in the margins so even a ten-character name has clear strokes.
function ornament(ctx: Brush, theme: PlateTheme, trim: string) {
  ctx.fillStyle = trim;
  if (theme === "jakarta") {
    const skyline = [16, 20, 32, 24, 14, 18, 28, 21, 10, 18, 25, 12, 17, 21, 8];
    skyline.forEach((height, i) => ctx.fillRect(84 + i * 10, 52 - height, 9, height));
    ctx.fill(new Path2D("M145 52v-6h7l-2-17h-3v-4h4l3-10 4 10h4v4h-3l-2 17h7v6Z"));
  } else if (theme === "cung") {
    for (let i = 0; i < 5; i++) {
      const x = 83 + i * 20;
      ctx.fillStyle = i % 2 ? "#e64c3e" : trim;
      ctx.fillRect(x, 13, 20, 18);
      disc(ctx, x + 10, 31, 10, ctx.fillStyle);
    }
  } else if (theme === "bromo") {
    disc(ctx, 171, 32, 17, "#ffb750");
    ctx.fillStyle = trim;
    ctx.fill(new Path2D("M68 52 127 19 141 25 153 22 203 48 226 38 265 52Z"));
    ctx.fillStyle = "#559898";
    ctx.fill(new Path2D("M87 52 127 19 113 42 142 30 125 52ZM142 52 153 22 192 52Z"));
  } else if (theme === "mandalika") {
    ctx.transform(1, 0, -0.32, 1, 0, 0);
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 3; j++)
        if ((i + j) % 2 === 0) ctx.fillRect(99 + i * 12, 14 + j * 12, 12, 12);
  } else if (theme === "senja") {
    disc(ctx, 171, 34, 19, "#ffc56a");
    ctx.fillStyle = "#e36c66";
    for (let y = 36; y <= 50; y += 6) ctx.fillRect(87, y, 150, 3);
    ctx.fillStyle = "#362344";
    ctx.fill(
      new Path2D(
        "M116 52Q127 37 128 27Q115 25 109 33Q111 22 124 23Q117 17 109 19Q119 11 129 21Q137 9 147 15L134 23Q148 19 151 31Q143 25 133 27Q141 33 138 40L130 29Q129 43 124 52Z",
      ),
    );
  } else if (theme === "temuan") {
    // An eclipse: a dark moon almost covering the sun, with rust around it.
    disc(ctx, 171, 32, 17, trim);
    disc(ctx, 176, 30, 14, "#2a1710");
    for (const [x, y, r] of [
      [92, 22, 5],
      [112, 38, 8],
      [231, 25, 7],
      [252, 40, 4],
    ] as const)
      disc(ctx, x, y, r, "#8a4a2b");
  } else {
    for (let i = 0; i < 3; i++) ctx.fillRect(96 + i * 23, 22 + i * 9, 167 - i * 23, 3);
    ctx.fill(new Path2D("M269 32 280 21 291 32 280 43Z"));
  }
}

/** Draw once per change, using the same artwork in the selector and on both bumpers. */
export function drawPlate(
  canvas: HTMLCanvasElement,
  theme: PlateTheme,
  text: string,
  electric: boolean,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const [paper, ink, frame, trim, top, bottom] = designs[theme];
  ctx.save();
  ctx.scale(canvas.width / 720, canvas.height / 252);
  ctx.clearRect(0, 0, 720, 252);
  ctx.beginPath();
  ctx.roundRect(0, 0, 720, 252, 21);
  ctx.clip();
  ctx.fillStyle = frame;
  ctx.fillRect(0, 0, 720, 252);
  ctx.fillStyle = paper;
  ctx.fillRect(10, 52, 700, 154);
  for (const flip of [false, true]) {
    ctx.save();
    if (flip) ctx.transform(-1, 0, 0, 1, 720, 0);
    ornament(ctx, theme, trim);
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = theme === "klasik" ? trim : "#fff";
  ctx.font = "900 35px Arial, sans-serif";
  ctx.fillText(top, 360, 44, 320);
  ctx.fillStyle = trim;
  ctx.font = "bold 25px Arial, sans-serif";
  ctx.fillText(bottom, 360, 235, 402);
  const stripe = electric || theme === "jakarta";
  if (stripe) {
    ctx.fillStyle = electric ? "#0063df" : "#142e51";
    ctx.fillRect(10, 52, 82, 154);
    if (electric) {
      ctx.fillStyle = "#82eeff";
      ctx.fillRect(10, 197, 700, 9);
      ctx.fillStyle = "#fff";
      ctx.fill(new Path2D("M51 65H76L57 98H77L37 150L47 113H27Z"));
    } else {
      ctx.fillStyle = "#ed343a";
      ctx.fillRect(27, 88, 48, 16);
      ctx.fillStyle = "#fff";
      ctx.fillRect(27, 104, 48, 16);
    }
    ctx.font = "900 37px Arial, sans-serif";
    ctx.fillText(electric ? "EV" : "ID", 51, 182);
  }

  // Shallow stamped edge, with a condensed face for longer registration numbers.
  const x = stripe ? 401 : 360;
  const width = stripe ? 579 : 659;
  ctx.font = "900 152px Arial, sans-serif";
  ctx.fillStyle = theme === "klasik" ? "#000" : "#fff";
  ctx.fillText(text, x, 186, width);
  ctx.fillStyle = "#0004";
  ctx.fillText(text, x, 179, width);
  ctx.fillStyle = ink;
  ctx.fillText(text, x, 182, width);

  const sheen = ctx.createLinearGradient(0, 0, 0, 252);
  sheen.addColorStop(0, "#ffffff38");
  sheen.addColorStop(0.44, "#ffffff00");
  sheen.addColorStop(1, "#00000020");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 720, 252);
  ctx.beginPath();
  ctx.roundRect(6, 6, 708, 240, 16);
  ctx.strokeStyle = theme === "klasik" ? trim : "#d3dae1";
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const sx of [49, 671]) {
    for (const y of [30, 224]) {
      disc(ctx, sx, y + 1, 10, "#071225");
      disc(ctx, sx, y, 8, "#a1a7b1");
      disc(ctx, sx - 2, y - 2, 5, "#f4f9ff");
      ctx.fillStyle = "#3e4b58";
      ctx.fillRect(sx - 5, y - 1, 10, 3);
    }
  }
  ctx.restore();
}
