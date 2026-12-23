import { create } from "zustand";
import { worldRequest } from "@/services/world/client";

interface IntroState {
  accountId: string | null;
  seenAt: string | null;
  pending: boolean;
}
// The intro video is gone, but the server still requires intro_seen_at before the prolog
// can advance, so every account without it is marked as seen automatically.
export const useIntro = create<IntroState>(() => ({
  accountId: null,
  seenAt: null,
  pending: false,
}));
export function hydrateIntro(id: string, seenAt: string | null) {
  const old = useIntro.getState();
  // An older /me response must not undo a completion acknowledged in this tab.
  seenAt ??= old.accountId === id ? old.seenAt : null;
  useIntro.setState({ accountId: id, seenAt, pending: !seenAt });
}
export function clearIntro() {
  useIntro.setState({ accountId: null, seenAt: null, pending: false });
}
const requests = new Map<string, Promise<void>>();
export function retryIntroCompletion(): Promise<void> {
  const { accountId, pending } = useIntro.getState();
  if (!accountId || !pending) return Promise.resolve();
  if (requests.has(accountId)) return requests.get(accountId)!;
  const request = worldRequest<{ introSeenAt: string }>("intro-complete")
    .then(({ introSeenAt }) => {
      if (useIntro.getState().accountId === accountId)
        useIntro.setState({ seenAt: introSeenAt, pending: false });
    })
    .catch(() => {
      /* Retry while this account is active; never block entry. */
    })
    .finally(() => {
      requests.delete(accountId);
    });
  requests.set(accountId, request);
  return request;
}
