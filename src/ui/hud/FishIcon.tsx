import { fishAssetId } from "@/game/fishing/fish-look";

export function FishIcon({
  id,
  glow,
  className = "fish-artwork",
}: {
  id?: string | null;
  glow?: string;
  className?: string;
}) {
  return (
    <img
      src={`/assets/fish/${fishAssetId(id)}.webp`}
      alt=""
      width="56"
      height="28"
      className={className}
      style={{ objectFit: "contain", filter: glow ? `drop-shadow(0 1px 2px ${glow})` : undefined }}
    />
  );
}
