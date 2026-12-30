import { create } from "zustand";

const options = [
  [null, "Bawaan"],
  ["oguri", "Oguri Cap"],
  ["valeriy", "Valeriy"],
  ["aether", "Aether"],
] as const;
export type LocalAvatar = NonNullable<(typeof options)[number][0]>;

// Only Aether ships with the game. Keep the same allowlist for settings, URLs and storage.
export const localAvatarOptions = options.filter(
  ([id]) => id === null || id === "aether" || import.meta.env?.DEV,
);

function isLocalAvatar(id: string | null): id is LocalAvatar {
  return id !== null && localAvatarOptions.some(([key]) => key === id);
}

const key = "toko-cung-local-avatar";

function initialAvatar(): LocalAvatar | null {
  // Deep links preview one rig. Only a choice in Settings changes the saved preference.
  const query = new URLSearchParams(window.location.search);
  const preview = query.get("karakter");
  if (isLocalAvatar(preview)) return preview;
  if (preview === "bawaan") return null;
  if (query.get("oguri") === "1" && isLocalAvatar("oguri")) return "oguri";
  try {
    const saved = window.localStorage.getItem(key);
    if (isLocalAvatar(saved)) return saved;
  } catch {
    // Storage may be disabled. Live switching still works.
  }
  return null;
}

export const useLocalAvatar = create<LocalAvatar | null>(() =>
  typeof window === "undefined" ? null : initialAvatar(),
);

export function selectLocalAvatar(value: LocalAvatar | null) {
  if (typeof window === "undefined" || (value !== null && !isLocalAvatar(value))) return;
  useLocalAvatar.setState(value, true);
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // This tab keeps the choice in memory.
  }
  const url = new URL(window.location.href);
  if (url.searchParams.has("karakter") || url.searchParams.has("oguri")) {
    url.searchParams.delete("karakter");
    url.searchParams.delete("oguri");
    window.history.replaceState(window.history.state, "", url);
  }
}
