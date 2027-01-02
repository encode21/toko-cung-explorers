import { create } from "zustand";
import type { ExplorerAppearance } from "../identity/explorer.ts";
import { sharedAvatarModel } from "../net/avatar-model.ts";

const options = [
  ["aether", "Aether"],
  ["oguri", "Oguri Cap"],
  ["valeriy", "Valeriy"],
] as const;
export type LocalAvatar = NonNullable<(typeof options)[number][0]>;

// Settings, deep links and local storage share the same allowlist as presence.
export const localAvatarOptions = options.filter(
  ([id]) => sharedAvatarModel(id) || import.meta.env?.DEV,
);

// Product thumbnails and the fitting room must always use the same public
// model, including sessions with a development override or no local choice.
export function wardrobeModel(gender: ExplorerAppearance["gender"]) {
  return gender === "female" ? "oguri" : "aether";
}

// Changing gender in the editor switches the two shared models.
export function modelForGender(model: LocalAvatar | null, gender?: ExplorerAppearance["gender"]) {
  if (!sharedAvatarModel(model) || !gender) return model;
  return wardrobeModel(gender);
}

function isLocalAvatar(id: string | null): id is LocalAvatar {
  return id !== null && localAvatarOptions.some(([key]) => key === id);
}

const key = "toko-cung-local-avatar";

let followProfile = false;

function initialAvatar(): LocalAvatar | null {
  // Deep links preview one rig. Only a choice in Settings changes the saved preference.
  const query = new URLSearchParams(window.location.search);
  const preview = query.get("karakter");
  if (isLocalAvatar(preview)) return preview;
  if (query.get("oguri") === "1" && isLocalAvatar("oguri")) return "oguri";
  try {
    const saved = window.localStorage.getItem(key);
    if (isLocalAvatar(saved)) return saved;
  } catch {
    // Storage may be disabled. Live switching still works.
  }
  followProfile = true;
  return "aether";
}

export const useLocalAvatar = create<LocalAvatar | null>(() =>
  typeof window === "undefined" ? null : initialAvatar(),
);

// A fresh device follows the saved profile. An explicit device choice or
// preview URL has priority. Retired Explorer preferences fall back to the profile.
export function syncDefaultAvatar(gender?: ExplorerAppearance["gender"]) {
  if (followProfile) useLocalAvatar.setState(gender === "female" ? "oguri" : "aether", true);
}

export function selectLocalAvatar(value: LocalAvatar | null) {
  if (typeof window === "undefined" || (value !== null && !isLocalAvatar(value))) return;
  followProfile = value === null;
  useLocalAvatar.setState(value ?? "aether", true);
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
