declare const __PUBLIC_ASSET_REVISIONS__: Record<string, string>;

/** Standalone tools read original filenames. Vite supplies the same revisions to SSR and browsers. */
export function assetUrl(
  url: string,
  revisions = typeof __PUBLIC_ASSET_REVISIONS__ === "undefined"
    ? undefined
    : __PUBLIC_ASSET_REVISIONS__,
) {
  if (!revisions || !url.startsWith("/")) return url;
  const rev = revisions[url.split(/[?#]/, 1)[0]!];
  if (!rev) return url;
  const fragment = url.indexOf("#");
  const base = fragment < 0 ? url : url.slice(0, fragment);
  const hash = fragment < 0 ? "" : url.slice(fragment);
  if (/[?&]rev=/.test(base)) return base.replace(/([?&]rev=)[^&]*/, `$1${rev}`) + hash;
  return base + (base.includes("?") ? "&" : "?") + "rev=" + rev + hash;
}
