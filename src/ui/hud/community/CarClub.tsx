import { useState } from "react";
import { Flag, Users } from "lucide-react";
import { useChannels } from "@/net/channel-store";
import { useHud } from "@/state/hud-store";
import { useGame } from "@/state/game-store";
import { community, useCommunity, openCommunity, type Convoy } from "@/game/social/community";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { PhoneAppArtwork } from "../PhoneAppArtwork";
import { switchRoom } from "./activities";
import type { Run } from "./CommunityPanel";

export type Club = {
  name: string;
  leader: boolean;
  members: { name: string; leader: boolean; mine: boolean; gate: number | null; ready: boolean }[];
  ride: Convoy | null;
};

export function CarClub({ club, run }: { club: Club | null; run: Run }) {
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(false);
  const local = useCommunity((s) => s.ride);
  const room = useChannels((s) => s.lease?.channel);
  const ride = local ?? club?.ride;
  const joined = ride?.gate != null;
  function act(action: string) {
    run(async () => {
      await community(action, action === "create" ? { name: name.trim() } : {});
      if (action === "startRide" || action === "joinRide") {
        const { club } = await community<{ club: Club }>("club");
        useCommunity.setState({ ride: club.ride });
      } else if (action !== "create") useCommunity.setState({ ride: null });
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
            Susuri Jalan Utama sampai Lingkar Barat bersama teman satu klub. Gunakan mobil pribadi
            kelas Jalan atau Sport.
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
      <section className="bareng-feature">
        <span className="ad-tag">{ride ? ride.room : "Konvoi kota"} · 20 menit</span>
        <h3>{club.name}</h3>
        <p>
          Berhenti di Jalan Utama dengan mobil pribadi. Saat dua mobil siap, ikuti panah dan lewati
          empat titik bersama.
        </p>
        {ride && (
          <>
            <strong>
              <Flag size={16} />
              {ride.finished} dari {ride.count} finis
            </strong>
            <ol className="bareng-route">
              {ride.route.map(([label], i) => (
                <li key={label} aria-current={i === ride.gate ? "step" : undefined}>
                  {label}
                </li>
              ))}
            </ol>
          </>
        )}
        <div className="bareng-actions">
          {!ride ? (
            <GameButton onClick={() => act("startRide")}>Buka konvoi</GameButton>
          ) : ride.room !== room ? (
            <GameButton onClick={() => run(() => switchRoom(ride.room))}>
              Pindah ke {ride.room}
            </GameButton>
          ) : !joined ? (
            <GameButton onClick={() => act("joinRide")}>Ikut konvoi</GameButton>
          ) : (
            <>
              {local?.gate != null && local.gate < local.route.length && (
                <GameButton
                  onClick={() => {
                    useGame.getState().setWaypoint(`convoy-${local.gate!}`);
                    useHud.getState().setSheet(null);
                  }}
                >
                  Ikuti rute
                </GameButton>
              )}
              <GameButton className="game-button-soft" onClick={() => act("leaveRide")}>
                Keluar konvoi
              </GameButton>
            </>
          )}
          {ride && club.leader && (
            <GameButton className="game-button-soft" onClick={() => act("endRide")}>
              Tutup konvoi
            </GameButton>
          )}
        </div>
      </section>
      <section className="bareng-board">
        <h4>
          <Users size={17} />
          {club.members.length} anggota
        </h4>
        {club.members.map((m, i) => (
          <div className="ad-row" key={i}>
            <div>
              <strong>{m.mine ? "Kamu" : m.name}</strong>
              {m.leader && <small>Ketua</small>}
            </div>
            <span>
              {m.gate == null
                ? "—"
                : m.gate === ride?.route.length
                  ? "Finis"
                  : m.gate
                    ? `Titik ${m.gate}/4`
                    : m.ready
                      ? "Siap"
                      : "Menuju start"}
            </span>
          </div>
        ))}
        {club.leader && (
          <GameButton onClick={() => openCommunity("people")}>Undang teman</GameButton>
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
