// A photo from the game camera, framed as a shareable Christmas card.
import { SHARE_URL } from "./result-card";

const W = 1600;
const H = 900;
const FONT = "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif";
/** Photo window inside the frame. */
const PHOTO = { x: 44, y: 44, w: W - 88, h: 634 };
export const CARD_MESSAGE_MAX = 140;
export const CARD_MESSAGES = [
  "Selamat Natal! Semoga damai dan sukacita selalu menyertaimu.",
  "Selamat Natal dan Tahun Baru! Semoga rezekimu makin lancar.",
  "Selamat Natal untukmu dan keluarga. Salam hangat dari Toko Cung World!",
] as const;

/** Greetings are offered from 1 December until 6 January, on the player's calendar. */
export function christmasSeason(date = new Date()) {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
}
export function christmasCaption(message: string) {
  return `${message} 🎄 ${SHARE_URL}`;
}
const font = (size: number, weight = 700) => `${weight} ${size}px ${FONT}`;

/** Break at spaces into at most `lines`; a word wider than the line is cut. */
export function wrapText(
  measure: (text: string) => number,
  text: string,
  width: number,
  lines: number,
) {
  const out: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= width) {
      line = next;
      continue;
    }
    if (line) out.push(line);
    line = word;
    while (measure(line) > width) {
      let end = line.length - 1;
      while (end > 1 && measure(line.slice(0, end)) > width) end--;
      out.push(line.slice(0, end));
      line = line.slice(end);
    }
  }
  if (line) out.push(line);
  if (out.length > lines) {
    out.length = lines;
    let last = out[lines - 1]!;
    while (last && measure(last + "…") > width) last = last.slice(0, -1);
    out[lines - 1] = last + "…";
  }
  return out;
}

/** Short greetings stay large; longer ones shrink onto three lines before anything is cut. */
export function fitGreeting(measureAt: (px: number) => (text: string) => number, text: string) {
  for (const [size, max] of [
    [42, 2],
    [36, 3],
  ] as const) {
    const lines = wrapText(measureAt(size), text, 960, max + 1);
    if (lines.length <= max) return { size, lines };
  }
  return { size: 32, lines: wrapText(measureAt(32), text, 960, 3) };
}

function snowflake(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = Math.max(2, r / 8);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(-r * 0.26, -r * 0.86);
    ctx.lineTo(0, -r * 0.6);
    ctx.lineTo(r * 0.26, -r * 0.86);
  }
  ctx.stroke();
  ctx.restore();
}
/** Two fir sprigs with berries, mirrored in the top corners of the photo. */
function sprig(ctx: CanvasRenderingContext2D, x: number, y: number, flip: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  for (const [angle, length] of [
    [0.12, 230],
    [0.5, 170],
    [1.42, 210],
    [1.05, 160],
  ] as const) {
    ctx.save();
    ctx.rotate(angle);
    for (let i = 14; i < length; i += 9) {
      const size = 34 * (1 - (i / length) * 0.65);
      ctx.strokeStyle = i % 2 ? "#2f7d4f" : "#1f5f3c";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(i + size * 0.7, -size);
      ctx.lineTo(i, 0);
      ctx.lineTo(i + size * 0.7, size);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const [a, b, r] of [
    [26, 30, 19],
    [62, 22, 15],
    [28, 68, 15],
  ] as const) {
    ctx.fillStyle = "#d5332f";
    ctx.beginPath();
    ctx.arc(a, b, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff99";
    ctx.beginPath();
    ctx.arc(a - r * 0.3, b - r * 0.35, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawChristmasCard(
  canvas: HTMLCanvasElement,
  photo: HTMLImageElement,
  { message, from }: { message: string; from: string },
) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable");
  // Candy-striped edge, then the cream paper of the game's panels.
  ctx.fillStyle = "#fffdf5";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#d5332f";
  ctx.lineWidth = 26;
  for (let x = -H; x < W + H; x += 74) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + H, 0);
    ctx.stroke();
  }
  ctx.fillStyle = "#fbf4e9";
  ctx.beginPath();
  ctx.roundRect(20, 20, W - 40, H - 40, 30);
  ctx.fill();

  // Fill the window from the centre of the photo, whatever the phone's shape.
  const scale = Math.max(PHOTO.w / photo.naturalWidth, PHOTO.h / photo.naturalHeight);
  const w = PHOTO.w / scale,
    h = PHOTO.h / scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h, 20);
  ctx.clip();
  ctx.drawImage(
    photo,
    (photo.naturalWidth - w) / 2,
    (photo.naturalHeight - h) / 2,
    w,
    h,
    PHOTO.x,
    PHOTO.y,
    PHOTO.w,
    PHOTO.h,
  );
  ctx.restore();
  sprig(ctx, PHOTO.x - 8, PHOTO.y - 8, 1);
  sprig(ctx, PHOTO.x + PHOTO.w + 8, PHOTO.y - 8, -1);

  ctx.textAlign = "left";
  ctx.fillStyle = "#6b4a33";
  const { size, lines } = fitGreeting((px) => {
    ctx.font = font(px, 800);
    return (t) => ctx.measureText(t).width;
  }, message);
  ctx.font = font(size, 800);
  const top = { 1: 772, 2: 746 }[lines.length] ?? 726;
  lines.forEach((line, i) => ctx.fillText(line, 72, top + i * (size + 8)));
  ctx.fillStyle = "#8b7665";
  ctx.font = font(28);
  const [name = ""] = wrapText((t) => ctx.measureText(t).width, `Dari ${from}`, 960, 1);
  ctx.fillText(name, 72, 852);

  ctx.fillStyle = "#d5332f";
  ctx.beginPath();
  ctx.roundRect(1092, 706, 436, 146, 26);
  ctx.fill();
  ctx.strokeStyle = "#ffffff59";
  snowflake(ctx, 1500, 734, 17);
  snowflake(ctx, 1130, 822, 17);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fffdf5";
  ctx.font = font(40, 800);
  ctx.fillText("Toko Cung World", 1310, 778);
  ctx.font = font(26);
  ctx.fillText(SHARE_URL, 1310, 822);
  ctx.textAlign = "left";
}

export async function renderChristmasCard(url: string, text: { message: string; from: string }) {
  const photo = new Image();
  photo.src = url;
  // Canvas silently falls back to a system font if the webfont isn't loaded yet.
  await Promise.all([photo.decode(), document.fonts?.load(font(40, 800)).catch(() => undefined)]);
  const canvas = document.createElement("canvas");
  drawChristmasCard(canvas, photo, text);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"),
  );
}
