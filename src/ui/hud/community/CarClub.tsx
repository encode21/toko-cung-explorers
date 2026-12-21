import { useState } from "react";
import { Flag, Users } from "lucide-react";
import { useChannels } from "@/net/channel-store";
import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import {
  community,
  useCommunity,
  openCommunity,
  enterConvoy,
  type Convoy,
} from "@/game/social/community";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { PhoneAppArtwork } from "../PhoneAppArtwork";
import { switchRoom } from "./activities";
import type { Run } from "./CommunityPanel";

export type Club = {
  name: string;
  leader: boolean;
  members: ({ name: string; leader: boolean; mine: boolean } & Pick<
    Convoy,
    "gate" | "ready" | "reason"
  >)[];
  ride: Convoy | null;
};

const waiting = {
  sync: "Menyambungkan…",
  car: "Perlu mobil pribadi",
  approach: "Menuju start",
  stop: "Belum berhenti",
};

function title(ride: Convoy) {
  if (ride.gate === ride.route.length) return `Finis · ${ride.finished}/${ride.count} tiba`;
  if (ride.gate)
    return `Titik ${ride.gate}/${ride.route.length - 1} · ${ride.route[ride.gate]![0]}`;
  return ride.started ? "Konvoi sedang berjalan" : `${ride.readyCount}/2 mobil siap`;
}

function memberStatus(member: Club["members"][number], ride: Convoy) {
  if (member.gate == null) return "Belum ikut";
  if (member.gate === ride.route.length) return "Finis";
  if (member.gate) return `Titik ${member.gate}/${ride.route.length - 1}`;
  return member.ready ? "Siap" : waiting[member.reason];
}

function instruction(ride: Convoy, sameRoom: boolean) {
  if (!sameRoom)
    return "Turun dari kendaraan dan pindah ke channel rombongan. Lalu ketuk Ikut konvoi.";
  if (ride.gate == null)
    return "Ketuk Ikut konvoi, lalu kemudikan mobil pribadimu ke Jalan Utama. Berhenti di penanda kuning.";
  if (ride.gate === ride.route.length)
    return "Kamu sudah kembali ke Jalan Utama. Lihat siapa saja yang sudah finis.";
  if (ride.gate)
    return `Ikuti panah ke ${ride.route[ride.gate]![0]}. Lewati penanda tanpa perlu berhenti.`;
  if (ride.ready)
    return ride.count < 2
      ? "Tetap di sini. Minta teman satu klub ketuk Ikut konvoi di layar mengemudi atau di tab Klub mobil."
      : "Tetap di sini. Konvoi mulai otomatis saat dua mobil berhenti di titik kumpul.";
  if (ride.reason === "car")
    return "Duduk di kursi pengemudi mobil pribadi kelas Jalan atau Sport. Penumpang tidak dihitung.";
  if (ride.reason === "stop")
    return "Rem sampai mobil berhenti di sini. Tunggu temanmu berhenti di penanda yang sama.";
  return ride.started
    ? "Kembali dan berhenti di Jalan Utama untuk mengikuti rombongan."
    : "Ikuti panah ke Jalan Utama. Berhenti di penanda kuning sampai dua mobil siap.";
}

export function CarClub({ club, run }: { club: Club | null; run: Run }) {
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(false);
  const local = useCommunity((s) => s.ride);
  const room = useChannels((s) => s.lease?.channel);
  // Keep the totals and the member rows from the same server snapshot.
  const ride = club?.ride ?? local;
  const joined = ride?.gate != null;
  function act(action: string) {
    run(async () => {
      await community(action, action === "create" ? { name: name.trim() } : {});
      if (action !== "create")
        useCommunity.setState({ ride: null, dismissedRide: ride?.id ?? null });
      setConfirm(false);
    });
  }
  if (!club)
    return (
      <div className="bareng-grid">
        <section className="bareng-feature">
          <PhoneAppArtwork kind="garasi" />
          <h3>Klub mobil</h3>
          <p>
            Keliling Jakarta bersama teman satu klub. Setiap pengemudi perlu mobil pribadi kelas
            Jalan atau Sport.
          </p>
        </section>
        <form
          className="bareng-form"
          onSubmit={(e) => {
            e.preventDefault();
            act("create");
          }}
        >
          <label htmlFor="club-name">Buat klubmu</label>
          <input
            id="club-name"
            value={name}
            maxLength={24}
            placeholder="Nama klub"
            onChange={(e) => setName(e.target.value)}
          />
          <GameButton type="submit" disabled={name.trim().length < 3}>
            Buat klub
          </GameButton>
          <p>Sudah diundang? Terima undangan di tab Teman.</p>
          <GameButton className="game-button-soft" onClick={() => openCommunity("people")}>
            Lihat undangan
          </GameButton>
        </form>
      </div>
    );
  return (
    <div className="bareng-grid">
      <section className="bareng-feature bareng-convoy">
        <span className="adventure-tag">
          <Flag size={14} /> Keliling Jakarta ·{" "}
          {ride ? ride.room.replace("CHANNEL-", "Channel ") : "20 menit"}
        </span>
        {ride ? (
          <>
            <h3 aria-live="polite">{title(ride)}</h3>
            <p>{instruction(ride, ride.room === room)}</p>
          </>
        ) : (
          <>
            <h3>Cara mulai konvoi</h3>
            <ol className="convoy-steps">
              <li>
                Satu orang ketuk <b>Buka konvoi</b>.
              </li>
              <li>
                Teman satu klub ketuk <b>Ikut konvoi</b> di channel yang sama.
              </li>
              <li>
                Berhenti di Jalan Utama dengan mobil masing-masing.{" "}
                <b>Konvoi mulai otomatis saat dua mobil siap.</b>
              </li>
            </ol>
          </>
        )}
        <div className="bareng-actions">
          {!ride ? (
            <GameButton onClick={() => run(() => enterConvoy())}>Buka konvoi</GameButton>
          ) : ride.room !== room ? (
            <GameButton onClick={() => run(() => switchRoom(ride.room))}>
              Pindah ke {ride.room}
            </GameButton>
          ) : !joined ? (
            <GameButton onClick={() => run(() => enterConvoy(ride.id))}>Ikut konvoi</GameButton>
          ) : (
            <>
              {local?.gate != null && local.gate < local.route.length && (
                <GameButton
                  onClick={() => {
                    useGame.getState().setWaypoint(`convoy-${local.gate!}`);
                    useHud.getState().setSheet(null);
                  }}
                >
                  {local.gate
                    ? "Ikuti rute"
                    : local.ready
                      ? "Kembali ke mobil"
                      : "Lihat titik kumpul"}
                </GameButton>
              )}
              <GameButton className="game-button-soft" onClick={() => act("leaveRide")}>
                Keluar konvoi
              </GameButton>
            </>
          )}
        </div>
        {ride && (
          <ol className="bareng-route" aria-label="Rute keliling Jakarta">
            {ride.route.map(([label], i) => (
              <li key={i} aria-current={i === ride.gate ? "step" : undefined}>
                {i === ride.route.length - 1 ? "Finis" : label}
              </li>
            ))}
          </ol>
        )}
      </section>
      <section className="bareng-board convoy-members">
        <h4>
          <Users size={17} />
          {club.name}
        </h4>
        <p>
          {club.members.length} anggota{ride && ` · ${ride.count} ikut konvoi`}
        </p>
        {club.members.map((m, i) => (
          <div className="adventure-row" key={i}>
            <div>
              <strong>{m.mine ? "Kamu" : m.name}</strong>
              {ride && m.leader && <small>Ketua</small>}
            </div>
            <span className="convoy-member" data-ready={m.ready && m.gate === 0}>
              {ride ? memberStatus(m, ride) : m.leader ? "Ketua" : "Anggota"}
            </span>
          </div>
        ))}
        {club.leader && (
          <div className="bareng-actions">
            <GameButton onClick={() => openCommunity("people")}>Undang ke klub</GameButton>
            {ride && (
              <GameButton className="game-button-soft" onClick={() => act("endRide")}>
                Tutup konvoi
              </GameButton>
            )}
          </div>
        )}
        {confirm && (
          <p>
            {club.leader
              ? "Ketua akan berganti. Klub kosong akan bubar."
              : "Perlu undangan baru untuk kembali."}
          </p>
        )}
        <div className="bareng-actions">
          <GameButton
            className="game-button-soft"
            onClick={() => (confirm ? act("leaveClub") : setConfirm(true))}
          >
            {confirm ? "Ya, keluar" : "Keluar klub"}
          </GameButton>
          {confirm && <GameButton onClick={() => setConfirm(false)}>Batal</GameButton>}
        </div>
      </section>
    </div>
  );
}
