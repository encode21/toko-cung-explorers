import { CanvasTexture, SRGBColorSpace, RepeatWrapping } from "three";
import { bayCenter } from "./garage-floor";
import { bayNumber } from "./collection";

type Paint = CanvasRenderingContext2D;

// Draw in metres. Wall origin is top left. Floor coordinates use the same x/z as the cars.
function surface(width: number, height: number, resolution = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = resolution;
  canvas.height = Math.round((resolution * height) / width);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / width, canvas.height / height);
  return ctx;
}

function finish(ctx: Paint) {
  const map = new CanvasTexture(ctx.canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Fixed patina so the paint chips and tyre scuffs stay in place on subsequent visits.
function noise(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function speckles(c: Paint, seed: number, count: number) {
  const r = noise(seed);
  c.save();
  c.resetTransform();
  for (const color of ["#25141418", "#fff5d50f"]) {
    c.fillStyle = color;
    for (let i = 0; i < count; i++) {
      c.fillRect(r() * c.canvas.width, r() * c.canvas.height, 1 + 3 * r(), 0.6 + 2 * r());
    }
  }
  c.restore();
}

function wash(c: Paint, x: number, y: number, w: number, h: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function concrete(capacity: number, half: number) {
  const c = surface(2 * half, 23, Math.round(1024 * Math.min((2 * half) / 23, 1)));
  c.translate(half, 11);
  const rand = noise(979);
  c.fillStyle = "#373537";
  c.fillRect(-half, -11, 2 * half, 23);
  for (let x = -half; x < half; x += 2.3) {
    for (let z = -11; z < 12; z += 2.3) {
      c.fillStyle = ["#5b5a59", "#615e5b", "#5e5c5b", "#595a59"][Math.floor(rand() * 4)]!;
      c.fillRect(x, z, 2.28, 2.28);
    }
  }
  for (let i = 0; i < 400; i++) {
    wash(
      c,
      half * (rand() * 2 - 1),
      rand() * 23 - 11,
      rand() * 1.7 + 0.1,
      rand() * 1.1 + 0.05,
      i % 2 ? "#1e161630" : "#dfd6c317",
    );
  }
  // Floor lighting, grates and bay stencils.
  for (let i = 0; i < capacity; i++) {
    c.save();
    c.translate(bayCenter(i, capacity), 0);
    wash(c, 0, -3, 4, 8, "#ffe4b759");
    c.fillStyle = "#26232247";
    c.fillRect(-1.75, -7.7, 3.5, 7.4);
    for (const side of [-1, 1]) {
      c.fillStyle = "#ebe3c7bf";
      c.fillRect(side * 1.8 - 0.04, -7.7, 0.08, 7.4);
      c.fillStyle = "#f4b644";
      c.fillRect(side * 1.8 - 0.04, -0.37, -side * 0.65, 0.13);
      c.fillRect(side * 1.8 - 0.04, -1.02, 0.08, 0.78);
      c.fillRect(side * 1.8 - 0.04, -7.7, -side * 0.65, 0.11);
    }
    c.fillStyle = "#f6ede1e3";
    c.save();
    c.scale(0.01, 0.01);
    c.font = "900 86px Arial, sans-serif";
    c.textAlign = "center";
    c.fillText(bayNumber(i), 0, 32);
    c.restore();
    // A pair of old tread arcs following the turn to the main gate.
    for (const side of [-1, 1]) {
      c.lineWidth = 0.22;
      c.strokeStyle = "#221c1a26";
      c.beginPath();
      c.moveTo(side * 0.83, -5.8);
      c.bezierCurveTo(
        side * 0.83,
        3,
        -(i - (capacity - 1) / 2) * 2 + side * 0.83,
        5,
        -(i - (capacity - 1) / 2) * 3 + side * 0.83,
        6.9,
      );
      c.stroke();
    }
    c.restore();
  }
  // Drainage channel shared by all bays.
  c.fillStyle = "#38383a";
  c.fillRect(-half, 1.14, 2 * half, 0.27);
  c.fillStyle = "#696864";
  for (let x = -half; x < half; x += 0.125) c.fillRect(x, 1.15, 0.053, 0.25);
  for (const s of [-1, 1]) {
    wash(c, s * half, 0.5, 4, 30, "#160e09ab");
    wash(c, 0, s * 11.5 + 0.5, 2 * half, 4, "#120f0ec9");
    c.fillStyle = "#d5a044bb";
    c.fillRect(s * (half - 1.65), -9, 0.07, 19);
    c.fillRect(s * 2.85, 7, 0.07, 5);
  }
  // Baked contact shadows for loaded shelves, tool carts and benches.
  for (const s of [-1, 1]) {
    for (const z of [-8.2, -4.1, 0.5, 4.9, 9.2])
      wash(c, s * (half - 0.54), z, 1.33, 2.31, "#09090be6");
    for (const x of [1.72, 4.3, 6.1, 8.3, 11.77, 13.6])
      if (x < half - 1) wash(c, s * x, -10.356, 2.1, 1.27, "#08090ae2");
  }
  wash(c, 0, 8, 5, 7, "#c9e7f738");
  for (const z of [7.8, 8.48, 9.16]) {
    c.strokeStyle = "#edd196aa";
    c.lineWidth = 0.17;
    c.beginPath();
    c.moveTo(-0.72, z);
    c.lineTo(0, z + 0.42);
    c.lineTo(0.72, z);
    c.stroke();
  }
  // Oil drips, old scratches and worn paint.
  for (let i = 0; i < 1200; i++) {
    c.fillStyle = i % 3 ? "#24202241" : "#c1bebc47";
    c.fillRect(rand() * 2 * half - half, rand() * 23 - 11, rand() * 0.22, 0.011 + rand() * 0.04);
  }
  speckles(c, 1234, 12000);
  return finish(c);
}

function masonry() {
  const c = surface(11, 6.7, 768);
  const r = noise(94);
  c.fillStyle = "#654d41";
  c.fillRect(0, 0, 11, 6.7);
  for (let j = 0; j < 27; j++) {
    for (let i = 0; i <= 20; i++) {
      c.fillStyle = ["#915a43", "#7f4e3b", "#925440", "#8f5f49", "#795143"][Math.floor(r() * 5)]!;
      c.fillRect((i - (j % 2) / 2) * 0.55, j * 0.25, 0.527, 0.231);
    }
  }
  c.fillStyle = "#1e3337c9";
  c.fillRect(0, 3.65, 11, 3.05);
  c.fillStyle = "#efa539da";
  c.fillRect(0, 3.46, 11, 0.13);
  c.fillStyle = "#f4e2bbce";
  c.fillRect(0, 3.36, 11, 0.055);
  for (let i = 0; i < 3; i++) wash(c, ((i + 0.5) * 11) / 3, 3.9, 2, 2.9, "#ffc57149");
  const shade = c.createLinearGradient(0, 0, 0, 6.7);
  shade.addColorStop(0, "#100c12d9");
  shade.addColorStop(0.45, "#100c1200");
  shade.addColorStop(0.86, "#100c1200");
  shade.addColorStop(1, "#100c1299");
  c.fillStyle = shade;
  c.fillRect(0, 0, 11, 6.7);
  speckles(c, 449, 12000);
  const map = finish(c);
  map.wrapS = RepeatWrapping;
  return map;
}

export function workshopSign(owner: string) {
  const c = surface(10, 2.1);
  c.fillStyle = "#152b32";
  c.fillRect(0, 0, 10, 2.1);
  c.fillStyle = "#ffbf55";
  for (const y of [0.08, 1.96]) c.fillRect(0.09, y, 9.82, 0.055);
  c.save();
  c.translate(5, 1.04);
  c.transform(1, 0, -0.24, 1, 0, 0);
  const name = owner.toUpperCase();
  c.font = "900 122px Arial, sans-serif";
  const nameWidth = c.measureText(name).width;
  const stacked = nameWidth > 620;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ["#f7c757", "#e78034", "#cb3a27", "#a9261e"][i]!;
      const width = (stacked ? 0.76 : 1.38) - 0.16 * i;
      c.fillRect(side * (4.61 - width), -0.73 + i * 0.38, side * width, 0.29);
    }
  }
  c.textAlign = "center";
  c.scale(0.01, 0.01);
  function title(text: string, x: number, y: number, width: number, color: string) {
    c.fillStyle = "#07121c";
    c.fillText(text, x + 4, y + 6, width);
    c.fillStyle = color;
    c.fillText(text, x, y, width);
  }
  // Use a separate line for long handles so all 24 characters fit between the stripes.
  if (stacked) {
    c.font = "900 55px Arial, sans-serif";
    title("GARASI", 0, -36, 255, "#fff2d8");
    c.font = "900 104px Arial, sans-serif";
    title(name, 0, 57, 744, "#ffb439");
  } else {
    const left =
      (588 * c.measureText("GARASI").width) / (c.measureText("GARASI").width + nameWidth);
    title("GARASI", -305 + left / 2, 31, left, "#fff2d8");
    title(name, 305 - (588 - left) / 2, 31, 588 - left, "#ffb439");
    c.font = "800 25.8px Arial, sans-serif";
    c.fillStyle = "#f3d5a3";
    c.fillText("M O T O R   W O R K S", 0, 70.6, 266);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 2; j++) {
        c.fillStyle = (i + j) % 2 ? "#f5dfbd" : "#152128";
        c.fillRect(side * (153 + i * 12), (stacked ? -68 : 49) + j * 12, side * 12, 12);
      }
  }
  c.restore();
  speckles(c, 34, 6000);
  return finish(c);
}

function exitSign() {
  const c = surface(3, 0.64, 384);
  c.fillStyle = "#184438";
  c.fillRect(0, 0, 3, 0.64);
  c.strokeStyle = "#d7fbd5";
  c.lineWidth = 0.022;
  c.strokeRect(0.04, 0.04, 2.92, 0.56);
  c.fillStyle = "#d7fbd5";
  c.textAlign = "center";
  c.scale(0.01, 0.01);
  c.font = "900 43px Arial, sans-serif";
  c.fillText("KELUAR", 150, 48);
  return finish(c);
}

export function workshopTextures(capacity: number, half: number) {
  const sides = masonry();
  sides.repeat.x = 2;
  const rear = sides.clone();
  rear.repeat.x = Math.round((2 * half) / 11);
  return { sides, rear, exit: exitSign(), floor: concrete(capacity, half) };
}
