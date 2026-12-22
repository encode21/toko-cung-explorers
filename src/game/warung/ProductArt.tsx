import miInstan from "@/assets/warung-products/mi-instan.webp";
import kopiSachet from "@/assets/warung-products/kopi-sachet.webp";
import tehGelas from "@/assets/warung-products/teh-gelas.webp";
import airMineral from "@/assets/warung-products/air-mineral.webp";
import kerupuk from "@/assets/warung-products/kerupuk.webp";
import telur from "@/assets/warung-products/telur.webp";
import gula from "@/assets/warung-products/gula.webp";
import minyak from "@/assets/warung-products/minyak.webp";
import beras from "@/assets/warung-products/beras.webp";
import sabun from "@/assets/warung-products/sabun.webp";
import esKrim from "@/assets/warung-products/es-krim.webp";
import { useWarung } from "./store";

/** Rendered product pictures for Warungku, built by art/world/warung_products.py. */
const ART: Record<string, string> = {
  "mi-instan": miInstan,
  "kopi-sachet": kopiSachet,
  "teh-gelas": tehGelas,
  "air-mineral": airMineral,
  kerupuk,
  telur,
  gula,
  minyak,
  beras,
  sabun,
  "es-krim": esKrim,
};

export function ProductArt({ id, size = 40 }: { id: string; size?: number }) {
  // Curated real products show their Toko Cung photo instead of a drawn icon.
  const image = useWarung((s) => s.data?.catalog.find((c) => c.id === id)?.image);
  if (image)
    return (
      <img
        className="warung-product-art warung-product-photo"
        src={image}
        width={size}
        height={size}
        alt=""
        loading="lazy"
        decoding="async"
      />
    );
  const art = ART[id];
  if (art)
    return (
      <img
        className="warung-product-art"
        src={art}
        width={size}
        height={size}
        alt=""
        decoding="async"
        draggable={false}
      />
    );
  return (
    <svg
      className="warung-product-art"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="12" y="12" width="40" height="40" rx="8" fill="#e8d3ad" />
    </svg>
  );
}
