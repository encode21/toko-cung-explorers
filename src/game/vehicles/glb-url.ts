declare const __VEHICLE_GLB_REVISIONS__: Record<string, string>;

/** Keep the same cache key across builds until this GLB's bytes change. */
export function vehicleGlbUrl(url: string) {
  if (typeof __VEHICLE_GLB_REVISIONS__ === "undefined") return url;
  const rev = __VEHICLE_GLB_REVISIONS__[url.split("?", 1)[0]!];
  return rev ? url + (url.includes("?") ? "&" : "?") + "rev=" + rev : url;
}
