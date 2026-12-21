import { bodyPartsFor } from "../vehicles/tuning.ts";
import type { GarasiSnapshot } from "./store";

/** The same bit can denote a different part on another model. Fitted legacy parts
 * count as owned, even before the first removal records them in the garage. */
export function bodyKitQuote(
  model: string,
  applied: number,
  choice: number,
  garage: GarasiSnapshot | null,
) {
  const parts = bodyPartsFor(model).map((part) => {
    const id = model + ":" + part.bit;
    const owned =
      !!(applied & part.bit) ||
      garage?.garasi.owned.some((item) => item.kind === "bodykit" && item.itemId === id);
    const price = garage?.catalog.bodyKitPrices?.[id];
    return {
      ...part,
      price: owned ? 0 : price && Number.isSafeInteger(price) && price > 0 ? price : null,
    };
  });
  let fee = 0;
  for (const part of parts) {
    if (!(choice & part.bit)) continue;
    if (part.price === null) return { parts, fee: null };
    fee += part.price;
  }
  return { parts, fee };
}
