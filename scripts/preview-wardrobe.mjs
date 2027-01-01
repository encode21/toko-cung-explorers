// Local fitting room. No routes, persisted profiles or payment APIs from the game.
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

const root = fileURLToPath(new URL("../", import.meta.url));
const fixture = root + "tests/fixtures/";
const server = await createServer({
  configFile: false,
  root: fixture + "wardrobe-preview",
  cacheDir: root + "node_modules/.vite/wardrobe-preview",
  publicDir: root + "public",
  envDir: false,
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://example.supabase.co"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("preview"),
  },
  plugins: [react()],
  resolve: {
    alias: [
      { find: "@tanstack/react-start", replacement: fixture + "hud/server-fn.ts" },
      { find: "@/services/world/client", replacement: fixture + "hud/client.ts" },
      { find: "@/game/core/api.functions", replacement: fixture + "hud/core-api.ts" },
      { find: "@", replacement: root + "src" },
    ],
    dedupe: ["react", "react-dom", "three"],
  },
  server: {
    host: "127.0.0.1",
    port: 4286,
    fs: { allow: [root] },
    headers: {
      "Content-Security-Policy":
        "default-src 'self'; connect-src 'self' ws://127.0.0.1:* blob: data:; img-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'",
    },
  },
});
await server.listen();
console.log("Ruang pas Toko Cung World · Pratinjau lokal");
server.printUrls();
server.bindCLIShortcuts({ print: true });
