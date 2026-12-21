import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import test from "node:test";
import { createServer, loadConfigFromFile } from "vite";

test("opening Ci Lia's dialog after startup uses the renderer's React instance", async (t) => {
  const { config } = await loadConfigFromFile({ command: "serve", mode: "development" });
  const cacheDir = await mkdtemp(process.cwd() + "/node_modules/.vite-dialog-");
  t.after(() => rm(cacheDir, { recursive: true, force: true }));
  const server = await createServer({
    configFile: false,
    cacheDir,
    resolve: config.resolve,
    server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { ...config.optimizeDeps, entries: [], holdUntilCrawlEnd: false },
  });
  try {
    // Load the renderer first. A later optimization pass can give Radix a different ?v= URL.
    const client = server.environments.client;
    async function reactUrl(dep) {
      const resolved = await client.pluginContainer.resolveId(dep);
      const result = await client.transformRequest(resolved.id.slice(process.cwd().length));
      const url = result.code.match(/"([^"]+\/react\.js\?v=[^"]+)"/)?.[1];
      assert.ok(url, `Missing React import in ${dep}`);
      return url;
    }
    const renderer = await reactUrl("react-dom/client");
    assert.equal(await reactUrl("@radix-ui/react-dialog"), renderer);
    assert.equal(await reactUrl("lucide-react"), renderer);
  } finally {
    await server.close();
  }
});
