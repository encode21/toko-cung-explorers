import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { thumbnailKey, type VehicleAppearance } from "@/game/vehicles/thumbnails";

type ImageProps = ImgHTMLAttributes<HTMLImageElement>;
type Props = ImageProps & { vehicle?: VehicleAppearance | undefined };

const images = new Map<string, string>();
const pending = new Map<string, Promise<string | undefined>>();

function requestImage(key: string, vehicle: VehicleAppearance) {
  const cached = images.get(key);
  if (cached) return Promise.resolve(cached);
  const existing = pending.get(key);
  if (existing) return existing;
  const job = import("@/game/garasi/thumbnail-renderer")
    .then(({ renderThumbnail }) => renderThumbnail(vehicle))
    .then((src) => {
      if (src) {
        images.set(key, src);
        if (images.size > 48) images.delete(images.keys().next().value!);
      }
      return src;
    })
    .catch(() => undefined)
    .finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}

function SavedImage({
  id,
  vehicle,
  image,
}: {
  id: string;
  vehicle: VehicleAppearance;
  image: ImageProps;
}) {
  const ref = useRef<HTMLImageElement>(null);
  // This instance is keyed by appearance. Ignore fresh snapshots with identical values.
  const [appearance] = useState(vehicle);
  const [src, setSrc] = useState(() => images.get(id));
  useEffect(() => {
    if (src || !ref.current) return;
    let live = true;
    // Don't load a garage full of GLBs when only the first few cards are visible.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        void requestImage(id, appearance).then((url) => {
          if (live && url) setSrc(url);
        });
      },
      { rootMargin: "96px" },
    );
    observer.observe(ref.current);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [id, appearance, src]);
  return <img {...image} ref={ref} src={src ?? image.src} />;
}

/** Stock items and unsupported graphics keep the versioned catalogue artwork. */
export function VehicleThumbnail({ vehicle, ...image }: Props) {
  const key = vehicle && thumbnailKey(vehicle);
  return key && vehicle ? (
    <SavedImage key={key} id={key} vehicle={vehicle} image={image} />
  ) : (
    <img {...image} />
  );
}
