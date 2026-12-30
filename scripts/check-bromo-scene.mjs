// Stills of the Bromo landmarks. QA_OUTPUT=/tmp/bromo node scripts/check-bromo-scene.mjs [name...]
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const output = process.env.QA_OUTPUT || root + "docs/qa/bromo";
// Eye and target: x, metres above ground, z. Optional clock, default 08:30.
const views = {
  "kuda-bayar": [null, 0, "07:30"],
  "kuda-1": [null, 4, "07:30"],
  "kuda-2": [null, 10.5, "07:30"],
  "kuda-3": [null, 19.5, "07:30"],
  "kuda-4": [null, 25, "07:30"],
  "kuda-5": [null, 31, "07:30"],
  "kuda-6": [null, 36.5, "07:30"],
  "kuda-7": [null, 40, "07:30"],
  "kuda-turun": [null, 0, "07:30"],
  "kuda-turun-lereng": [null, 10.5, "07:30"],
  "kuda-turun-parkir": [null, 36.5, "07:30"],
  "pakis-pulang": [
    [-8492, 4, 2255],
    [-8498, 2, 2300],
  ],
  "pagar-tol": [
    [-8496, 3, 2480],
    [-8500, 1, 2400],
  ],
  "tol-aspal": [
    [-8504, 3, 3050],
    [-8503, 0.5, 2990],
  ],
  "mobil-tol": [null, null, "09:00"],
  "mobil-gunung": [null, null, "09:00"],
  "jalan-tumpang": [
    [-8238, 2.4, 997.6],
    [-8238, 1, 977.1],
    "07:15",
  ],
  "jalan-ngadas": [
    [-8161.5, 2.4, -215.7],
    [-8154.6, 1, -228.2],
    "15:45",
  ],
  "ladang-ngadas": [
    [-8760, 2.4, -845],
    [-8530, 16, -797],
    "11:36",
  ],
  "terasering-ngadas": [
    [-8510, 2.5, -883],
    [-8690, 7, -832],
    "14:10",
  ],
  cemara: [
    [-7222, 1.8, -8335],
    [-7190, 2, -8325],
  ],
  "cemara-malam": [[-7222, 1.8, -8335], [-7190, 2, -8325], "21:00"],
  "pagar-gunung": [
    [-8371, 4, 742],
    [-8440, 0, 692],
  ],
  kemah: [
    [-3585, 9, -2262],
    [-3638, 0, -2290],
  ],
  "api-unggun": [[-3622.5, 2.1, -2266], [-3631, 0.7, -2272], "19:30"],
  "warung-savana": [
    [-3612, 2.4, -2306],
    [-3634, 1.2, -2321],
  ],
  "savana-atas": [
    [-5072, 7, -1428],
    [-5105, 0, -1444],
  ],
  "henti-berbisik": [
    [-3852, 6, -4972],
    [-3810, 0, -5004],
  ],
  "henti-lautan": [
    [-3935, 7, -6745],
    [-3985, 0, -6775],
  ],
  // Obstacles are placed by track.ts, so the page works out these cameras.
  hump: [null, null, "08:00"],
  whoops: [null, null, "08:00"],
  cross: [null, null, "08:00"],
  soft: [null, null, "08:00"],
  wet: [null, null, "08:00"],
  rocks: [null, null, "08:00"],
  "kontak-batu": [null, null, "09:00"],
  minum: [
    [-8531.2, 1.7, -1828.6],
    [-8528.4, 0.8, -1831.4],
  ],
  uap: [
    [-8529.6, 1.15, -1830.3],
    [-8529.2, 1, -1831.4],
  ],
  duduk: [
    [-8530.6, 1.1, -1830.6],
    [-8528.4, 0.7, -1831.2],
  ],
  "jip-malam": [[-8474.5, 2, -1767.5], [-8480, 0.9, -1774.5], "20:30"],
  "jip-malam-belakang": [[-8477.6, 2.3, -1778.9], [-8480, 1, -1774.5], "20:30"],
  "tol-cawang": [
    [668.6, 3, 12],
    [674.6, 1.2, 15.4],
  ],
  "terowongan-cawang": [
    [671, 3.5, 17],
    [693, 2.2, 17],
  ],
  "terowongan-malang": [
    [-8497, 3.2, 3329],
    [-8500, 2, 3364],
  ],
  "pinggir-gelombang": [
    [-8138, 3.5, -1848],
    [-8124, 0.5, -1810],
  ],
  "pinggir-batu": [
    [-8051, 3, -1761],
    [-8013, 0.5, -1748],
  ],
  "patok-puncak": [
    [-8036.6, 2.6, -1758.3],
    [-7989.4, 1.6, -1758],
  ],
  // The convoy moves, so its camera is worked out in the page.
  konvoi: [null, null, "06:30"],
  "pos-jemplang": [
    [-8519, 4, -1812],
    [-8531, 2, -1838],
  ],
  "keluar-jemplang": [
    [-8500, 3, -1799],
    [-8499, 2, -1774],
  ],
  "loket-jemplang": [
    [-8511, 2.3, -1824],
    [-8515, 1.8, -1835],
  ],
  "parkir-jemplang": [
    [-8506, 4.5, -1801],
    [-8530, 1, -1789],
  ],
  jip: [
    [-8476.2, 2.5, -1769.6],
    [-8480, 1, -1775],
  ],
  "jip-belakang": [
    [-8484.2, 3, -1780.2],
    [-8480, 1, -1775],
  ],
  "batas-jemplang": [
    [-8480, 3, -1814],
    [-8440, 2, -1845],
  ],
  savana: [
    [-5520, 5, -1392],
    [-5380, 3, -1373],
  ],
  "pasir-berbisik": [
    [-3866, 5, -5080],
    [-3905, 2, -5700],
  ],
  "jejak-senja": [null, null, "18:00", "clear"],
  "jejak-kering": [null, null, "09:00", "clear"],
  "jejak-hujan": [null, null, "09:00", "storm"],
  // Same easterly sightline just before and after the sun clears the caldera rim.
  "poten-timur": [[-5230, 1.9, -6463], [-5155, 6, -6439], "06:03"],
  "poten-terbit": [[-5230, 1.9, -6463], [-5155, 6, -6439], "06:45"],
  "punggung-fajar": [[-7239.2, 3, -8586.3], [-6968, 0, -8499], "06:15"],
  "punggung-terbit": [[-7239.2, 3, -8586.3], [-6968, 0, -8499], "06:30"],
  poten: [
    [-5232, 1.9, -6463],
    [-5262, 7.5, -6465],
  ],
  "poten-atas": [
    [-5190, 24, -6420],
    [-5275, 2, -6465],
  ],
  parkir: [
    [-4880, 9, -6365],
    [-4960, 1, -6430],
  ],
  "kuda-parkir": [
    [-4952, 1.85, -6356],
    [-4962, 1.3, -6347],
  ],
  "kuda-wisata": [null, null, "09:00"],
  "kaki-tangga": [
    [-5425, 2.25, -5789],
    [-5434, 1.8, -5762],
  ],
  "puncak-tangga": [
    [-5446, 3.1, -5719],
    [-5423, 56, -5499],
  ],
  "lereng-kawah": [[-5480, 55, -5740], [-5380, 58, -5435], "11:30"],
  "parkir-pengunjung": [
    [-8476, 7, -1777],
    [-8476, 1, -1763],
  ],
  "parkir-pos": [
    [-8511, 13, -1767],
    [-8504, 0, -1799],
  ],
  tangga: [
    [-5415, 5, -5835],
    [-5436, 4, -5750],
  ],
  "bibir-kawah": [
    [-5405, 3, -5708],
    [-5423, 80, -5499],
  ],
  "tengok-kawah": [null, null, "10:00"],
  menengadah: [null, null, "10:00"],
  batok: [
    [-5650, 14, -7000],
    [-6040, 150, -6309],
  ],
  dingklik: [
    [-7215, 7, -8290],
    [-7165, 4, -8335],
  ],
  "king-kong": [
    [-5865, 7, -9290],
    [-5895, 2, -9350],
  ],
  penanjakan: [
    [-5606, 6, -9614],
    [-5586, 2, -9650],
  ],
  "sunrise-scene": [[-5590, 4, -9622], [-5540, 300, -5670], "05:45"],
  "cemoro-turunan": [
    [-3987.9, 3.4, -7157.9],
    [-3995, 0.65, -7136.4],
  ],
  "cemoro-tanjakan": [
    [-3981.6, 2.8, -7109.5],
    [-3995, 1, -7136.4],
  ],
  "cemoro-putar": [
    [-3741.5, 7, -7973],
    [-3717.8, 0.1, -7977.5],
  ],
  "cemoro-lawang": [
    [-4146, 13, -7560],
    [-4120, 4, -7740],
  ],
  "jalan-penanjakan": [
    [-7225, 8, -8560],
    [-7150, 2, -8585],
  ],
};
const wanted = process.argv.slice(2);
await mkdir(output, { recursive: true });
const server = await createServer({
  configFile: false,
  cacheDir: root + "node_modules/.vite-bromo",
  root: root + "tests/fixtures/bromo",
  publicDir: root + "public",
  plugins: [react(), tailwind()],
  define: {
    __BROMO_VIEWS__: JSON.stringify(views),
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("test-key"),
  },
  resolve: {
    alias: [
      { find: "@tanstack/react-start", replacement: root + "tests/fixtures/hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: root + "tests/fixtures/mountain/client.ts" },
      {
        find: "@/services/aiApi/npc.functions",
        replacement: root + "tests/fixtures/hud/npc-api.ts",
      },
      { find: "@/game/core/api.functions", replacement: root + "tests/fixtures/hud/core-api.ts" },
      { find: "@", replacement: root + "src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: {
    host: "127.0.0.1",
    port: 4271,
    strictPort: true,
    hmr: false,
    watch: null,
    fs: { allow: [root] },
  },
});
await server.listen();
let browser;
const errors = [];
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    // QA_TOUCH=1 renders the light phone version.
    hasTouch: !!process.env.QA_TOUCH,
    viewport: process.env.QA_TOUCH ? { width: 844, height: 390 } : { width: 1100, height: 620 },
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  for (const [name, [, , , weather = "clear"]] of Object.entries(views)) {
    if (wanted.length && !wanted.includes(name)) continue;
    await page.goto(`http://127.0.0.1:4271/?view=${name}&weather=${weather}`);
    await page.waitForFunction(() => window.bromoDraw?.triangles > 5000, null, { timeout: 60000 });
    if (name.startsWith("jejak-"))
      await page.waitForFunction(() => window.bromoTrackReady, null, { timeout: 60000 });
    else
      await page.waitForTimeout(
        name === "kuda-bayar" ? 4000 : name.startsWith("kuda-") ? 1500 : 2500,
      );
    await page.screenshot({ path: `${output}/${name}.png` });
    console.log(name, await page.evaluate(() => window.bromoDraw));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
