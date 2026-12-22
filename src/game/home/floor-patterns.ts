function drawWood(ctx: CanvasRenderingContext2D, walnut: boolean) {
  const { width, height } = ctx.canvas;
  const plankWidth = width / 20;
  const plankLength = height / 5;
  const colors = walnut
    ? ["#9a6448", "#89523d", "#915e43", "#ac7356", "#965b46"]
    : ["#c9a57f", "#d8b58f", "#d0ae85", "#ddbd97", "#d4b48d"];
  ctx.fillStyle = walnut ? "#5a3b30" : "#b39876";
  ctx.fillRect(0, 0, width, height);
  for (let column = 0; column < 20; column++) {
    const x = column * plankWidth;
    for (let row = -1; row < 5; row++) {
      const y = row * plankLength + (column % 3) * (plankLength / 3);
      ctx.fillStyle = colors[(column * 11 + (row + 1) * 7) % colors.length]!;
      ctx.fillRect(x + 1.5, y + 1.5, plankWidth - 2, plankLength - 2);
      ctx.fillStyle = "#fff4d81e";
      ctx.fillRect(x + 3, y + 4, 1.5, plankLength - 9);
      ctx.fillStyle = "#58371922";
      ctx.fillRect(x + 8, y + ((column * 47) % 72), 1, 32 + ((column * 13) % 40));
    }
  }
}

function drawTiles(ctx: CanvasRenderingContext2D, chess: boolean) {
  const tile = ctx.canvas.width / 10;
  ctx.fillStyle = chess ? "#d2c8b9" : "#c7c0b5";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      const x = col * tile,
        y = row * tile;
      ctx.fillStyle = chess
        ? (col + row) % 2
          ? "#353c42"
          : "#f6eeda"
        : (col + row * 2) % 3
          ? "#efece4"
          : "#f4f2eb";
      ctx.fillRect(x + 1, y + 1, tile - 1.8, tile - 1.8);
      if (chess) continue;
      // Broken, angled veins across each stone tile.
      const offset = 0.16 + Math.sin(row * 2 + col * 7) * 0.13;
      for (const width of [5, 1]) {
        ctx.strokeStyle = width === 5 ? "#a0938022" : "#998e7c47";
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i < 31; i++) {
          const t = i / 30;
          const vein =
            offset + t * 0.64 + Math.sin(t * 9 + row) * 0.04 + Math.cos(i * 3 + col) * 0.018;
          ctx.lineTo(x + t * tile, y + vein * tile);
        }
        ctx.stroke();
      }
    }
  }
}

// One deterministic repeating tile for both the catalogue and the world.
// Use an eight-metre drawing space so the pattern scale survives a room resize.
type Paint = CanvasRenderingContext2D;
type Point = [number, number];
const pastel = ["#9fdbe3", "#ffc3d5", "#ffebae", "#c6b9e9", "#b0e6c3", "#fff7df"];
const wood: Record<string, string[]> = {
  birch: ["#efd5a8", "#e6c797", "#f3dcb9", "#ead0a1"],
  teak: ["#926346", "#a17451", "#82533b", "#b08460"],
  moss: ["#adba85", "#bac78f", "#c7cf9b", "#c5c98d"],
  blush: ["#ddaf9f", "#ebc8b2", "#d7ac9d", "#ebc3b6"],
  ebony: ["#33353f", "#242730", "#3d3b43", "#2d3039"],
};
const tileColors: Record<string, string[]> = {
  grid: ["#bfc2c4", "#dadbd8", "#d6d9d9"],
  terra: ["#894f38", "#c7875f", "#c07c55", "#d2956d"],
  charcoal: ["#363b45", "#454b56", "#50555c"],
  lilac: ["#fff4fa", "#dbcaec", "#c9bde4"],
  concrete: ["#a29f98", "#bbb9b4", "#c5c3bf"],
  picnic: ["#a5a943", "#d2da60", "#c3d44d"],
  cyber: ["#151f2c", "#2b3447", "#252e40"],
  stud: ["#16171e", "#33333c", "#28282f"],
  sage: ["#e5dfc4", "#9da477", "#fff7db"],
  cream: ["#d8c2a6", "#e6d3b8", "#ecdbc1"],
  onyx: ["#212335", "#343348", "#302e41"],
  sand: ["#ada395", "#c7bcae", "#cfc7bc"],
};
const solids: Record<string, string> = {
  lavender: "#a795cc",
  red: "#de4147",
  mint: "#40b17a",
  sun: "#ffce51",
};
const weaves: Record<string, string[]> = {
  fishbone: ["#c39167", "#d5a77d", "#e6b98a"],
  white: ["#f7f5ed", "#eeeae0", "#e7e4de"],
  grey: ["#9e9fa6", "#b0b2b6", "#91959c"],
  basket: ["#a26335", "#bb7e47", "#ce9156"],
  ivory: ["#ecd6ac", "#f9edce", "#dfc79b"],
};
function pattern(c: Paint, id: string) {
  let seed = 984;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function pick(colors: string[]) {
    return colors[Math.floor(random() * colors.length)]!;
  }
  function rect(color: string, x = 0, y = 0, w = 1, h = w) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function disk(x: number, y: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  function polygon(color: string, ...points: Point[]) {
    c.fillStyle = color;
    c.beginPath();
    for (const p of points) c.lineTo(...p);
    c.closePath();
    c.fill();
  }
  function grid(n: number, fn: (x: number, y: number) => void) {
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        c.save();
        c.scale(8 / n, 8 / n);
        c.translate(x, y);
        fn(x, y);
        c.restore();
      }
  }
  function grain(w: number, h: number) {
    for (let j = 0; j < 7; j++)
      rect(
        j % 2 ? "#fff4dc21" : "#41190316",
        random() * w * 0.38,
        random() * h,
        w * (0.12 + random() * 0.49),
        0.009,
      );
  }
  const timber = wood[id],
    weave = weaves[id],
    tile = tileColors[id];
  if (solids[id]) {
    rect(solids[id]!, 0, 0, 8);
    return;
  }
  if (timber) {
    rect(timber[0]!, 0, 0, 8);
    for (let row = 0; row < 24; row++)
      for (let i = -1; i < 4; i++) {
        c.save();
        c.translate(i * 2 + ((row % 3) * 2) / 3, row / 3);
        rect(pick(timber), 0, 0, 2, 1 / 3);
        grain(2, 1 / 3);
        rect("#44250040", 0, 0, 2, 0.012);
        rect("#44250040", 0, 0, 0.01, 1 / 3);
        c.restore();
      }
    return;
  }
  if (weave) {
    rect(id === "white" ? "#a8a296" : "#806950", 0, 0, 8);
    function plank(x: number, y: number, vertical: boolean, w: number, h: number) {
      c.save();
      c.translate(x, y);
      if (vertical) {
        c.translate(h, 0);
        c.rotate(Math.PI / 2);
      }
      rect(pick(weave!), 0.007, 0.007, w - 0.014, h - 0.014);
      grain(w, h);
      c.restore();
    }
    if (id === "basket" || id === "ivory")
      grid(8, (x, y) => {
        for (let i = 0; i < 4; i++)
          if ((x + y) % 2) plank(i / 4, 0, true, 1, 0.25);
          else plank(0, i / 4, false, 1, 0.25);
      });
    else
      for (let y = -3; y < 24; y++)
        for (let x = -3; x < 24; x++)
          if ((x + y) % 6 === 0) {
            plank(x / 3, y / 3, false, 1, 1 / 3);
            plank((x + 3) / 3, y / 3, true, 1, 1 / 3);
          }
    return;
  }
  if (tile) {
    rect(tile[0]!, 0, 0, 8);
    grid(id === "grid" ? 16 : id === "terra" ? 12 : 8, (x, y) => {
      const color = id === "sage" ? tile[1 + ((x + y) % 2)]! : pick(tile.slice(1));
      if (id === "lilac") {
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(0.012, 0.012, 0.976, 0.976, 0.19);
        c.fill();
      } else rect(color, 0.01, 0.01, 0.98);
      if (id === "cyber" || id === "concrete" || id === "stud") {
        for (const a of [0.08, 0.92]) for (const b of [0.08, 0.92]) disk(a, b, 0.022, "#1218296b");
        if (id === "cyber") {
          rect("#64eaff", 0.14, 0.07, 0.21, 0.019);
          disk(0.41, 0.08, 0.024, "#a7ffff");
        }
      }
      if (["cream", "sand", "onyx", "concrete", "picnic"].includes(id)) {
        for (let i = 0; i < 110; i++)
          disk(
            random(),
            random(),
            random() * (id === "cream" ? 0.07 : 0.018),
            i % 2 ? "#fff5ce23" : "#41172f12",
          );
      }
    });
    return;
  }
  if (["grass", "forest", "leaves", "autumn", "snow"].includes(id)) {
    const colors =
      id === "forest"
        ? ["#395d37", "#4b7538", "#628341"]
        : id === "grass"
          ? ["#89b43c", "#a0c84a", "#759d35"]
          : id === "snow"
            ? ["#212439"]
            : id === "autumn"
              ? ["#b96326", "#d9812b", "#e79434", "#f2ac46"]
              : ["#903f20", "#cc6925", "#da7d30"];
    rect(colors[0]!, 0, 0, 8);
    const snow = id === "snow",
      leaf = id === "leaves";
    grid(snow ? 9 : leaf ? 14 : 32, () => {
      c.translate(0.25 + random() * 0.5, 0.25 + random() * 0.5);
      c.rotate(random() * 6.28);
      if (snow) {
        c.strokeStyle = "#c7d3e382";
        c.lineWidth = 0.034;
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          c.rotate(Math.PI / 3);
          c.moveTo(0, 0);
          c.lineTo(0, 0.32);
          c.moveTo(-0.08, 0.16);
          c.lineTo(0, 0.24);
          c.lineTo(0.08, 0.16);
        }
        c.stroke();
      } else if (leaf) {
        const col = pick(["#ffb62e", "#e79b27", "#e95b20", "#f9cc4d", "#9b361e"]);
        for (let i = -1; i <= 1; i++) {
          c.save();
          c.rotate(i * 0.92);
          polygon(col, [-0.13, -0.16], [0, -0.39], [0.13, -0.16], [0, 0.04]);
          c.restore();
        }
        rect("#79332488", -0.02, -0.2, 0.04, 0.42);
      } else
        for (let i = 0; i < 4; i++) {
          c.rotate(1.57);
          c.fillStyle = pick(colors);
          c.beginPath();
          c.ellipse(0.27, 0, 0.38, 0.22, 0, 0, Math.PI * 2);
          c.fill();
        }
    });
    return;
  }
  if (id === "path" || id === "slate") {
    const lawn = id === "path";
    rect(lawn ? "#7eaa3b" : "#65626a", 0, 0, 8);
    const shades = ["#c5bfb7", "#b5b5b2", "#d3cec6", "#a5a7a9"];
    if (lawn) {
      for (let y = 0; y < 12; y++)
        for (let x = -1; x < 7; x++) {
          c.save();
          c.translate(((x + (y % 2) * 0.5) * 8) / 7, (y * 2) / 3);
          c.fillStyle = pick(shades);
          c.beginPath();
          c.roundRect(0.04, 0.04, 1.07, 0.59, [0.12, 0.15, 0.09, 0.1]);
          c.fill();
          c.restore();
        }
    } else {
      const points = Array.from({ length: 10 }, () =>
        Array.from({ length: 10 }, () => [random() * 0.47, random() * 0.45]),
      );
      function stone(x: number, y: number): Point {
        const jitter = points[(y + 10) % 10]![(x + 10) % 10]!;
        return [(x + jitter[0]!) * 0.8, (y + jitter[1]!) * 0.8];
      }
      c.lineWidth = 0.038;
      c.strokeStyle = "#666368";
      for (let y = -1; y < 10; y++)
        for (let x = -1; x < 10; x++) {
          const a = stone(x, y),
            b = stone(x + 1, y),
            d = stone(x, y + 1),
            e = stone(x + 1, y + 1);
          polygon(pick(shades), a, b, e, d);
          c.stroke();
          if (random() > 0.52) {
            polygon(pick(shades), a, b, d);
            c.stroke();
          }
        }
    }
    return;
  }
  if (id === "honey" || id === "candy") {
    const pal = id === "candy" ? pastel : ["#ffc43b", "#ed9523", "#ffda53", "#ffeb87"];
    rect(id === "candy" ? "#fff8ee" : "#da8226", 0, 0, 8);
    for (let x = 0; x <= 12; x++)
      for (let y = -1; y <= 10; y++) {
        const pts = Array.from({ length: 6 }, (_, i): Point => [
          (x * 2) / 3 + 0.435 * Math.cos((i * Math.PI) / 3),
          (y + (x % 2) / 2) * 0.8 + 0.45 * Math.sin((i * Math.PI) / 3),
        ]);
        polygon(pick(pal), ...pts);
      }
    return;
  }
  if (id === "puzzle") {
    grid(10, (x, y) => rect(pastel[(x + 3 * y) % 5]!));
    grid(10, (x, y) => {
      const col = pastel[(x + 3 * y) % 5]!;
      for (const edge of [0, 10]) {
        if (edge && x !== 0 && y !== 0) continue;
        if (!edge || x === 0) {
          rect(col, edge - 0.12, 0.43, 0.18, 0.14);
          disk(edge - 0.14, 0.5, 0.14, col);
        }
        if (!edge || y === 0) {
          rect(col, 0.43, edge - 0.12, 0.14, 0.18);
          disk(0.5, edge - 0.14, 0.14, col);
        }
      }
    });
    return;
  }
  rect("#fff9e9", 0, 0, 8);
  grid(10, (x, y) => {
    if (id === "sky" || id === "rose") {
      const dark = id === "sky" ? "#739cde80" : "#e77a9780";
      rect(dark, 0, 0, 0.52, 1);
      rect(dark, 0, 0, 1, 0.52);
      return;
    }
    if (id === "stripe") {
      for (let i = 0; i < 5; i++) rect(pastel[i]!, 0, i / 5, 1, 0.2);
      return;
    }
    if (id === "dots") {
      disk(0.5, 0.5, 0.18, "#d0ad64");
      disk(0, 0, 0.13, "#d0ad64");
      disk(1, 1, 0.13, "#d0ad64");
      disk(0, 1, 0.13, "#d0ad64");
      disk(1, 0, 0.13, "#d0ad64");
      return;
    }
    if (id === "prism") {
      rect("#a5a6a4");
      polygon("#797f85", [0, 0], [1, 1], [1, 0]);
      polygon("#d2d4d1", [0, 0], [0.5, 0.5], [1, 0]);
      return;
    }
    if (id === "navy") {
      for (let i = 0; i < 2; i++) {
        const a = i * 0.5;
        polygon(
          "#274668",
          [0, a],
          [0.5, a + 0.25],
          [1, a],
          [1, a + 0.24],
          [0.5, a + 0.49],
          [0, a + 0.24],
        );
      }
      return;
    }
    if (id === "frame") {
      rect("#b2845e");
      rect("#fff0cd", 0.044, 0.044, 0.912);
      rect("#735340", 0.31, 0.31, 0.38);
      rect("#ebdab0", 0.35, 0.35, 0.3);
      return;
    }
    if (id === "batik") {
      c.translate(0.5, 0.5);
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4);
        c.fillStyle = i % 2 ? "#90abbe" : "#47627e";
        c.beginPath();
        c.ellipse(0.27, 0, 0.17, 0.079, 0, 0, 2 * Math.PI);
        c.fill();
      }
      disk(0, 0, 0.1, "#cb9248");
      return;
    }
    const deco = id === "deco",
      royal = id === "royal";
    rect(deco ? "#232638" : royal ? "#f8ebcf" : id === "lattice" ? "#dfcea8" : "#fff5ed");
    const ink = deco ? "#d9b575" : royal ? "#242321" : id === "diamond" ? "#f6939e" : "#fffbed";
    polygon(ink, [0, 0.5], [0.5, 0], [1, 0.5], [0.5, 1]);
    if (id !== "diamond")
      polygon(
        deco ? "#383244" : royal ? "#f8ebcf" : "#dfcea8",
        [0.06, 0.5],
        [0.5, 0.06],
        [0.94, 0.5],
        [0.5, 0.94],
      );
    if (royal || deco) {
      for (let i = 0; i < 4; i++) {
        polygon(ink, [0, 0], [0.5, 0], [0.5, 0.5]);
        c.translate(1, 0);
        c.rotate(Math.PI / 2);
      }
      disk(0.5, 0.5, 0.115, ink);
    }
  });
}
export function floorCanvas(id: string, size = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  if (id === "chess" || id === "porcelain") drawTiles(ctx, id === "chess");
  else if (id === "oak" || id === "walnut") drawWood(ctx, id === "walnut");
  else {
    ctx.scale(size / 8, size / 8);
    pattern(ctx, id.slice("vinyl".length));
  }
  return canvas;
}
