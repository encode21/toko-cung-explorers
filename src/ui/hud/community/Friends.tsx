import { useState } from "react";
import { BookOpen, Search } from "lucide-react";
import {
  community,
  openCommunity,
  refreshInbox,
  useCommunity,
  type Invitation,
} from "@/game/social/community";
import { useChannels } from "@/net/channel-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { useGang } from "@/game/gang/store";
import { HomePrivacy } from "@/game/gang/HomePrivacy";
import { acceptVisit, switchRoom, returnFromVisit } from "./activities";
import type { Run } from "./CommunityPanel";

type Person = { id: string; name: string };
export type People = {
  players: Person[];
  friends: Person[];
  leader: boolean;
  book: { name: string; kind: string; at: string; greeting: string }[];
};
const labels = {
  friend: "Permintaan teman",
  club: "Klub",
  duel: "Duel memancing",
  home: "Bertamu ke rumah",
  shop: "Bertamu ke warung",
};
const greetings = ["Terima kasih sudah mengundang!", "Tempatnya nyaman!", "Sampai jumpa lagi!"];

export function Friends({
  data,
  run,
  search,
}: {
  data: People;
  run: Run;
  search: (s: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [selected, select] = useState("");
  const [remove, confirm] = useState("");
  const [privacy, togglePrivacy] = useState(false);
  const [greeting, setGreeting] = useState(greetings[0]);
  const room = useChannels((s) => s.lease?.channel);
  const invitations = useCommunity((s) => s.inbox.invitations);
  const visit = useCommunity((s) => s.visit);
  const canSetPrivacy = useGang((s) => !!s.data?.privacy && !s.inside);
  const ordered = [...invitations].sort((a, b) => Number(a.sent) - Number(b.sent));
  const invite = (target: string, kind: Invitation["kind"]) =>
    run(
      async () => {
        await community("invite", { target, kind });
        await refreshInbox();
      },
      kind === "friend" ? "Permintaan teman terkirim." : "Undangan terkirim.",
    );
  const answer = (i: Invitation, accept: boolean) =>
    run(
      async () => {
        if (accept && (i.kind === "home" || i.kind === "shop")) return acceptVisit(i);
        await community(accept ? "accept" : "decline", { id: i.id });
        await refreshInbox();
        if (accept && i.kind === "club") openCommunity("club");
        if (accept && i.kind === "duel") openCommunity("board");
      },
      accept ? "Undangan diterima." : "Undangan ditutup.",
    );
  const button = (p: Person, kind: Invitation["kind"], label: string) => (
    <GameButton
      disabled={invitations.some((i) => i.sent && i.player === p.id && i.kind === kind)}
      onClick={() => invite(p.id, kind)}
    >
      {label}
    </GameButton>
  );
  return (
    <div className="bareng-friends">
      {ordered.map((i) => {
        const travel = i.kind !== "friend" && i.kind !== "club";
        const visiting = visit?.id === i.id;
        return (
          <div className="adventure-row" key={i.id}>
            <div>
              <strong>
                {i.name} · {labels[i.kind]} {i.club}
              </strong>
              <small>
                {i.active ? "Sedang bertamu" : i.sent ? "Menunggu jawaban" : "Undangan masuk"}
                {travel && " · " + i.room}
                {i.kind === "duel" && " · 5 menit"}
              </small>
            </div>
            <div className="bareng-actions">
              {visiting && !i.greeted && (
                <>
                  <select
                    aria-label="Salam buku tamu"
                    value={greeting}
                    onChange={(e) => setGreeting(e.target.value)}
                  >
                    {greetings.map((message) => (
                      <option key={message}>{message}</option>
                    ))}
                  </select>
                  <GameButton
                    onClick={() =>
                      run(async () => {
                        await community("greet", { id: i.id, message: greeting });
                        await refreshInbox();
                      }, "Salam tersimpan di buku tamu.")
                    }
                  >
                    Kirim salam
                  </GameButton>
                </>
              )}
              {visiting ? (
                <GameButton className="game-button-soft" onClick={returnFromVisit}>
                  Pulang
                </GameButton>
              ) : (
                <>
                  {!i.sent &&
                    (travel && room !== i.room ? (
                      <GameButton onClick={() => run(() => switchRoom(i.room))}>
                        Pindah channel
                      </GameButton>
                    ) : (
                      <GameButton onClick={() => answer(i, true)}>
                        {i.active
                          ? "Kembali"
                          : travel && i.kind !== "duel"
                            ? "Berkunjung"
                            : "Terima"}
                      </GameButton>
                    ))}
                  <GameButton className="game-button-soft" onClick={() => answer(i, false)}>
                    {i.active ? "Akhiri" : i.sent ? "Batalkan" : "Tolak"}
                  </GameButton>
                </>
              )}
            </div>
          </div>
        );
      })}
      <div className="bareng-grid">
        <section>
          <h4>Temanku · {data.friends.length}</h4>
          {!data.friends.length && (
            <p>
              Cari pemain lalu kirim permintaan. Setelah diterima, pilih namanya untuk mengundang.
            </p>
          )}
          {data.friends.map((p) => (
            <div className="bareng-friend" key={p.id}>
              <button
                type="button"
                aria-expanded={selected === p.id}
                onClick={() => {
                  select(selected === p.id ? "" : p.id);
                  confirm("");
                }}
              >
                <span className="adventure-number">{p.name.charAt(0)}</span>
                <strong>{p.name}</strong>
                <span>{selected === p.id ? "Tutup" : "Ajak"}</span>
              </button>
              {selected === p.id && (
                <div className="bareng-actions">
                  {button(p, "duel", "Duel pancing")}
                  {data.leader && button(p, "club", "Ke klub")}
                  {button(p, "home", "Ke rumah")}
                  {button(p, "shop", "Ke warung")}
                  <GameButton
                    className="game-button-soft"
                    onClick={() =>
                      remove === p.id
                        ? run(async () => {
                            await community("remove", { target: p.id });
                            await refreshInbox();
                            select("");
                          }, "Pertemanan berakhir.")
                        : confirm(p.id)
                    }
                  >
                    {remove === p.id ? "Ya, hapus teman" : "Hapus teman"}
                  </GameButton>
                </div>
              )}
            </div>
          ))}
          {canSetPrivacy && (
            <GameButton
              className="game-button-soft"
              aria-expanded={privacy}
              onClick={() => togglePrivacy(!privacy)}
            >
              Privasi rumah
            </GameButton>
          )}
          {canSetPrivacy && privacy && <HomePrivacy />}
        </section>
        <section>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              search(draft.trim());
            }}
          >
            <input
              type="search"
              maxLength={64}
              aria-label="Cari pemain"
              placeholder="Nama atau ID pemain"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <GameButton type="submit" aria-label="Cari">
              <Search size={18} />
            </GameButton>
          </form>
          {!data.players.length && <p>Belum ada pemain lain. Cari nama teman dari channel lain.</p>}
          {data.players.map((p) => (
            <div key={p.id} className="adventure-row">
              <div>
                <strong>{p.name}</strong>
                <small>ID {p.id.slice(0, 8)}</small>
              </div>
              {button(p, "friend", "Tambah")}
            </div>
          ))}
        </section>
      </div>
      <h4>
        <BookOpen size={17} aria-hidden />
        Buku tamu
      </h4>
      {!data.book.length && <p>Salam dari pengunjung rumah dan warungmu akan muncul di sini.</p>}
      {data.book.map((b, i) => (
        <div className="adventure-row" key={i}>
          <div>
            <strong>
              {b.name} · {b.kind === "home" ? "Rumah" : "Warung"}
            </strong>
            <small>{b.at.slice(0, 16)} WIB</small>
          </div>
          <span>{b.greeting}</span>
        </div>
      ))}
    </div>
  );
}
