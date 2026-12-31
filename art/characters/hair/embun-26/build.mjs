/** Rebuild the original Embun 2.6 specimen. Never replace the active game GLB. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values: options } = parseArgs({
  options: { check: { type: "boolean" }, render: { type: "boolean" } },
});
const src = fileURLToPath(new URL(".", import.meta.url));
const base = resolve(src, "../../../../public/assets/characters/aether-v1.glb");
const out = mkdtempSync(join(tmpdir(), "embun-26-"));
console.log("Folder hasil", out);
const blender =
  process.env.BLENDER ||
  (process.platform === "darwin" ? "/Applications/Blender.app/Contents/MacOS/Blender" : "blender");
const cage = join(out, "cage26.json");
const sculpt = join(out, "Pahat26.blend");
const glb = "Aether-Embun26.glb";
const project = "Aether-Embun26.blend";
const env = {
  ...process.env,
  BLENDER: blender,
  EMBUN_QA: cage,
  EMBUN_SAVE_CAGE: sculpt,
};

function runBlender(script, ...args) {
  execFileSync(
    blender,
    [
      "-b",
      "-t",
      "4",
      "--factory-startup",
      "--disable-autoexec",
      "--python-exit-code",
      "1",
      "--python",
      join(src, script),
      "--",
      ...args,
    ],
    { cwd: out, stdio: "inherit" },
  );
}
function qa(script, file, ...args) {
  const report = execFileSync(process.execPath, [join(src, "qa", script), ...args], { cwd: out });
  writeFileSync(join(out, file), report);
}
function digest(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

// The source mesh shares a primitive with the irises. Before fitting other revisions
// of Aether, reevaluate the face split and the rig in write-glb.mjs.
const aether = digest(base);
assert.equal(
  aether,
  "6af1fa90fa8cbe24aa1410d805f120c9911db2e83c00f58abcf8020ad2fc0147",
  "Periksa kembali Object_8 dan rig Aether sebelum memakai model ini.",
);
execFileSync(process.execPath, [join(src, "embun26.mjs"), base, glb], {
  cwd: out,
  env,
  stdio: "inherit",
});
const hashes = {
  "aether-v1.glb": aether,
  [glb]: digest(join(out, glb)),
  "Atlas.png": digest(join(out, "Atlas.png")),
  "Embun26.svg": digest(join(out, "Embun26.svg")),
};
writeFileSync(join(out, "sha256.json"), JSON.stringify(hashes, null, 2) + "\n");
if (options.check) {
  assert.equal(
    hashes["Embun26.svg"],
    "c94e50b01f1a729bc6c6001cae2121d0c4b4056dc2aff942469744609a6b9976",
  );
  assert.equal(
    hashes["Atlas.png"],
    "85d8391c8ca4f0944e3d14872c7a5b718fea3794a95e4cfe408f405192c1678b",
  );
  assert.equal(hashes[glb], "53f41af168cbba5629bb97066027aa1098e431c0d0bb5fa0b44c94711f512f50");
  console.log("GLB, SVG dan atlas sesuai acuan Embun 2.6");
}
qa("helai.mjs", "helai.json", cage);
qa("motion.mjs", "gerak.json", glb, cage);
qa("coverage.mjs", "cakupan.txt", glb, "--dense");
runBlender("studio.py", glb, project, "--cage", sculpt, ...(options.render ? ["--render"] : []));
runBlender("studio.py", glb, "Uji-GLB.blend");
runBlender("verify_keys.py", "Uji-GLB.blend", project);
console.log("Proyek dan pengujian selesai di", out);
