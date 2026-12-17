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
