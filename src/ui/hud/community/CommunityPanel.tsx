import { useEffect, useState } from "react";
import { PhoneAppArtwork } from "../PhoneAppArtwork";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { useHud } from "@/state/hud-store";
import { useChannels } from "@/net/channel-store";
import { community, useCommunity, type CommunityTab } from "@/game/social/community";
import { Festival, Duel, type Calendar, type Board } from "./Festival";
import { Friends, type People } from "./Friends";
import { CarClub, type Club } from "./CarClub";
import "../adventure/adventure.css";
import "./community.css";

const sections = [
  ["calendar", "Festival", "calendar"],
  ["people", "Teman", "community"],
  ["club", "Klub mobil", "garasi"],
  ["board", "Duel", "fish"],
] as const;

type Data = { calendar: Calendar; people: People; club: { club: Club | null }; board: Board };
export type Run = (action: () => unknown, success?: string) => void;

export function CommunityPanel() {
  const tab = useCommunity((s) => s.tab);
  const playing = useCommunity((s) => !!s.inbox.duel && !s.inbox.duel.result);
  const convoy = useCommunity((s) => !!s.inbox.convoy);
  const invites = useCommunity(
    (s) => s.inbox.invitations.filter((i) => !i.sent && !i.active).length,
  );
  const room = useChannels((s) => s.lease?.channel);
  return (
    <GameModal
      title="Main Bareng"
      className="game-light adventure community"
      headerAccessory={
        <span className="adventure-tag">{room?.replace("CHANNEL-", "Channel ")}</span>
      }
      onClose={() => useHud.getState().setSheet(null)}
      bodyClassName="game-scroll-flush"
    >
      <nav className="adventure-tabs" aria-label="Main Bareng">
        {sections.map(([id, label, art]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => useCommunity.setState({ tab: id })}
          >
            {art === "fish" ? (
              <img src="/assets/fish/koi.webp" alt="" />
            ) : (
              <PhoneAppArtwork kind={art} />
            )}
            {label}
            {id === "people" && invites > 0 && <b>{invites}</b>}
            {id === "club" && convoy && <b>1</b>}
            {id === "board" && playing && <b>Aktif</b>}
          </button>
        ))}
      </nav>
      <Section key={tab} tab={tab} />
    </GameModal>
  );
}

function Section({ tab }: { tab: CommunityTab }) {
  const [data, setData] = useState<Partial<Data>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [revision, reload] = useState(0);
  const report = (e: unknown) => setError(e instanceof Error ? e.message : "Gagal terhubung.");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let live = true;
    async function load() {
      try {
        const result = await community<Data[typeof tab]>(tab, search ? { search } : {});
        if (!live) return;
        setData({ [tab]: result });
      } catch (e) {
        if (live) report(e);
      }
      if (live)
        timer = setTimeout(load, tab === "calendar" ? 30000 : tab === "people" ? 12000 : 4000);
    }
    void load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [tab, search, revision]);

  const run: Run = async (action, success) => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await action();
      if (success) setMessage(success);
      reload((v) => v + 1);
    } catch (e) {
      report(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {error ? (
        <div role="alert" className="adventure-error adventure-line">
          {error}
          <GameButton
            onClick={() => {
              setError("");
              reload((v) => v + 1);
            }}
          >
            Muat ulang
          </GameButton>
        </div>
      ) : (
        message && (
          <div className="bareng-notice" role="status">
            {message}
          </div>
        )
      )}
      <div className="adventure-body">
        {!data[tab] && !error && <p role="status">Memuat kegiatan…</p>}
        <fieldset disabled={busy} aria-busy={busy}>
          {data.calendar && <Festival data={data.calendar} run={run} />}
          {data.people && <Friends data={data.people} run={run} search={setSearch} />}
          {data.club && <CarClub club={data.club.club} run={run} />}
          {data.board && <Duel data={data.board} run={run} />}
        </fieldset>
      </div>
    </>
  );
}
