declare const __GAME_BUILD_ID__: string;
export const GAME_BUILD_ID = typeof __GAME_BUILD_ID__ === "string" ? __GAME_BUILD_ID__ : "";
export const GAME_VERSION_PATH = "/game-version";

/** A failed health check or a temporary proxy page is not a new release. */
export function watchGameVersion(onVersion: (version: string | null) => void) {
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
      const { version } = await response.json();
      if (!controller.signal.aborted && typeof version === "string" && version)
        onVersion(version === GAME_BUILD_ID ? null : version);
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
