import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import vm from "node:vm";
import { travelPhoto, COMMON_PHOTOS } from "../src/ui/hud/travel-photo.ts";
import { snowmanAt } from "../src/game/world/snowmen.ts";

const { outputText } = ts.transpileModule(
  readFileSync(new URL("../src/game/share/christmas-card.ts", import.meta.url), "utf8"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
);
const card = {};
vm.runInNewContext(outputText, { exports: card, require: () => ({ SHARE_URL: "x" }) });
const lines = (...args) => [...card.wrapText((t) => t.length, ...args)];

test("a greeting wraps at words and never runs off the card", () => {
  assert.deepEqual(lines("Selamat Natal untukmu", 14, 2), ["Selamat Natal", "untukmu"]);
  assert.deepEqual(lines("a".repeat(25), 10, 3), ["a".repeat(10), "a".repeat(10), "aaaaa"]);
  const long = lines("satu dua tiga empat lima enam tujuh", 10, 2);
  assert.equal(long.length, 2);
  assert.ok(long[1].endsWith("…") && long.every((l) => l.length <= 10));
});

test("a three-sentence greeting fits the card without being cut", () => {
  // Plus Jakarta Sans at weight 800 averages a little over half its size per letter.
  const at = (px) => (t) => t.length * px * 0.56;
  const text =
    "Selamat Natal untuk keluarga CNG yang merayakan. Semoga damai Natal selalu menyertai. Salam hangat dari Toko Cung World!";
  const { size, lines: fitted } = card.fitGreeting(at, text);
  assert.equal(fitted.length, 3);
  assert.equal([...fitted].join(" "), text);
  assert.ok(size < 42);
  assert.equal(card.fitGreeting(at, card.CARD_MESSAGES[0]).size, 42);
  const longest = "Semoga damai ".repeat(20).slice(0, card.CARD_MESSAGE_MAX).trim();
  assert.ok(![...card.fitGreeting(at, longest).lines].at(-1).endsWith("…"));
});

test("the card is offered from December until Epiphany", () => {
  const on = (m, d) => card.christmasSeason(new Date(2026, m - 1, d));
  assert.ok(on(12, 1) && on(12, 25) && on(1, 6));
  assert.ok(!on(11, 30) && !on(1, 7) && !on(6, 25));
});

test("both snowmen can be found, in the park and inside a gang", () => {
  assert.ok(Math.hypot(snowmanAt()[0] - 104.4, snowmanAt()[2] - 67.6) < 0.01);
  assert.deepEqual(snowmanAt([6000, 0, 3000]), [5983.4, 0, 2993.6]);
});

test("the travel postcard shows the destination and every photo exists", () => {
  assert.match(travelPhoto("gang", "0/gang:1").file, /gang/);
  assert.match(travelPhoto("kota", "0/city").file, /kota/);
  assert.match(travelPhoto("venue", "0/venue/gbk").file, /gbk/);
  assert.match(travelPhoto("venue", "0/venue/kemang").file, /padel/);
  for (const hall of ["cinema", "arcade", "bowling"])
    assert.equal(travelPhoto("venue", "1/hall/" + hall).file, "/assets/travel/" + hall + ".webp");
  assert.match(travelPhoto("showroom", "0/niaga").file, /niaga/);
  assert.match(travelPhoto("showroom", "0/showroom").file, /showroom/);
  // Leaving a venue for the city must not keep the venue's photo.
  assert.match(travelPhoto("kota", "0/venue/gbk").file, /kota/);
  const files = [...COMMON_PHOTOS];
  for (const art of "kota gang warung garasi grosir klub misi showroom bandara mandalika bromo gunung usaha venue".split(
    " ",
  ))
    files.push(travelPhoto(art).file);
  for (const key of "ragunan tennis gbk basketball istora akuatik madya".split(" "))
    files.push(travelPhoto("venue", "0/venue/" + key).file);
  for (const hall of ["cinema", "arcade", "bowling"]) {
    const file = travelPhoto("venue", "1/hall/" + hall).file;
    assert.ok(!COMMON_PHOTOS.includes(file));
    files.push(file);
  }
  files.push(travelPhoto("showroom", "0/niaga").file);
  for (const file of files)
    assert.ok(existsSync(new URL("../public" + file, import.meta.url)), file);
});
