// Render the actual city with a free camera, without starting the game or a local server.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const project = (path) => fileURLToPath(new URL("../" + path, import.meta.url));
const result = await build({
  configFile: false,
  root: project(""),
  publicDir: false,
  envDir: false,
  plugins: [react()],
  resolve: {
    alias: {
      "@": project("src"),
      "@react-three/rapier": project("tests/fixtures/semanggi/no-physics.ts"),
    },
  },
  build: {
    write: false,
    target: "es2022",
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: {
      input: project("tests/fixtures/semanggi/entry.tsx"),
      output: { format: "iife", codeSplitting: false },
    },
  },
});

const js = result.output.filter((o) => o.type === "chunk");
const css = result.output.filter((o) => o.type === "asset" && o.fileName.endsWith(".css"));
if (js.length !== 1 || js.length + css.length !== result.output.length) {
  throw new Error("Preview should consist of one inline script and styles only");
}
const html = `<!doctype html>
<html lang="id"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<title>Semanggi · Toko Cung Explorer</title>
<style>${css.map((o) => o.source).join("\n")}</style>
</head><body><main id="root">Menyiapkan peta 3D…</main>
<script>${js[0].code.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
const output = process.argv[2] || project("../Semanggi.html");
await writeFile(output, html);
console.log(output, Buffer.byteLength(html), "bytes");
