import { assetUrl } from "../../lib/asset-url.ts";

export function vehicleGlbUrl(url: string) {
  return assetUrl(url);
}

export function tabletGlbUrl(url: string) {
  const file = url.slice(url.lastIndexOf("/") + 1).split("?")[0];
  return vehicleGlbUrl(`/assets/vehicles/tablet/${file}`);
}
