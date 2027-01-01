import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, cpSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { RolldownMagicString } from "rolldown";
import { parseSync, Visitor, type Plugin } from "vite";
import { assetUrl } from "../src/lib/asset-url.ts";

type Revisions = Record<string, string>;
const digest = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex").slice(0, 12);

export function publicRevisions(dir: string, baseline: Revisions = {}) {
  const revisions: Revisions = {};
  for (const file of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const path = join(file.parentPath, file.name);
    const url = "/" + relative(dir, path).split(sep).join("/");
    if (url.includes("/.")) continue;
    const rev = digest(readFileSync(path));
    // Preserve the original cache key of unchanged, previously shipped vehicle models.
    if (baseline[url] !== rev) revisions[url] = rev;
  }
  return revisions;
}

// Rewrite complete URLs, never partial names, external URLs or import specifiers.
// Only computed paths need the runtime lookup. Static paths are resolved at build time.
export function versionReferences(code: string, id: string, revisions: Revisions) {
  const source = new RolldownMagicString(code);
  const wrapped = new Set<number>();
  function wrap(start: number, end: number) {
    if (wrapped.has(start)) return;
    wrapped.add(start);
    source.appendLeft(start, "__gameAssetUrl(");
    source.appendLeft(end, ")");
  }
  function literal(start: number, end: number, value: string) {
    if (!value.startsWith("/") || wrapped.has(start)) return;
    const versioned = assetUrl(value, revisions);
    if (versioned !== value) source.overwrite(start + 1, end - 1, versioned);
  }
  const program = parseSync(id, code).program;
  new Visitor({
    Literal(node) {
      if (typeof node.value === "string") literal(node.start, node.end, node.value);
    },
    TemplateLiteral(node) {
      const prefix = node.quasis[0]!.value.raw;
      if (!node.expressions.length) literal(node.start, node.end, prefix);
      else if (prefix.startsWith("/") || node.quasis.at(-1)!.value.raw.endsWith(".glb"))
        wrap(node.start, node.end);
    },
    BinaryExpression(node) {
      if (
        node.operator === "+" &&
        /^["'`]\/(assets|models|ads)\//.test(code.slice(node.start, node.start + 12))
      )
        wrap(node.start, node.end);
    },
  }).visit(program);
  if (wrapped.size)
    source.prepend('import { assetUrl as __gameAssetUrl } from "@/lib/asset-url";\n');
  if (!source.hasChanged()) return;
  return {
    code: source.toString(),
    map: source.generateMap({ hires: true, source: id }).toString(),
  };
}

export function publicAssets(dir: string, baseline: Revisions): Plugin {
  const root = resolve(dir);
  const revisions = publicRevisions(root, baseline);
  // Troika appends filenames in its worker, so its base directory needs a content key.
  const fonts = "/assets/fonts/noto";
  const fontFiles = Object.entries(revisions)
    .filter(([url]) => url.startsWith(fonts + "/"))
    .sort();
  const fontPath = fonts + "-" + digest(JSON.stringify(fontFiles));
  const publicText = new Map<string, string>();
  for (const file of ["site.webmanifest", "world-push-sw.js"]) {
    const text = readFileSync(join(root, file), "utf8").replace(
      /"([^"]+)"/g,
      (_, url) => '"' + assetUrl(url, revisions) + '"',
    );
    publicText.set("/" + file, text);
    revisions["/" + file] = digest(text);
  }
  const withFonts = (code: string) => code.replaceAll('"' + fonts + '"', '"' + fontPath + '"');
  return {
    name: "game-public-assets",
    enforce: "pre",
    config: () => ({ define: { __PUBLIC_ASSET_REVISIONS__: JSON.stringify(revisions) } }),
    transform(code, id) {
      const file = id.split("?", 1)[0]!;
      if (!file.includes("/src/") || file.includes("/node_modules/")) return;
      if (file.endsWith(".css")) {
        return code.replace(
          /url\((["']?)(\/[^)'"]+)\1\)/g,
          (_, q, url) => `url(${q}${assetUrl(url, revisions)}${q})`,
        );
      }
      if (!/\.[jt]sx?$/.test(file) || !/["'`]\/[\w-]/.test(code)) return;
      const input = withFonts(code);
      return versionReferences(input, file, revisions) ?? (input !== code ? input : undefined);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split("?")[0] ?? "";
        if (url.startsWith(fontPath + "/")) req.url = req.url!.replace(fontPath, fonts);
        if (!publicText.has(url)) return next();
        res.setHeader(
          "Content-Type",
          url.endsWith(".js") ? "text/javascript" : "application/manifest+json",
        );
        res.end(publicText.get(url));
      });
      let timer: ReturnType<typeof setTimeout>;
      server.watcher.on("all", (_event, path) => {
        if (!path.startsWith(root + sep)) return;
        clearTimeout(timer);
        timer = setTimeout(() => void server.restart(), 150);
      });
    },
    writeBundle({ dir: out }) {
      if (!out || this.environment.name !== "client") return;
      for (const [url, text] of publicText) writeFileSync(join(out, url), text);
      cpSync(join(root, fonts), join(out, fontPath), { recursive: true });
    },
  };
}
