import { useMemo } from "react";
import { avatarFromSeed } from "@/identity/avatar";
import { useProfile } from "@/identity/profile-store";
import { sharedAvatarModel } from "@/net/avatar-model";
import { useNet } from "@/net/net-store";
import { useLocalAvatar } from "@/state/local-avatar";

export type ArenaModel = ReturnType<typeof sharedAvatarModel>;

// A spectator sees the watched player's hands. Bots have no connection or override.
export function useArenaModel(mine: boolean, connection: string | undefined) {
  const own = useLocalAvatar((value) => (mine ? sharedAvatarModel(value) : undefined));
  const other = useNet((s) =>
    !mine && connection ? s.roster.find((v) => v.id === connection)?.avatarModel : undefined,
  );
  return mine ? own : other;
}

export function useArenaAvatar(mine: boolean, player: { id: string; connection?: string }) {
  const { id, connection } = player;
  const avatarModel = useArenaModel(mine, connection);
  const own = useProfile((s) => (mine ? (s.appearanceDraft ?? s.profile?.avatar) : undefined));
  const other = useNet((s) =>
    !mine && connection ? s.roster.find((v) => v.id === connection)?.avatar : undefined,
  );
  const avatar = useMemo(() => own ?? other ?? avatarFromSeed(id), [id, own, other]);
  return { avatar, avatarModel };
}
