import { gradient, heart, motif, rect, star, type Brush } from "./opening-parts";

const brass = "#e9b457",
  cream = "#fff3d7",
  coal = "#232230";
function border(c: Brush, x: number, y: number, w: number, h: number, color: string, line: number) {
  c.lineWidth = line;
  c.strokeStyle = color;
  c.strokeRect(x, y, w, h);
}
function inset(c: Brush, x: number, y: number, w: number, h: number, color: string) {
  rect(c, x, y, w, h, "#28090555", "#ffffff75", 3);
  rect(c, x + 7, y + 7, w - 14, h - 14, color, "#341a2e60", 2);
  border(c, x + 10, y + 10, w - 20, h - 20, "#fff5c973", 2);
}
function timber(c: Brush, fill: string, planks: number) {
  rect(c, 0, 0, 256, 512, fill);
  for (let i = 0; i < planks; i++) {
    const x = (i * 256) / planks;
    rect(c, x, 0, 3, 512, "#391c1f66");
    rect(c, x + 3, 0, 2, 512, "#ffe5b42a");
  }
  for (let x = 0; x < 256; x += 4) {
    c.fillStyle = x % 12 ? "#3e100d12" : "#ffefbc12";
    c.fillRect(x, 256 + 260 * Math.cos(x), 1 + (x % 3), 220);
  }
}

function unicorn(c: Brush) {
  rect(c, 0, 0, 256, 512, gradient(c, 512, ["#ffcfe3", "#ec8bc2", "#a480d7"]));
  border(c, 12, 12, 232, 488, cream, 6);
  const colors = ["#fa637a", "#ffab66", "#ffe97d", "#7ce398", "#7edffa", "#a786e5"];
  colors.forEach((color, i) => {
    c.beginPath();
    c.arc(128, 170, 103 - 9 * i, Math.PI, 2 * Math.PI);
    c.strokeStyle = color;
    c.lineWidth = 10;
    c.stroke();
  });
  for (const flip of [false, true]) {
    c.save();
    if (flip) {
      c.translate(256, 0);
      c.scale(-1, 1);
    }
    motif(c, "M14 172Q10 153 25 151Q27 128 48 141Q63 125 74 144Q95 150 85 172Z", cream);
    motif(
      c,
      "M128 272Q98 216 25 196Q21 229 56 242Q17 252 69 271Q50 296 125 294Z",
      "#fff9f8",
      "#cf79ae",
      4,
    );
    motif(c, "M128 274Q80 235 51 226Q80 249 102 269L69 258Q90 278 128 287Z", "#efd1f3");
    star(c, 54, 361, 19, cream, "#f8b751");
    star(c, 84, 437, 13, "#f9feff", "#ffcce7");
    c.restore();
  }
  motif(
    c,
    "M128 117L153 246H102Z",
    gradient(c, 256, ["#af5813", "#fff891", "#df9037"], true),
    "#ba6426",
    4,
  );
  for (let i = 0; i < 4; i++)
    motif(c, `M${118 - i * 3} ${172 + i * 21}l${20 + i * 6} -13`, "transparent", "#d38428", 4);
  motif(c, "M128 237L161 277L128 318L95 277Z", "#72e4fe", cream, 7);
  motif(c, "M128 249L148 277L128 307Z", "#519cca");
  heart(c, 128, 394, 46, "#ff79b5");
}

function security(c: Brush) {
  rect(c, 0, 0, 256, 512, gradient(c, 256, ["#253545", "#667887", "#2f4052"], true));
  for (const flip of [false, true]) {
    c.save();
    if (flip) {
      c.translate(256, 512);
      c.rotate(Math.PI);
    }
    motif(c, "M10 10H118V136L76 193V382L102 412V498H10Z", "#80909e", "#16252e", 6);
    motif(c, "M22 32H98V119L66 162H22ZM24 389L82 441V467H24Z", "#435362");
    for (let i = 0; i < 5; i++) rect(c, 34, 54 + 13 * i, 50, 6, "#192c36");
    rect(c, 22, 206, 43, 138, "#233343");
    for (let i = 0; i < 6; i++) motif(c, `M22 ${214 + i * 21}l43 11v10l-43 -11Z`, "#ffd04e");
    rect(c, 22, 352, 44, 12, flip ? "#ff4839" : "#4ff8ff");
    c.restore();
  }
  const line = "M132 0V147L96 199V246L160 279V321L119 384V512";
  motif(c, line, "transparent", "#0a1621", 19);
  motif(c, line, "transparent", "#39d8ff", 9);
  motif(c, line, "transparent", "#c1feff", 3);
}

export function doorArt(c: Brush, id: string) {
  switch (id) {
    case "pintuvip":
      timber(c, "#3e2426", 5);
      border(c, 10, 10, 236, 492, brass, 4);
      for (let i = 0; i < 3; i++) {
        const x = 31 + 60 * i;
        rect(
          c,
          x,
          31,
          49,
          450,
          gradient(c, 256, ["#9d756a", "#fff3ce", "#a1afb6", "#fff9e9", "#997868"], true),
          "#be925c",
          3,
        );
        motif(c, `M${x} 110l49 -50v83l-49 50Z`, "#ffffff50");
      }
      break;
    case "pintukamar":
      timber(c, "#372623", 1);
      border(c, 9, 9, 238, 494, "#866344", 2);
      rect(c, 179, 0, 17, 512, gradient(c, 512, ["#ffe3a4", "#b27530", "#ffefa6", "#b2804f"]));
      rect(c, 174, 0, 2, 512, brass);
      rect(c, 200, 235, 36, 74, "#1c1415", "#a37640");
      break;
    case "pintupesta":
      timber(c, "#502b26", 2);
      border(c, 15, 10, 226, 492, brass, 5);
      for (let x = 0; x < 2; x++)
        for (let y = 0; y < 5; y++) {
          c.save();
          c.translate(73 + 110 * x, 65 + 96 * y);
          motif(c, "M0 -46L53 0L0 46L-53 0Z", "#894631", "#351918", 5);
          motif(c, "M-53 0L0 -46L53 0H0V46Z", "#bc7951");
          motif(c, "M0 -30L32 0L0 30L-32 0Z", "#613328", "#dda468", 3);
          c.restore();
        }
      break;
    case "gerbangdino":
      timber(c, "#ac6134", 6);
      border(c, 9, 10, 238, 492, "#68381c", 15);
      for (const y of [44, 447]) {
        rect(c, 0, y, 113, 26, "#37282a");
        for (const x of [18, 88]) rect(c, x, y + 7, 11, 11, "#dcaf72");
      }
      break;
    case "pintupohon":
      timber(c, "#99582e", 4);
      motif(
        c,
        "M22 343V137Q27 34 250 28V343Z",
        gradient(c, 355, ["#ede870", "#d1ed82", "#439c59"]),
        "#623621",
        10,
      );
      motif(
        c,
        "M180 344Q144 260 50 217Q127 234 156 252L128 164L61 115L124 139L132 71L154 149L197 186L242 92L223 193L244 170V207L207 239L235 344Z",
        "#724226",
      );
      for (const x of [35, 126]) inset(c, x, 363, 89, 118, "#b77940");
      break;
    case "pintuunicorn":
      unicorn(c);
      break;
    case "pintuhati":
      rect(c, 0, 0, 256, 512, "#fffafa");
      border(c, 10, 10, 236, 492, "#f15269", 10);
      border(c, 24, 26, 208, 460, "#ffc1cf", 4);
      heart(c, 128, 132, 108, "#77d9a9", "#49ba8b");
      for (const x of [79, 128, 177]) heart(c, x, 222, 36, "#ffda5b", "#e5a436");
      inset(c, 41, 324, 174, 142, "#ffecf2");
      heart(c, 128, 393, 56, "#ff879c");
      break;
    case "pintuaman":
      security(c);
      break;
    case "pintunatural": {
      timber(c, "#a36139", 1);
      c.save();
      const arch = "M25 325V80Q128 -12 231 80V325Z";
      c.clip(new Path2D(arch));
      timber(c, "#bb7746", 7);
      c.restore();
      motif(c, arch, "transparent", "#703919", 10);
      motif(c, arch, "transparent", "#e2a368", 3);
      for (const x of [25, 134]) inset(c, x, 350, 97, 131, "#b77143");
      for (const x of [42, 208]) rect(c, x, 93, 5, 213, brass);
      break;
    }
    case "pintulucu":
      rect(c, 0, 0, 256, 512, "#f496b0");
      motif(
        c,
        "M31 128A97 94 0 1 1 225 128ZM128 128V36M128 128L60 62M128 128L196 62",
        "#afa3e3",
        "#ffebdf",
        7,
      );
      for (const x of [23, 134]) for (const y of [149, 320]) inset(c, x, y, 99, 157, "#fcb3ca");
      rect(c, 65, 245, 126, 32, brass, cream, 4);
      rect(c, 74, 254, 108, 13, "#733842");
      break;
    case "pintupastel":
      rect(c, 0, 0, 256, 512, "#8ed6c5");
      rect(c, 25, 21, 206, 278, gradient(c, 278, ["#67b2d6", "#d8f5ff"]), cream, 8);
      c.save();
      c.beginPath();
      c.rect(25, 21, 206, 278);
      c.clip();
      for (let y = -80; y < 350; y += 80) {
        motif(c, `M22 ${y}l210 80M22 ${y + 80}l210 -80`, "transparent", cream, 6);
      }
      c.restore();
      inset(c, 26, 335, 204, 145, "#8ad4bf");
      break;
    case "pintumodern":
      rect(c, 0, 0, 256, 512, gradient(c, 256, [coal, "#494550", "#191b25"], true));
      rect(c, 134, 12, 55, 488, "#fffbe7", "#989fa9", 4);
      for (let y = 20; y < 495; y += 71)
        motif(c, `M161 ${y}l24 30l-24 32l-23 -32Z`, "#c6e3e8", "#515764", 3);
      motif(c, "M119 109A73 73 0 1 0 141 247A75 75 0 0 1 119 109Z", "#e0e5eb", "#9297ae", 3);
      star(c, 105, 167, 17, cream, "#bbbbc3");
      break;
  }
}
