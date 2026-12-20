import { useEffect, useState } from "react";
import {
  Check,
  Gamepad2,
  House,
  MessageCircle,
  Star,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import { VisitHomeButton } from "@/game/gang/GangDirectory";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import { community, openCommunity, refreshInbox, useCommunity } from "@/game/social/community";
import { useChannels } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { refreshRemoteProfile } from "@/net/profile-sync";
import { useHud } from "@/state/hud-store";
import { GameModal, GameButton } from "@/ui/game-ui/GamePanel";
import type { People } from "@/ui/hud/community/Friends";
import { PlayerPortrait } from "./PlayerPortrait";
import "./player-interaction.css";

function FriendAction({ playerId }: { playerId: string }) {
  const request = useCommunity((s) =>
    s.inbox.invitations.find((i) => i.kind === "friend" && i.player === playerId),
  );
  const [status, setStatus] = useState<"loading" | "ready" | "saving" | "sent" | "friends">(
    "loading",
  );
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    void community<People>("people").then(
      ({ friends }) => {
        if (live) setStatus(friends.some((p) => p.id === playerId) ? "friends" : "ready");
      },
      () => {
        // The server will still validate the relationship on the actual request.
        if (live) setStatus("ready");
      },
    );
    return () => {
      live = false;
    };
  }, [playerId]);

  const accept = request && !request.sent;
  const friends = status === "friends";
  const sent = request?.sent || status === "sent";
  const send = async () => {
    if (status !== "ready" || sent) return;
    setError("");
    setStatus("saving");
    try {
      if (accept) await community("accept", { id: request.id });
      else await community("invite", { kind: "friend", target: playerId });
      setStatus(accept ? "friends" : "sent");
      void refreshInbox().catch(() => {}); // CommunityRuntime retries on its next poll.
    } catch (e) {
      setStatus("ready");
      setError(e instanceof Error ? e.message : "Permintaan belum berhasil. Coba lagi.");
    }
  };

  return (
    <>
      <GameButton
        disabled={status !== "ready" || sent}
        aria-busy={status === "loading" || status === "saving"}
        onClick={() => void send()}
      >
        {friends || sent || accept ? <Check aria-hidden /> : <UserRoundPlus aria-hidden />}
        {friends ? "Berteman" : sent ? "Terkirim" : accept ? "Terima teman" : "Tambah teman"}
      </GameButton>
      {error && <small role="alert">{error}</small>}
    </>
  );
}

const close = () => useHud.setState({ selectedPlayer: null });

/** Both a world tap and the chat roster open this card for the same connection. */
export function PlayerInteractionMenu() {
  const id = useHud((s) => s.selectedPlayer);
  return id ? <PlayerCard key={id} id={id} /> : null;
}

function PlayerCard({ id }: { id: string }) {
  const mobilityBusy = useMobility((s) => s.busy);
  const person = useNet((s) => s.roster.find((p) => p.id === id));
  const channel = useChannels((s) => s.lease?.channel);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void refreshRemoteProfile(id).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <GameModal
      className="player-interaction"
      title={person?.name ?? "Pemain"}
      closeLabel="Tutup kartu pemain"
      onClose={close}
    >
      {!person ? (
        <p role="status">Pemain sudah meninggalkan ruangan.</p>
      ) : (
        <>
          <div className="player-interaction-face">
            <PlayerPortrait person={person} />
            {person.level != null && <b>Lv. {person.level}</b>}
          </div>
          <div className="player-interaction-title" role="status">
            {person.title ? (
              <>
                <Star size={14} fill="currentColor" aria-hidden />
                {person.title}
              </>
            ) : loading ? (
              "Memuat identitas…"
            ) : (
              "Penjelajah"
            )}
          </div>
          <div className="player-interaction-primary">
            <GameButton
              onClick={() => {
                close();
                openCommunity("people");
              }}
            >
              <Gamepad2 aria-hidden />
              Main bareng
            </GameButton>
            {person.userId && channel?.startsWith("CHANNEL-") && (
              <FriendAction key={person.userId} playerId={person.userId} />
            )}
          </div>
          <div className="player-interaction-tools">
            <GameButton
              aria-label="Gendong pemain"
              disabled={mobilityBusy}
              onClick={() => {
                close();
                void mobilityCommand("request", { target: id });
              }}
            >
              <UsersRound aria-hidden />
              Gendong
            </GameButton>
            <GameButton
              onClick={() => {
                close();
                useHud.getState().setSheet("chat");
              }}
            >
              <MessageCircle aria-hidden />
              Obrolan
            </GameButton>
            <VisitHomeButton playerId={person.userId} onVisit={close}>
              <House aria-hidden />
              Kunjungi
            </VisitHomeButton>
          </div>
        </>
      )}
    </GameModal>
  );
}
