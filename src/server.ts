import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { GAME_BUILD_ID, GAME_VERSION_PATH } from "./lib/game-version";
import releaseNotes from "./lib/game-release-notes.json";
import type { ReleaseDay } from "./lib/game-release-history";

declare const __GAME_RELEASE_HISTORY__: ReleaseDay[];

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  const captured = consumeLastCapturedError();
  // Abort/cancel request → jangan tampilkan halaman error palsu ke user.
  if (isAbortError(captured)) {
    return new Response(null, { status: 499 });
  }

  console.error(captured ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: unknown; message?: unknown; code?: unknown };
  const message = typeof err.message === "string" ? err.message.toLowerCase() : "";
  return (
    err.name === "AbortError" ||
    err.code === "ECONNRESET" ||
    message === "aborted" ||
    message.includes("request aborted") ||
    message.includes("aborted")
  );
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);
      if (request.method === "GET" && url.pathname === GAME_VERSION_PATH) {
        // The minute-by-minute version check only needs the current highlights.
        const history =
          url.searchParams.get("history") === "1" ? __GAME_RELEASE_HISTORY__ : undefined;
        return Response.json(
          { version: GAME_BUILD_ID, notes: releaseNotes, history },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      // Client navigasi/HMR sering membatalkan request mid-stream — bukan crash app.
      if (isAbortError(error) || request.signal.aborted) {
        return new Response(null, { status: 499 });
      }
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
