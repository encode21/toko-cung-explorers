import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, LockKeyhole, Search, UserPlus } from "lucide-react";
import { useNet } from "@/net/net-store";
import type { PlayerProfile } from "@/identity/profile-store";
import { worldRequest } from "@/services/world/client";
import { ProfilePhotoPortrait } from "@/ui/profile/ProfilePhotoPortrait";
import "@/ui/profile/player-portrait.css";
import { PhoneAppArtwork } from "../PhoneAppArtwork";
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
import { restAreas } from "@/game/touring/model";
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
  tour: "Touring Malang",
  duel: "Duel memancing",
  home: "Bertamu ke rumah",
  shop: "Bertamu ke warung",
};
const greetings = ["Terima kasih sudah mengundang!", "Tempatnya nyaman!", "Sampai jumpa lagi!"];

function FriendAvatar({ person }: { person: Person }) {
  const player = useNet((s) => s.roster.find((p) => p.userId === person.id));
  const portrait = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(portrait.current!);
    return () => observer.disconnect();
  }, []);
  const { data } = useQuery({
    queryKey: ["public-profile", person.id, player?.profileRevision],
    queryFn: () => worldRequest<PlayerProfile>("public-profile", { id: person.id }),
    enabled: visible,
    staleTime: 60_000,
    retry: false,
  });
  return (
    <div ref={portrait} className="player-portrait" aria-hidden>
      {data || player?.avatar ? (
        <ProfilePhotoPortrait
          character={data ? data.equippedCharacter : player?.character}
          photo={data?.photo}
          label=""
        />
      ) : (
        <span className="bareng-avatar">{person.name.trim().charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
}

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
  const tour=useCommunity(s=>s.inbox.touring);
  const plan=(branch=tour?.branch??"high",meeting=tour?.meeting??"gbk")=>run(async()=>{
    await community("tour",{branch,meeting});
    await refreshInbox();
  },"Tujuan touring tersimpan.");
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
      {kind === "friend" ? (
        <UserPlus size={16} aria-hidden />
      ) : kind === "duel" ? (
        <img src="/assets/fish/koi.webp" alt="" />
      ) : (
        <PhoneAppArtwork kind={kind === "club" ? "garasi" : kind === "shop" ? "warung" : "map"} />
      )}
      {label}
    </GameButton>
  );
  return (
    <div className="bareng-friends">
      <div className="adventure-row">
        <PhoneAppArtwork kind="map"/>
        <div>
          <strong>Touring Malang {tour && "· "+tour.members.length}</strong>
          <small>{tour?tour.room+" · "+tour.members.map(p=>p.name).join(", "):"Motor dan mobil pribadi · Mulai di GBK"}</small>
        </div>
        <div className="bareng-actions">
          {tour ? <>
            {room!==tour.room&&<GameButton onClick={()=>run(()=>switchRoom(tour.room))}>Pindah channel</GameButton>}
            <select aria-label="Jalur ketua" disabled={!tour.leader} value={tour.branch} onChange={e=>plan(e.target.value==="coast"?"coast":"high")}>
              <option value="high">Via Batu</option><option value="coast">Pantai selatan</option>
            </select>
            <select aria-label="Titik kumpul" disabled={!tour.leader} value={tour.meeting} onChange={e=>plan(tour.branch,e.target.value)}>
              {restAreas.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <GameButton className="game-button-soft" onClick={()=>run(async()=>{await community("leaveTour");await refreshInbox()})}>{tour.leader?"Bubarkan":"Keluar"}</GameButton>
          </>:<GameButton onClick={()=>plan()}>Buat rombongan</GameButton>}
        </div>
      </div>
      {ordered.map((i) => {
        const travel = i.kind !== "friend" && i.kind !== "club";
        const visiting = visit?.id === i.id;
        return (
          <div className="adventure-row" key={i.id}>
            <FriendAvatar person={{ id: i.player, name: i.name }} />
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
                          : i.kind === "home" || i.kind === "shop"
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
          <h4>
            <PhoneAppArtwork kind="community" /> Temanku <b>{data.friends.length}</b>
          </h4>
          {!data.friends.length && <p>Cari teman lalu ketuk Tambah.</p>}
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
                <FriendAvatar person={p} />
                <strong>{p.name}</strong>
                <span className="bareng-invite">
                  {selected === p.id ? "Tutup" : "Ajak"} <ChevronDown size={15} aria-hidden />
                </span>
              </button>
              {selected === p.id && (
                <div className="bareng-actions">
                  {button(p, "duel", "Duel pancing")}
                  {tour?.leader && !tour.members.some(m=>m.id===p.id) && button(p,"tour","Ajak touring")}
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
              <LockKeyhole size={16} aria-hidden /> Privasi rumah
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
          {!data.players.length && <p>Coba cari nama atau ID temanmu.</p>}
          {data.players.map((p) => (
            <div key={p.id} className="adventure-row">
              <FriendAvatar person={p} />
              <div>
                <strong>{p.name}</strong>
                <small>ID {p.id.slice(0, 8)}</small>
              </div>
              {button(p, "friend", "Tambah")}
            </div>
          ))}
          <details className="bareng-book">
            <summary>
              <PhoneAppArtwork kind="notes" /> Buku tamu <b>{data.book.length}</b>
              <ChevronDown size={16} aria-hidden />
            </summary>
            {!data.book.length && <p>Belum ada salam.</p>}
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
          </details>
        </section>
      </div>
    </div>
  );
}
