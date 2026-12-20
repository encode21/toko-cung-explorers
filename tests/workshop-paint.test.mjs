import assert from "node:assert/strict";
import test from "node:test";
import {
  bodyPaintColor,
  bodyPaintId,
  changeChannel,
  colorToHsv,
  hsvToColor,
  rgbPaint,
} from "../src/game/garasi/paint.ts";

const paints = [
  { id: "stock", color: "#a10000", price: 0 },
  { id: "putih", color: "#ffffff", price: 15000 },
  { id: "hitam-doff", color: "#23262a", price: 25000 },
];

test("the RGB picker keeps the price and ownership of an exact preset match", () => {
  for (const { id, color } of paints) {
    assert.equal(bodyPaintId(paints, color.toUpperCase()), id);
    assert.equal(bodyPaintColor(paints, id), color);
  }
});

test("custom paint IDs round trip from workshop to garage outside the shared catalog", () => {
  const id = bodyPaintId(paints, "#01A4BC");
  assert.equal(id, "rgb-01a4bc");
  assert.equal(rgbPaint(id, 19000).price, 19000);
  assert.equal(rgbPaint(id, 19000).color, "#01a4bc");
  assert.equal(bodyPaintColor(paints, id), "#01a4bc");
  assert.equal(rgbPaint(id, undefined), undefined);
  for (const invalid of [null, "", "rgb-000", "rgb-ff00gg", "rgb-FFEE00", "rgb-ffffffff"]) {
    assert.equal(bodyPaintColor(paints, invalid), undefined);
  }
});

test("RGB input edits a single byte and stays within 0–255", () => {
  assert.equal(changeChannel("#aabbcc", 0, 2), "#02bbcc");
  assert.equal(changeChannel("#aabbcc", 1, -1), "#aa00cc");
  assert.equal(changeChannel("#aabbcc", 2, 256), "#aabbff");
});

test("the wheel preserves exact sRGB values including black, gray and preset prices", () => {
  const colors = [
    "#000000",
    "#808080",
    "#ffffff",
    "#12a4be",
    "#ff0080",
    ...paints.map((p) => p.color),
  ];
  for (const hex of colors) {
    const picked = hsvToColor(colorToHsv(hex));
    assert.equal(picked, hex.toLowerCase());
    assert.equal(bodyPaintId(paints, picked), bodyPaintId(paints, hex));
  }
  assert.equal(hsvToColor({ h: 120, s: 1, v: 1 }), "#00ff00");
  assert.equal(hsvToColor({ h: 240, s: 1, v: 0.5 }), "#000080");
});
