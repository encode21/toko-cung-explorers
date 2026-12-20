import type { GarasiItem } from "./store";

const rgbHex = (id: string) => (/^rgb-[0-9a-f]{6}$/.test(id) ? "#" + id.slice(4) : undefined);

/** A saved RGB paint is personal inventory, outside the shared dealer catalog. */
export function rgbPaint(id: string, price: number | undefined) {
  const color = rgbHex(id);
  if (price === undefined || !color) return;
  return { id, name: "RGB " + color.toUpperCase(), color, price };
}

export function bodyPaintColor(paints: GarasiItem[], id: string | null | undefined) {
  if (!id) return;
  return paints.find((paint) => paint.id === id)?.color ?? rgbHex(id);
}

/** Exact preset matches retain the original price and ownership, including stock. */
export function bodyPaintId(paints: GarasiItem[], color: string) {
  const hex = color.toLowerCase();
  return paints.find((paint) => paint.color.toLowerCase() === hex)?.id ?? "rgb-" + hex.slice(1);
}

export function changeChannel(color: string, index: number, value: number) {
  const offset = 1 + index * 2;
  const byte = Math.max(0, Math.min(255, Math.round(value)));
  return color.slice(0, offset) + byte.toString(16).padStart(2, "0") + color.slice(offset + 2);
}

// Work in sRGB bytes so the wheel, numeric fields and saved paint agree.
export function colorToHsv(hex: string) {
  const rgb = parseInt(hex.slice(1), 16);
  const r = rgb >> 16,
    g = (rgb >> 8) & 255,
    b = rgb & 255;
  const peak = Math.max(r, g, b);
  const span = peak - Math.min(r, g, b);
  const sector = !span
    ? 0
    : peak === r
      ? (g - b) / span
      : peak === g
        ? 2 + (b - r) / span
        : 4 + (r - g) / span;
  return { h: (sector * 60 + 360) % 360, s: peak ? span / peak : 0, v: peak / 255 };
}

export function hsvToColor({ h, s, v }: { h: number; s: number; v: number }) {
  function channel(offset: number) {
    const k = (offset + h / 60) % 6;
    const level = v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
    return Math.round(level * 255)
      .toString(16)
      .padStart(2, "0");
  }
  return "#" + channel(5) + channel(3) + channel(1);
}
