// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv, type Plugin } from "vite";
import glbBaseline from "./scripts/vehicle-glb-baseline.json";
import { parseReleaseHistory } from "./src/lib/game-release-history";

/** Server-only keys (TOKO_CUNG_API_URL, WORLD_ORIGIN, …) live in `.env` but are not `VITE_*`.
 *  Vite only exposes `VITE_*` to the client; without this, `process.env` on serverFns never
 *  sees `.env` and a stale shell export (e.g. old LAN IP) silently wins → login timeouts. */
function serverEnvFromDotenv(): Plugin {
  return {
    name: "tokocung-server-env",
    config(_, { mode }) {
      const env = loadEnv(mode, process.cwd(), "");
      for (const [key, value] of Object.entries(env)) {
        if (key.startsWith("VITE_")) continue;
        process.env[key] = value;
      }
    },
  };
}

// Keep the original URLs of previously shipped GLBs so returning players reuse their cache.
function vehicleRevisions(
  groups: string[],
  pattern: RegExp,
  baseline: Record<string, string> = {},
) {
  const revisions: Record<string, string> = {};
  for (const group of groups) {
    const dir = `/assets/vehicles/${group}/`;
    for (const file of readdirSync("public" + dir)) {
      if (!pattern.test(file)) continue;
      const path = dir + file;
      const revision = createHash("sha256")
        .update(readFileSync("public" + path))
        .digest("hex")
        .slice(0, 12);
      if (baseline[path] !== revision) revisions[path] = revision;
    }
  }
  return revisions;
}

export default defineConfig({
  vite: {
    plugins: [serverEnvFromDotenv()],
    // Build output and browser-check pages are not part of the game. Their changes reload open tabs.
    server: { watch: { ignored: ["**/.output/**", "**/tests/fixtures/**"] } },
    // Prebundle the dialogue with the renderer so a late import cannot load a second React URL.
    optimizeDeps: { include: ["@radix-ui/react-dialog", "lucide-react"] },
    define: {
      // Shared by the browser and SSR builds, stable across restarts of the same image.
      __GAME_BUILD_ID__: JSON.stringify(randomUUID()),
      __GAME_RELEASE_HISTORY__: JSON.stringify(
        parseReleaseHistory(readFileSync("docs/catatan-rilis.md", "utf8")),
      ),
      __VEHICLE_THUMBNAIL_REVISIONS__: JSON.stringify(
        vehicleRevisions(["dealer", "fleet", "garage", "showroom"], /\.(webp|png)$/),
      ),
      __VEHICLE_GLB_REVISIONS__: JSON.stringify(
        vehicleRevisions(
          ["fleet", "garage", "showroom", "motorcycles", "rims", "brakes", "tablet"],
          /\.glb$/,
          glbBaseline,
        ),
      ),
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
