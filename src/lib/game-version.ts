declare const __GAME_BUILD_ID__: string;
export const GAME_BUILD_ID = typeof __GAME_BUILD_ID__ === "string" ? __GAME_BUILD_ID__ : "";
export const GAME_VERSION_PATH = "/game-version";

export type GameNote = { kind: "new" | "fix" | "info"; text: string };
export const gameNoteLabels = { new: "Baru", fix: "Perbaikan", info: "Info" };
export type GameUpdate = { version: string; notes: GameNote[] };

function isGameNote(note: unknown): note is GameNote {
  return (
    !!note &&
    typeof note === "object" &&
    "kind" in note &&
    (note.kind === "new" || note.kind === "fix" || note.kind === "info") &&
    "text" in note &&
    typeof note.text === "string" &&
    note.text.trim().length > 0
  );
}

/** A failed health check or a temporary proxy page is not a new release. */
export function watchGameVersion(onVersion: (update: GameUpdate | null) => void) {
  let pending: AbortController | undefined;
  async function check() {
    if (document.hidden || pending) return;
    const controller = new AbortController();
    pending = controller;
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(GAME_VERSION_PATH, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) return;
      const { version, notes } = await response.json();
      if (!controller.signal.aborted && typeof version === "string" && version)
        onVersion(
          version === GAME_BUILD_ID
            ? null
            : {
                version,
                notes: Array.isArray(notes) ? notes.filter(isGameNote) : [],
              },
        );
    } catch {
      // Keep the current session running and retry on the next check.
    } finally {
      clearTimeout(timeout);
      pending = undefined;
    }
  }
  void check();
  const timer = window.setInterval(check, 60_000);
  document.addEventListener("visibilitychange", check);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
    pending?.abort();
  };
}

/** A release deletes the files an open tab still wants. Load the new version, once per release. */
export function reloadWhenOutdated() {
  return watchGameVersion((update) => {
    if (!update) return;
    try {
      if (sessionStorage.getItem("world-reloaded-for") === update.version) return;
      sessionStorage.setItem("world-reloaded-for", update.version);
    } catch {
      return; // Without a memory this could reload forever. The button still works.
    }
    location.reload();
  });
}
