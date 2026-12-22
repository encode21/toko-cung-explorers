import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState } from "react";
import { SkipForward } from "lucide-react";
import { charterCommand, useCharter } from "@/game/airport/charter";
import { FILM_SECONDS, jetFilm } from "@/game/airport/JetFilm";
import { nearStairs } from "@/game/airport/model";
import { useProfile } from "@/identity/profile-store";
import { remoteStates } from "@/net/net-store";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { GameButton, GameModal } from "../game-ui/GamePanel";
import "./bromo.css";

const money = (amount: number) => "Rp" + amount.toLocaleString("id-ID");
const STATUS = { invited: "Menunggu", accepted: "Siap", landed: "Mendarat" } as const;

function Film() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setT(jetFilm.t), 100);
    return () => clearInterval(timer);
  }, []);
  // The cloud deck whites out the last seconds before the landing.
  const fade = Math.max(0, (t - (FILM_SECONDS - 5)) / 5);
  return (
    <>
      <div className="bromo-film" />
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: "#fff",
          opacity: fade,
        }}
      />
      <div className="bromo-hud" data-panorama data-hud-control>
        <GameButton onClick={() => (jetFilm.t = FILM_SECONDS)}>
          <SkipForward size={16} /> Lewati
        </GameButton>
      </div>
    </>
  );
}

/** Soekarno-Hatta: hire the private jet, invite friends at the stairs, and fly to Bromo. */
export function JetCharterPanel() {
  const { charter, fare, cash, savings, panel, busy, error, film } = useCharter();
  const me = useProfile((s) => s.profile?.id);
  const near = useGame((s) => nearStairs(s.playerPos[0], s.playerPos[1], s.playerPos[2]));
  const roster = useNet((s) => s.roster);
  const live = charter && !charter.flown ? charter : null;
  const mySeat = live?.seats.find((s) => s.id === me);
  const invited = !!live && !live.mine && mySeat?.status === "invited";
  const poll = !film && (near || panel || !!live);
  useEffect(() => {
    if (!poll) return;
    void charterCommand("read");
    const timer = setInterval(() => void charterCommand("read"), 2000);
    return () => clearInterval(timer);
  }, [poll]);
  if (film) return <Film />;
  if (!panel && !invited) return null;
  const close = () => !busy && useCharter.setState({ panel: false });
  const taken = new Set(live?.seats.map((s) => s.id));
  const friends = roster.filter((p) => {
    const at = remoteStates.get(p.id);
    return !!p.userId && !taken.has(p.userId) && !!at && nearStairs(at.x, at.y, at.z);
  });
  return (
    <GameModal
      className="game-light bromo-panel"
      title="Jet Pribadi"
      subtitle="Soekarno-Hatta ke Bromo • Maksimal 6 orang"
      onClose={close}
    >
      <div className="game-light-card bromo-total">
        <strong>{money(fare)} per penerbangan</strong>
        <span>
          {cash === null ? "Tabungan" : "Kas usaha"} kamu {money(cash ?? savings)}
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      {!live ? (
        <>
          <p>
            Pemilik membayar penuh dari kas. Dekati tangga jet, lalu ajak teman yang berdiri di
            dekatmu.
          </p>
          <GameButton disabled={busy || !near} onClick={() => void charterCommand("create")}>
            Sewa jet pribadi
          </GameButton>
          {!near && <p>Dekati tangga jet dahulu.</p>}
        </>
      ) : (
        <>
          <h3>Rombongan · {live.seats.length + 1}/6</h3>
          {live.seats.map((s) => (
            <div className="bromo-row" key={s.id}>
              <span>
                {s.name}
                {s.id === me ? " (kamu)" : ""}
              </span>
              <b>{STATUS[s.status]}</b>
            </div>
          ))}
          {live.mine ? (
            <>
              {live.seats.length < 5 && (
                <>
                  <h3>Ajak teman di tangga</h3>
                  {!friends.length && <p>Belum ada teman lain di dekat tangga.</p>}
                  {friends.map((p) => (
                    <GameButton
                      disabled={busy}
                      key={p.id}
                      onClick={() => void charterCommand("invite", { target: p.userId })}
                    >
                      Ajak {p.name}
                    </GameButton>
                  ))}
                </>
              )}
              <p>Hanya teman yang sudah setuju yang ikut. Semua harus berdiri dekat tangga.</p>
              <GameButton
                disabled={busy || !near}
                aria-label={`Terbang · ${money(fare)}`}
                onClick={() => void charterCommand("depart")}
              >
                <PurchaseAmount amount={fare} />
              </GameButton>
              <GameButton disabled={busy} onClick={() => void charterCommand("cancel")}>
                Batalkan rombongan
              </GameButton>
            </>
          ) : mySeat?.status === "invited" ? (
            <>
              <p>Pemilik jet mengajakmu ke Bromo. Kamu tidak perlu membayar.</p>
              <GameButton disabled={busy || !near} onClick={() => void charterCommand("accept")}>
                Ikut
              </GameButton>
              <GameButton disabled={busy} onClick={() => void charterCommand("decline")}>
                Tolak
              </GameButton>
            </>
          ) : (
            <>
              <p>Menunggu pemilik menerbangkan jet. Tetap dekat tangga.</p>
              <GameButton disabled={busy} onClick={() => void charterCommand("decline")}>
                Batal ikut
              </GameButton>
            </>
          )}
        </>
      )}
    </GameModal>
  );
}
