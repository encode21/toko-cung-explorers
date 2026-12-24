// Catalogue images from the game's own models. node art/vehicles/thumbs/render.mjs [name ...]
// OUT=<dir> writes there instead of public/assets.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright";
import sharp from "sharp";
import { createServer } from "vite";
import { rentals } from "../../../src/game/bromo/places.ts";
import { SHOWROOM_EXHIBITS } from "../../../src/game/showroom/models.ts";
import { RIMS, STOCK_TUNING } from "../../../src/game/vehicles/tuning.ts";

const root = fileURLToPath(new URL("../../..", import.meta.url)).replace(/\/$/, "");
const out = process.env.OUT ?? root + "/public/assets";
const hud = root + "/tests/fixtures/hud";
const exhibit = (id) => SHOWROOM_EXHIBITS.find((v) => v.id === id);
const vehicle = (file, size, id, extra) => {
  const { model, color } = exhibit(id);
  return { file: `vehicles/${file}`, size, kind: "vehicle", id: model, color, ...extra };
};
const wide = [600, 360],
  slim = [384, 189],
  kit = [680, 314];
const rear = { yaw: Math.PI - 0.9, tuning: { ...STOCK_TUNING, bodyKit: 1 } };
const dealer = { background: "#e8eaec", fill: 0.82 };
const shots = [
  ...["baja-ev", "bima", "gtr", "kancil", "ningrat", "sahabat"].map((id) =>
    vehicle(`garage/${id}.webp`, wide, id),
  ),
  ...["cung-imperial", "cung-m4-csl", "cung-raptor"].map((id) =>
    vehicle(`showroom/${id}.webp`, wide, id),
  ),
  vehicle("showroom/mclaren-spider.webp", wide, "cung-velocity"),
  ...["cung-mini", "cung-nsx", "cung-rx7", "cung-supra", "cung-taycan"].map((id) =>
    vehicle(`showroom/${id}.webp`, slim, id),
  ),
  vehicle("showroom/cung-eclipse-gsx.webp", kit, "cung-eclipse-gsx"),
  vehicle("showroom/mitsubishi-eclipse-robocar.webp", kit, "cung-eclipse-gsx", rear),
  vehicle("showroom/mazda-rx7-fortune.webp", kit, "cung-rx7", rear),
  vehicle("showroom/ducati-v4r.webp", [640, 480], "cung-eclipse", dealer),
  vehicle("dealer/trail-mx.png", [640, 480], "touring", dealer),
  {
    file: "vehicles/fleet/angkot.webp",
    size: wide,
    kind: "vehicle",
    id: "angkot",
    color: "#ffffff",
    yaw: -0.9,
  },
  {
    file: "vehicles/fleet/bromo-jeep.webp",
    size: [432, 256],
    kind: "jeep",
    id: "jeep",
    color: rentals[1].paint,
  },
  ...rentals.map(({ name, paint, top }) => ({
    file: `bromo/rent-${name.toLowerCase()}.webp`,
    size: [280, 200],
    kind: "jeep",
    id: top,
    color: paint,
  })),
  ...[
    ["hijau-ojol", "#1f9d55"],
    ["retro-krem", "#e9dcc0"],
    ["merah-sporty", "#c42f2f"],
    ["hitam-kaca", "#1d2024"],
  ].map(([id, color]) => ({
    file: `vehicles/gear/helmet-${id}.webp`,
    size: [448, 328],
    kind: "helmet",
    id,
    color,
    yaw: -0.65,
    pitch: 0.18,
  })),
  ...["brembo", "sport"].map((id) => ({
    file: `vehicles/brakes/${id}.webp`,
    size: [192, 192],
    kind: "glb",
    id: `/assets/vehicles/brakes/${id}.glb`,
    color: "",
    yaw: Math.PI / 2,
    pitch: 0,
  })),
  ...RIMS.filter(({ id }) => id !== "stock" && id !== "love").map(({ id }) => ({
    file: `vehicles/rims/${id}.webp`,
    size: [384, 384],
    kind: "glb",
    id: `/assets/vehicles/rims/${id}.glb`,
    color: "",
    yaw: Math.PI / 2,
    pitch: 0,
    fill: 0.98,
  })),
];

const want = process.argv.slice(2);
const queue = shots.filter(({ file }) => !want.length || want.some((w) => file.includes(w)));
const server = await createServer({
  configFile: false,
  root: root + "/art/vehicles/thumbs",
  publicDir: root + "/public",
  cacheDir: "/tmp/tokocung-thumbs-vite",
  logLevel: "error",
  plugins: [react()],
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    // Same fakes as the browser checks: nothing here reaches the live game.
    alias: [
      { find: "@/services/aiApi/npc.functions", replacement: hud + "/npc-api.ts" },
      { find: "@tanstack/react-start", replacement: hud + "/server-fn.ts" },
      { find: "@/services/world/client", replacement: root + "/tests/fixtures/mountain/client.ts" },
      { find: "@/game/core/api.functions", replacement: hud + "/core-api.ts" },
      { find: "@", replacement: root + "/src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: {
    host: "127.0.0.1",
    port: 4397,
    strictPort: true,
    hmr: false,
    watch: null,
    fs: { allow: [root] },
  },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=metal", "--enable-gpu"],
});
let failed = 0;
await Promise.all(
  [0, 1, 2].map(async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto("http://127.0.0.1:4397/");
    await page.waitForFunction(() => window.show);
    for (let shot; (shot = queue.shift());) {
      const { file, size, background } = shot;
      try {
        const url = await Promise.race([
          page.evaluate((s) => window.show(s), shot),
          new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 30000)),
        ]);
        const image = sharp(Buffer.from(url.split(",")[1], "base64")).resize(...size);
        if (background) image.flatten({ background });
        mkdirSync(dirname(`${out}/${file}`), { recursive: true });
        await (
          file.endsWith("png") ? image.png({ palette: true }) : image.webp({ quality: 90 })
        ).toFile(`${out}/${file}`);
      } catch (error) {
        failed++;
        console.error(file, error.message);
      }
    }
  }),
);
await browser.close();
await server.close();
if (failed) process.exitCode = 1;
