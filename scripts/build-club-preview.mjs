// Local visual comparison. The avatar swap only applies to the local Player in this fixture.
import { build } from "esbuild";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const project = (path) => fileURLToPath(new URL("../" + path, import.meta.url));
const fixture = project("tests/fixtures/club/preview/");
const outDir = project("public/.cache/club/dist/");
const standalone = process.argv.includes("--standalone");
const result = await build({
  entryPoints: [fixture + "entry.tsx"],
  bundle: true,
  jsx: "automatic",
  target: "es2022",
  format: "iife",
  minify: true,
  write: false,
  plugins: [
    {
      name: "local-avatar-comparison",
      setup(builder) {
        if (standalone)
          builder.onResolve({ filter: /^\.\/core\/Text\.js$/ }, ({ importer }) =>
            importer.endsWith("/@react-three/drei/index.js")
              ? { path: fixture + "OfflineLabel.tsx" }
              : undefined,
          );
        builder.onResolve({ filter: /^@\/game\/avatar\/BaseAvatarV2$/ }, ({ importer }) =>
          importer === project("src/game/player/Player.tsx")
            ? { path: fixture + "PreviewAvatar.tsx" }
            : undefined,
        );
      },
    },
  ],
  alias: {
    "@/services/world/client": project("tests/fixtures/club/client.ts"),
    "@/services/aiApi/npc.functions": project("tests/fixtures/hud/npc-api.ts"),
    "@/game/core/api.functions": project("tests/fixtures/hud/core-api.ts"),
    "@tanstack/react-start": project("tests/fixtures/hud/server-fn.ts"),
    "@": project("src"),
  },
  loader: { ".css": "empty", ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
  define: {
    "process.env.NODE_ENV": '"production"',
    "import.meta.env": JSON.stringify({
      DEV: false,
      PROD: true,
      VITE_SUPABASE_URL: "https://example.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "test-key",
    }),
  },
  logOverride: { "ignored-bare-import": "silent" },
});
const script = result.outputFiles[0];
const styles = await Promise.all(
  [
    "src/game/net/player-name-badge.css",
    "src/ui/hud/mobile-controls.css",
    "tests/fixtures/club/preview/preview.css",
  ].map((path) => readFile(project(path), "utf8")),
);
const index = `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Klub · Ayo Kongkow</title><style>${styles.join("\n")}</style></head>
<body><div id="root" class="world-viewport game-ui" data-game-ui-root></div>
<script src="./app.js?v=${script.hash}"></script></body></html>`;
await mkdir(outDir, { recursive: true });
if (standalone) {
  const embedded = {};
  for (const path of [
    "world/night-dance-club",
    "characters/club-male",
    "characters/club-companion-shaped",
    "characters/club-dancer",
    "characters/chibi-v4",
    "characters/base-avatar-v2",
  ]) {
    const key = "/assets/" + path + ".glb";
    embedded[key] = (await readFile(project("public" + key))).toString("base64");
  }
  const inline = `<script type="application/json" id="club-models">${JSON.stringify(embedded)}</script>
  <script>${script.text.replace(/<\/script/gi, "<\\/script")}</script>`;
  const html = index.replace(/<script src=.*?<\/script>/, () => inline);
  await mkdir(project("dist"), { recursive: true });
  await writeFile(project("dist/Pratinjau-Klub.html"), html);
  console.log("Standalone preview saved in dist/Pratinjau-Klub.html");
} else {
  await writeFile(outDir + "app.js", script.contents);
  await writeFile(outDir + "index.html", index);
  console.log("Club preview available at /.cache/club/dist/index.html#proporsi");
}
