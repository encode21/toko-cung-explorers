import { normalizeAvatar } from "@/identity/avatar";
import { worldRequest } from "@/services/world/client";
import type { PlayerProfile } from "@/identity/profile-store";
import { useNet, type RosterEntry } from "./net-store";
/** Edits are broadcast, so a known profile is only re-read this often in case one was missed. */
const PROFILE_FRESH_MS = 5 * 60_000;
const pending = new Map<string, { promise: Promise<void>; dirty: boolean }>();
/** Coalesce a burst into one in-flight read plus one latest read, never an unbounded promise queue. */
export function refreshRemoteProfile(connection: string) {
  const existing = pending.get(connection);
  if (existing) {
    existing.dirty = true;
    return existing.promise;
  }
  const room = useNet.getState().room;
  const entry = { promise: Promise.resolve(), dirty: false };
  const task = async () => {
    do {
      entry.dirty = false;
      if (room !== useNet.getState().room) return;
      try {
        const profile = await worldRequest<PlayerProfile>("connection-profile", {
          id: connection,
          channel: room,
        });
        const state = useNet.getState();
        if (room !== state.room || !state.roster.some((p) => p.id === connection)) return;
        useNet.setState({
          roster: state.roster.map((p) =>
            p.id !== connection
              ? p
              : {
                  ...p,
                  userId: profile.id,
                  name: profile.displayName,
                  role: profile.role,
                  avatar: normalizeAvatar(profile.avatar),
                  character: profile.equippedCharacter,
                  profileRevision: profile.updatedAt,
                  profileAt: Date.now(),
                  adventureBadge: profile.adventureBadge ?? null,
                  level: profile.level ?? 1,
                  title: profile.title ?? "Pendatang",
                },
          ),
        });
      } catch {
        // Failed reads don't grant roles, and a retry burst must not hammer an unavailable server.
        return;
      }
    } while (entry.dirty);
  };
  pending.set(connection, entry);
  entry.promise = task().finally(() => {
    if (pending.get(connection) === entry) pending.delete(connection);
  });
  return entry.promise;
}

/** Presence syncs on every join, leave and status change: read only profiles that are new or old. */
export function refreshStaleProfiles(roster: readonly RosterEntry[], self: string) {
  for (const p of roster)
    if (p.id !== self && !pending.has(p.id) && Date.now() - (p.profileAt ?? 0) > PROFILE_FRESH_MS)
      void refreshRemoteProfile(p.id);
}
