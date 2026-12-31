import { create } from "zustand";
import type { ExplorerAppearance } from "../identity/explorer.ts";
import { sharedAvatarModel } from "../net/avatar-model.ts";

const options = [
  [null, "Bawaan"],
  ["aether", "Aether"],
  ["oguri", "Oguri Cap"],
  ["valeriy", "Valeriy"],
] as const;
export type LocalAvatar = NonNullable<(typeof options)[number][0]>;

// Settings, deep links and local storage share the same allowlist as presence.
export const localAvatarOptions = options.filter(
  ([id]) => id === null || sharedAvatarModel(id) || import.meta.env?.DEV,
);

// The device chooses the model family. Changing gender inside the editor
// switches the two shared rigs without forcing Explorer users into that family.
export function modelForGender(model: LocalAvatar | null, gender?: ExplorerAppearance["gender"]) {
  if (!sharedAvatarModel(model) || !gender) return model;
  return gender === "female" ? "oguri" : "aether";
}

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
