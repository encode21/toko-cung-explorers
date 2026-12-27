// Small line drawings painted once at atlas creation, in a 24 x 24 square.
const emblems: Record<string, string> = {
  "KEDAI KOPI": "M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 9h2a3 3 0 0 1 0 6h-2 M7 2v2m5-2v2",
  "TOKO ROTI": "M5 20V11C-5 1 29 1 19 11V20Z M9 10l2-3m3 3 2-3",
  "TOKO BUKU": "M12 7Q8 4 2 5V19Q8 18 12 21Q16 18 22 19V5Q16 4 12 7V21",
  "TOKO KASET": "M2 5H22V19H2Z M6 19l2-4h8l2 4 M8 9h8a1.5 1.5 0 0 1 0 3H8a1.5 1.5 0 0 1 0-3Z",
  FOTOKOPI: "M7 3H21V17H7Z M3 8V21H16 M11 8H17M11 12H15",
  "LAUNDRY KILOAN": "M3 10L12 5L21 10L18 14L16 13V21H8V13L6 14Z M9 7Q12 12 15 7",
  "BENGKEL MOTOR": "M4 19L13 10Q11 3 18 3L15 6L18 9L22 6Q22 13 15 12L7 21Z",
};

export function paintSign(
  ctx: CanvasRenderingContext2D,
  y: number,
  title: string,
  color: string,
  shop: boolean,
) {
  ctx.save();
  ctx.translate(0, y);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 320, 48);
  ctx.fillStyle = "#160c113d";
  ctx.fillRect(0, 41, 320, 7);
  ctx.fillStyle = "#ffdc95";
  ctx.fillRect(3, 5, 314, 1);
  ctx.fillRect(3, 41, 314, 1);
  ctx.fillStyle = "#fff3d6";
  ctx.font = shop && !emblems[title] ? "bold 28px Georgia, serif" : "900 25px sans-serif";
  ctx.fillText(title, 177, 33, 252);
  ctx.translate(25, 24);
  if (shop) {
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, 2 * Math.PI);
    ctx.fill();
    ctx.translate(-12, -12);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.stroke(
      new Path2D(emblems[title] ?? "M2 10H22Q21 19 12 19T2 10 M8 21H16M7 4V6M12 2V6M17 4V6"),
    );
  } else {
    ctx.fillStyle = "#e8bd74";
    for (const x of [-8, 0, 8]) ctx.fillRect(x - 3, Math.abs(x) - 14, 6, 26 - Math.abs(x));
  }
  ctx.restore();
}

// The glass, handle, counter and outdoor furniture must agree on the entrance.
export function doorSide(title: string) {
  return /KEDAI|BAKMI|WARUNG NASI|BENGKEL|KASET|BUKU/.test(title) ? -1 : 1;
}

// The back wall, stock and reflections share the sign atlas. Frames and counters
// are instanced separately, so they cast no extra draw calls per shop.
export function paintWindow(ctx: CanvasRenderingContext2D, title: string, accent: string) {
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    ctx.fill();
  };
  const white = "#fff0cb",
    wood = "#8d5437",
    frame = "#27383d";
  const food = /SOTO|NASI|BAKMI|GULTIK|RAMEN/.test(title);
  const left = doorSide(title) < 0;
  if (left) ctx.transform(-1, 0, 0, 1, 320, 0);
  const light = ctx.createLinearGradient(0, 0, 0, 120);
  light.addColorStop(0, "#332928");
  light.addColorStop(0.48, food ? "#cc8750" : "#698182");
  light.addColorStop(1, "#2a3037");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 320, 120);
  const colors = ["#df6c41", "#87b9b0", white, "#ebbf5b", "#4e7489"];
  if (title === "RAMEN" || title === "BAKMI AYAM") {
    // Hanging menu slats, a stack of bowls and a stockpot.
    for (let i = 0; i < 6; i++) {
      const x = 16 + 18 * i;
      rect(x, 11, 14, 33, "#eac88f");
      for (let y = 15; y < 36; y += 5) rect(x + 4, y, 4 + ((i + y) % 4), 3, "#663528");
    }
    for (const x of [31, 66, 101])
      for (let y = 68; y > 48 + (x % 12); y -= 5) {
        oval(x, y, 13, 6, white);
        oval(x, y - 3, 13, 3, accent);
      }
    rect(131, 46, 62, 5, frame);
    rect(137, 36, 50, 37, "#a2adac");
    rect(144, 36, 7, 37, "#e3e8db");
    oval(162, 36, 26, 5, "#c5d1ca");
    oval(162, 31, 7, 3, frame);
  } else if (food || title === "TOKO ROTI") {
    // Two glass shelves of bowls or bread and a handwritten menu.
    rect(18, 22, 49, 47, wood);
    rect(21, 25, 43, 41, "#253c36");
    for (let y = 31; y < 63; y += 7) {
      rect(26, y, 15 + (y % 11), 2, white);
      rect(54, y, 6, 2, "#eac26b");
    }
    for (const y of [50, 72]) {
      rect(75, y, 120, 4, frame);
      for (let i = 0; i < 4; i++) {
        const x = 90 + i * 29;
        if (food) {
          oval(x, y - 6, 12, 7, white);
          oval(x, y - 10, 12, 4, colors[(i + y) % 5]!);
          oval(x - 2, y - 12, 6, 3, "#88a13e");
        } else {
          oval(x, y - 7, 13, 7, "#eda851");
          for (const k of [-6, 0, 6]) oval(x + k, y - 11, 1.6, 3, white);
        }
      }
    }
  } else if (title === "FOTOKOPI" || title === "TOKO BUKU") {
    for (const y of [44, 72]) {
      for (let i = 0; i < 22; i++) {
        const h = 12 + ((i * 7 + y) % 11);
        rect(12 + i * 5, y - h, 4, h, colors[(i * 3 + y) % 5]!);
        rect(12 + i * 5, y - 6, 4, 2, white);
      }
      rect(9, y, 116, 3, wood);
    }
    if (title === "TOKO BUKU") {
      for (let i = 0; i < 7; i++) {
        rect(141 + (i % 3) * 3, 67 - i * 6, 45, 6, colors[i % 5]!);
        rect(145 + (i % 3) * 3, 68 - i * 6, 38, 4, white);
      }
    } else {
      rect(138, 36, 55, 37, "#dfded6");
      rect(134, 31, 62, 6, frame);
      rect(143, 26, 39, 5, "#abae9e");
      rect(138, 40, 49, 13, "#46525b");
      rect(171, 42, 12, 7, "#88e8e1");
      for (const y of [53, 62]) rect(138, y, 55, 2, "#748583");
    }
  } else if (title === "TOKO KASET") {
    for (const y of [16, 47]) {
      for (let i = 0; i < 4; i++) {
        const x = 10 + 48 * i;
        rect(x, y, 43, 26, colors[(i + y) % 5]!);
        rect(x + 3, y + 3, 37, 13, white);
        rect(x + 7, y + 7, 29, 7, frame);
        for (const dx of [11, 32]) oval(x + dx, y + 10, 3, 3, white);
        rect(x + 9, y + 20, 25, 6, frame);
      }
      rect(6, y + 26, 192, 4, wood);
    }
  } else if (/LAUNDRY|BENGKEL/.test(title)) {
    for (const x of [40, 105, 170]) {
      if (title === "LAUNDRY KILOAN") {
        const steel = ctx.createLinearGradient(x - 28, 18, x + 20, 71);
        steel.addColorStop(0, "#f5faf3");
        steel.addColorStop(0.52, "#b2c6ca");
        steel.addColorStop(1, "#788d93");
        ctx.fillStyle = steel;
        ctx.fillRect(x - 30, 18, 60, 56);
        rect(x - 30, 27, 60, 2, "#566772");
        rect(x - 26, 21, 13, 3, "#83989d");
        oval(x, 23, 3, 3, frame);
        rect(x + 8, 20, 17, 6, frame);
        rect(x + 11, 22, x === 105 ? 6 : 11, 2, "#68ffde");
        oval(x, 52, 22, 22, "#8599a0");
        oval(x, 50, 22, 22, "#f2f5eb");
        oval(x, 50, 19, 19, frame);
        oval(x, 50, 15, 15, "#456579");
        oval(x - 4, 56, 9, 6, x === 105 ? "#6eb3bc" : "#c7dce2");
        oval(x + 6, 54, 7, 6, x === 40 ? "#e9b67a" : "#759aa3");
        oval(x - 5, 41, 6, 3, "#ffffff96");
        continue;
      }
      oval(x, 49, 23, 23, frame);
      oval(x, 49, 15, 15, "#728b91");
      oval(x, 49, 11, 11, "#354c54");
      oval(x - 6, 40, 5, 2, "#ffffff80");
    }
  } else {
    // Coffee grinder, espresso machine and a shelf of beans.
    rect(13, 42, 24, 30, frame);
    rect(17, 26, 16, 17, "#56311e");
    rect(15, 23, 20, 4, frame);
    rect(47, 31, 75, 42, "#c2bfad");
    rect(52, 43, 65, 26, frame);
    for (const x of [68, 100]) {
      oval(x, 37, 4, 4, white);
      rect(x - 8, 44, 16, 6, "#adb9ac");
      rect(x - 8, 58, 16, 10, white);
      oval(x, 58, 8, 2, "#56311e");
    }
    for (const y of [45, 71]) {
      rect(131, y, 66, 3, wood);
      for (let x = 136; x < 190; x += 20) {
        rect(x, y - 20, 16, 20, y === 45 ? "#c58955" : accent);
        rect(x + 3, y - 14, 10, 7, white);
      }
    }
  }
  rect(0, 74, 207, 46, accent);
  for (let x = 0; x < 207; x += 8) rect(x, 74, 2, 46, "#19151242");
  rect(0, 73, 207, 5, "#432b23");
  rect(0, 73, 207, 2, "#f6cf93");
  if (/LAUNDRY|BENGKEL|FOTOKOPI/.test(title)) {
    for (const x of [19, 126, 226]) {
      rect(x - 2, 5, 68, 7, frame);
      rect(x, 9, 64, 3, "#d9f9ff");
    }
    // Service shops have a sliding front and a high fanlight.
    rect(0, 15, 207, 3, frame);
    if (title === "FOTOKOPI") rect(127, 18, 3, 55, frame);
  } else if (/KEDAI|ROTI|BUKU/.test(title)) {
    for (const x of [31, 87, 166]) {
      const y = x === 87 ? 20 : 12;
      rect(x - 1, 0, 2, y, frame);
      oval(x, y + 4, 12, 7, "#8a4326");
      oval(x, y + 7, 12, 3, "#ffda94");
      oval(x, y + 8, 6, 2, white);
    }
  } else {
    for (const x of food ? [52, 160, 254] : [35, 99, 165]) {
      rect(x - 1, 0, 2, 14, frame);
      oval(x, 17, 7, 7, "#ffdd8b");
      oval(x, 16, 4, 5, "#fff9e5");
    }
  }
  rect(207, 0, 113, 120, "#14344199");
  rect(207, 0, 6, 120, frame);
  rect(290, 0, 6, 120, frame);
  rect(213, 16, 77, 3, frame);
  rect(213, 76, 77, 3, "#d9e4dc88");
  rect(218, 60, 4, 21, white);
  if (food || title === "KEDAI KOPI") {
    rect(267, 80, 18, 21, "#ad6240");
    for (const k of [-1, 0, 1]) oval(276 + k * 7, 67 + 6 * Math.abs(k), 6, 14, "#639262");
  } else {
    rect(243, 19, 1, 18, white);
    rect(265, 19, 1, 18, white);
    rect(232, 36, 44, 17, white);
    ctx.font = "bold 11px sans-serif";
    ctx.fillStyle = frame;
    ctx.save();
    ctx.translate(254, 48);
    if (left) ctx.scale(-1, 1);
    ctx.fillText(title === "FOTOKOPI" ? "A4 · A3" : "08–20", 0, 0);
    ctx.restore();
  }
  // A recessed ceiling and side reveal behind the projecting timber/metal trim.
  const recess = ctx.createLinearGradient(0, 0, 0, 74);
  recess.addColorStop(0, "#1b1213bb");
  recess.addColorStop(0.32, "#1b121300");
  recess.addColorStop(0.86, "#19162300");
  recess.addColorStop(1, "#19162366");
  ctx.fillStyle = recess;
  ctx.fillRect(0, 0, 207, 74);
  for (const x of [0, 207]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (x ? -7 : 7), 11);
    ctx.lineTo(x + (x ? -7 : 7), 66);
    ctx.lineTo(x, 74);
    ctx.fillStyle = "#16202991";
    ctx.fill();
  }
  // Bake contact shadows beneath the canopy, counter edge and door jambs.
  const shade = ctx.createLinearGradient(0, 0, 0, 120);
  for (const [stop, alpha] of [
    [0, 0.68],
    [0.2, 0],
    [0.62, 0],
    [0.65, 0.46],
    [0.74, 0],
    [1, 0.42],
  ] as const)
    shade.addColorStop(stop, "rgba(27,18,14," + alpha + ")");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 207, 120);
  for (const x of [0, 207, 290]) {
    const jamb = ctx.createLinearGradient(x, 0, x + 16, 0);
    jamb.addColorStop(0, "#0e1719a8");
    jamb.addColorStop(1, "#0e171900");
    ctx.fillStyle = jamb;
    ctx.fillRect(x, 0, 16, 120);
  }
  ctx.transform(1, 0, -0.45, 1, 0, 0);
  for (const x of [45, 162, 282]) {
    rect(x, 0, 19, 118, "#e1faf91a");
    rect(x + 23, 0, 5, 118, "#e1faf91a");
  }
}

// Reflected glass, ceiling lights and lift doors baked into the nameplate atlas once.
export function paintLobby(ctx: CanvasRenderingContext2D, accent: string) {
  const glass = ctx.createLinearGradient(0, 0, 0, 120);
  glass.addColorStop(0, "#182635");
  glass.addColorStop(0.38, "#516167");
  glass.addColorStop(0.69, "#918471");
  glass.addColorStop(0.7, "#45565c");
  glass.addColorStop(1, "#253a45");
  ctx.fillStyle = glass;
  ctx.fillRect(0, 0, 320, 120);
  for (const x of [72, 184]) {
    ctx.fillStyle = accent;
    ctx.fillRect(x, 41, 65, 43);
    ctx.fillStyle = "#829094";
    ctx.fillRect(x + 4, 43, 27, 40);
    ctx.fillRect(x + 34, 43, 27, 40);
    ctx.fillStyle = "#ffe1ad";
    ctx.fillRect(x + 26, 37, 13, 2);
    for (let i = 0; i < 3; i++) {
      const w = 52 - i * 12;
      ctx.fillRect(x + 32 - w / 2, 11 + i * 9, w, 2);
    }
  }
  ctx.fillStyle = "#192f3d8c";
  ctx.fillRect(0, 0, 320, 120);
  ctx.transform(1, 0, -0.78, 1, 0, 0);
  for (const x of [65, 240, 339]) {
    ctx.fillStyle = "#dbf5ff1c";
    ctx.fillRect(x, 0, 28, 120);
    ctx.fillRect(x + 35, 0, 6, 120);
  }
}
