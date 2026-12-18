import bed from "@/assets/home-decor/bed.webp";
import wardrobe from "@/assets/home-decor/wardrobe.webp";
import sofa from "@/assets/home-decor/sofa.webp";
import tv from "@/assets/home-decor/tv.webp";
import computer from "@/assets/home-decor/computer.webp";
import lounge from "@/assets/home-decor/lounge.webp";
import bench from "@/assets/home-decor/bench.webp";
import table from "@/assets/home-decor/table.webp";
import bookcase from "@/assets/home-decor/bookcase.webp";
import coffee from "@/assets/home-decor/coffee.webp";
import nightstand from "@/assets/home-decor/nightstand.webp";
import palm from "@/assets/home-decor/palm.webp";
import vase from "@/assets/home-decor/vase.webp";
import lamp from "@/assets/home-decor/lamp.webp";
import stereo from "@/assets/home-decor/stereo.webp";
import fridge from "@/assets/home-decor/fridge.webp";
import fan from "@/assets/home-decor/fan.webp";
import towel from "@/assets/home-decor/towel.webp";
import sink from "@/assets/home-decor/sink.webp";
import painting from "@/assets/home-decor/painting.webp";

// Offline renders of the room meshes, generated with scripts/render-home-decor.mjs.
const previews: Readonly<Record<string, string>> = {
  bed,
  wardrobe,
  sofa,
  tv,
  computer,
  lounge,
  bench,
  table,
  bookcase,
  coffee,
  nightstand,
  palm,
  vase,
  lamp,
  stereo,
  fridge,
  fan,
  towel,
  sink,
  painting,
};

export function DecorPreview({ itemId }: { itemId: string }) {
  const src = previews[itemId];
  return src ? (
    <img
      className="home-decor-preview"
      src={src}
      width={192}
      height={192}
      alt=""
      draggable={false}
    />
  ) : null;
}
