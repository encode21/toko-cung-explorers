/** Server snapshot (App\Services\World\WorldKomoditas). All prices are game Kas. */
export interface KomoditasItem {
  id: string;
  name: string;
  /** Kas per kg to buy; `sell` is what Pak Harjo pays back. */
  price: number;
  sell: number;
  /** Game days until stock spoils. */
  life: number;
  /** Buy price of the last ten game days, oldest first, today last. */
  history: number[];
  news: string | null;
  rumor: string | null;
  /** Player's stock and the Kas paid for it. */
  qty: number;
  cost: number;
  /** When the oldest stock spoils (epoch ms). */
  spoilsAt: number | null;
}
export interface KomoditasSnapshot {
  day: number;
  nextPriceAt: number;
  capital: { limit: number; used: number };
  items: KomoditasItem[];
  kas: { cash: number | null; savings: number };
  spoiled: { name: string; qty: number; cost: number }[];
  trade: { name: string; qty: number; total: number; profit: number | null } | null;
}

/** Most kg the player can buy (limited by money and today's capital) or sell. */
export function maxQty(data: KomoditasSnapshot, item: KomoditasItem, sale: boolean) {
  if (sale) return item.qty;
  const money = Math.min(data.kas.cash ?? data.kas.savings, data.capital.limit - data.capital.used);
  return Math.max(0, Math.floor(money / item.price));
}

/** Real time left as "2 jam 5 mnt" or "7 mnt" (at least a minute). */
export function timeLeft(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  if (!hours) return `${minutes} mnt`;
  return minutes % 60 ? `${hours} jam ${minutes % 60} mnt` : `${hours} jam`;
}

/** SVG polyline points for the price history inside a w x h box with `pad` around it. */
export function chartPoints(history: number[], w: number, h: number, pad: number) {
  const min = Math.min(...history),
    span = Math.max(...history) - min || 1;
  return history.map((price, i): [number, number] => [
    pad + (i / Math.max(1, history.length - 1)) * (w - pad * 2),
    h - pad - ((price - min) / span) * (h - pad * 2),
  ]);
}
