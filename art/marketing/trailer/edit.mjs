// Lays titles and game effects over the recorded shots, then encodes with the score.
// node edit.mjs <framesDir> <out.mp4> [--sheet] [--vertical]  (--sheet renders one frame per beat pair)
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join, resolve } from "node:path";
const here = fileURLToPath(new URL(".", import.meta.url));
const [frames, out, ...flags] = process.argv.slice(2);
const sheet = flags.includes("--sheet"),
  tall = flags.includes("--vertical");
const work = mkdtempSync(join(tmpdir(), "trailer-"));
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--allow-file-access-from-files"],
});
const open = async () => {
  const page = await browser.newPage({
    viewport: tall ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 },
  });
  page.on("pageerror", (e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
  await page.addInitScript(
    ([f, a, t]) => {
      window.FRAMES = f;
      window.ART = a;
      window.TALL = t;
    },
    [
      pathToFileURL(resolve(frames)).href,
      pathToFileURL(resolve(here, "../../../public/og-image.jpg")).href,
      tall,
    ],
  );
  await page.goto(pathToFileURL(here + "edit.html").href);
  return page;
};
try {
  const first = await open();
  const { CUTS, BAR, TOTAL } = await first.evaluate(() => window.TIMELINE);
  let at = 1; // Self-check: cuts are contiguous and every frame they need was recorded.
  for (const [bar, bars, shot, offset] of CUTS) {
    if (bar !== at) throw new Error(`Gap before ${shot}: ${at} != ${bar}`);
    at = bar + bars;
    const last = `${frames}/${shot}/${String(bars * BAR + offset - 1).padStart(4, "0")}.jpg`;
    if (!existsSync(last)) throw new Error("Missing " + last);
  }
  const list = Array.from({ length: TOTAL }, (_, i) => i).filter((i) => !sheet || i % 28 === 18);
  const names = new Map(list.map((f, i) => [f, i]));
  const queue = [...list];
  await Promise.all(
    [first, ...(await Promise.all([1, 2, 3, 4].map(open)))].map(async (page) => {
      while (queue.length) {
        const f = queue.shift();
        await page.evaluate((n) => window.render(n), f);
        await page.screenshot({
          path: `${work}/${String(names.get(f)).padStart(5, "0")}.jpg`,
          type: "jpeg",
          quality: 94,
        });
      }
    }),
  );
  const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a], { stdio: "inherit" });
  if (sheet)
    ff(
      "-i",
      `${work}/%05d.jpg`,
      "-vf",
      tall ? "scale=216:-1,tile=16x5" : "scale=384:-1,tile=8x10",
      "-frames:v",
      "1",
      out,
    );
  else {
    execFileSync("python3", [here + "music.py", work + "/score.wav"], { stdio: "inherit" });
    ff(
      "-framerate",
      "30",
      "-i",
      `${work}/%05d.jpg`,
      "-i",
      work + "/score.wav",
      "-af",
      "loudnorm=I=-15:TP=-2:LRA=9,aresample=192000,alimiter=limit=0.7:level=0",
      "-ar",
      "48000",
      "-vf",
      "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "23",
      "-c:a",
      "aac",
      "-b:a",
      "256k",
      "-shortest",
      "-movflags",
      "+faststart",
      out,
    );
  }
} finally {
  await browser.close();
  rmSync(work, { recursive: true });
}
