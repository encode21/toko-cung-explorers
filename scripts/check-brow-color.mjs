// Run with node --import tsx scripts/check-brow-color.mjs [output-directory]
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { createServer } from "vite";
import { DEFAULT_BROW_COLOR } from "../src/identity/avatar.ts";

const out = resolve(process.argv[2] || ".cache/brow-color");
const fixture = resolve("tests/fixtures/social-avatar");
const server = await createServer({
  root: fixture,
  configFile: false,
  cacheDir: resolve(".cache/brow-fixture"),
  publicDir: resolve("public"),
  server: { host: "127.0.0.1", watch: null, port: 4343, fs: { allow: [process.cwd()] } },
  plugins: [
    {
      name: "brow-material-check",
      transform(code, id) {
        if (id === fixture + "/hair.ts")
          return (
            code +
            "\nwindow.browFixture = { T, renderer, scene, rig, key, head, asset, base, createExplorerRig, explorerClips, DEFAULT_EXPLORER };"
          );
      },
    },
  ],
});
const dyes = ["#131111", "#e6bf78", "#f8d323", "#ffa18a", "#ffffff", "#285bcb"];
const rows = [
  { hair: "salon-peak", skin: "#f6d7bd", expression: "smile" },
  { hair: "salon-peak", skin: "#8d5a3b", expression: "smile" },
  { hair: "salon-peak", skin: "#8d5a3b", expression: "face-oasis", browColor: "#35231E" },
];

let browser;
try {
  await server.listen();
  await mkdir(out, { recursive: true });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 960 } });
  page.on("pageerror", (e) => console.error(e));
  await page.goto(server.resolvedUrls.local[0] + "hair.html");
  await page.waitForFunction(() => !!window.browFixture);
  const render = async () =>
    page.evaluate(
      ({ dyes, rows }) => {
        const {
          T,
          renderer,
          scene,
          rig,
          key,
          head,
          asset,
          base,
          createExplorerRig,
          explorerClips,
          DEFAULT_EXPLORER,
        } = window.browFixture;
        const rigs = [
          rig,
          ...rows.slice(1).map(() => {
            const extra = createExplorerRig(
              asset.scene,
              explorerClips(asset.animations, base.animations),
            );
            scene.add(extra.scene);
            extra.actions.get("Idle").play();
            extra.mixer.update(0.2);
            return extra;
          }),
        ];
        const stats = [];
        renderer.setScissorTest(false);
        renderer.setClearColor("#dccfc7");
        renderer.clear();
        renderer.setScissorTest(true);
        const w = innerWidth / dyes.length;
        let lens;
        for (const [i, dye] of dyes.entries()) {
          for (const [j, identity] of rows.entries()) {
            const current = rigs[j];
            rigs.forEach((other) => {
              other.scene.visible = current === other;
            });
            current.apply(
              {
                ...DEFAULT_EXPLORER,
                headwear: "none",
                back: "none",
                colors: { ...DEFAULT_EXPLORER.colors, skin: identity.skin, hair: dye },
              },
              false,
              identity,
            );
            current.updateProportions("Idle");
            current.updateHair(0, 0, "HIGH");
            scene.updateMatrixWorld(true);
            if (!lens) {
              const h = head.getWorldScale(new T.Vector3()).x * 0.6;
              lens = new T.OrthographicCamera(-h, h, h, -h, 0.01, 10);
              const mid = head.localToWorld(new T.Vector3(0, 0.16, 0));
              const rot = head.getWorldQuaternion(new T.Quaternion());
              lens.quaternion.copy(rot);
              lens.position.copy(mid).add(new T.Vector3(0, 0, 4).applyQuaternion(rot));
              key.position.copy(mid).add(new T.Vector3(1.6, 3, 4).applyQuaternion(rot));
            }
            const x = i * w,
              y = (rows.length - j - 1) * w;
            renderer.setViewport(x, y, w, w);
            renderer.setScissor(x, y, w, w);
            const saved = new Map();
            current.scene.traverseVisible((mesh) => {
              if (!mesh.isMesh || !mesh.material.userData.brow) return;
              saved.set(mesh, mesh.material);
              mesh.material = current.materials.get(
                asset.scene.getObjectByName(mesh.name).material.name,
              );
            });
            renderer.render(scene, lens);
            const sharedCalls = renderer.info.render.calls;
            saved.forEach((mat, mesh) => {
              mesh.material = mat;
            });
            renderer.clear();
            renderer.render(scene, lens);
            stats.push({
              row: j,
              dye,
              skin: identity.skin,
              brows: Array.from(
                saved.values(),
                (mat) => "#" + mat.color.getHexString().toUpperCase(),
              ),
              sharedCalls,
              calls: renderer.info.render.calls,
            });
          }
        }
        return { stats, image: renderer.domElement.toDataURL("image/png").split(",")[1] };
      },
      { dyes, rows },
    );
  const { stats, image } = await render();
  for (const cell of stats) {
    assert.equal(cell.calls, cell.sharedCalls);
    assert.ok(cell.brows.length);
    for (const value of cell.brows)
      assert.equal(value, rows[cell.row].browColor ?? DEFAULT_BROW_COLOR);
  }
  await page.reload();
  await page.waitForFunction(() => !!window.browFixture);
  const again = await render();
  assert.deepEqual(again.stats, stats);
  // Both arches lie inside this rectangle in each fixed 320 px cell.
  const area = { left: 95, top: 157, width: 130, height: 17 };
  const samples = new Map();
  for (const frame of [image, again.image]) {
    const png = sharp(Buffer.from(frame, "base64"));
    for (const cell of stats) {
      const roi = await png
        .clone()
        .extract({
          ...area,
          left: area.left + 320 * dyes.indexOf(cell.dye),
          top: area.top + 320 * cell.row,
        })
        .removeAlpha()
        .raw()
        .toBuffer();
      if (!samples.has(cell.row)) samples.set(cell.row, roi);
      const baseline = samples.get(cell.row);
      const delta = roi.reduce((max, v, k) => Math.max(max, Math.abs(v - baseline[k])), 0);
      cell.maxRgbDelta = Math.max(cell.maxRgbDelta ?? 0, delta);
      assert.equal(delta, 0, "Visible brow pixels changed at row " + cell.row + " " + cell.dye);
    }
  }
  await writeFile(out + "/Alis.png", Buffer.from(image, "base64"));
  await writeFile(out + "/data.json", JSON.stringify({ rows, stats, area, reload: true }, null, 2));
  console.log("Brow material and draw-call checks passed in", stats.length, "cells, twice.");
} finally {
  await browser?.close();
  await server.close();
}
