import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState } from "react";
import { SkipForward } from "lucide-react";
import { charterCommand, useCharter, FILM_SECONDS, jetFilm } from "@/game/airport/charter";
import { charterStops, nearCounter, inAirport } from "@/game/airport/model";
import { useProfile } from "@/identity/profile-store";
import { remoteStates } from "@/net/net-store";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { GameButton, GameModal, useGamePanelLock } from "../game-ui/GamePanel";
import "./bromo.css";

const money = (amount: number) => "Rp" + amount.toLocaleString("id-ID");
const STATUS = {
  invited: "Menunggu",
  accepted: "Siap",
  boarded: "Di kabin",
  landed: "Mendarat",
} as const;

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

function Welcome() {
  useGamePanelLock();
  const { charter, busy, error } = useCharter();
  if (!charter) return null;
  const waiting = charter.seats.filter((s) => s.status !== "boarded").length;
  const leaveBehind = waiting > 0 || error === "Tunggu teman masuk kabin.";
  return (
    <div className="bromo-hud jet-welcome game-light" data-panorama data-hud-control>
      <div className="game-light-card">
        <div aria-live="polite">
          <strong>Pramugari · Cung Air</strong>
          <p>Selamat datang di penerbangan ke Malang!</p>
          {waiting > 0 && <p>Menunggu {waiting} teman masuk kabin.</p>}
          {!charter.mine && <p>Menunggu pemesan berangkat.</p>}
          {error && <p role="alert">{error}</p>}
        </div>
        <GameButton
          className="game-button-soft"
          disabled={busy}
          onClick={() => void charterCommand("unboard")}
        >
          Kembali
        </GameButton>
        {charter.mine && (
          <GameButton
            disabled={busy}
            onClick={() => void charterCommand("depart", { leaveBehind })}
          >
            {leaveBehind ? "Terbang tanpa menunggu" : "Terbang"}
          </GameButton>
        )}
      </div>
    </div>
  );
}

export function JetCharterPanel() {
  const { charter, destinations, fare, cash, savings, panel, busy, error, film, cabin } =
    useCharter();
  const me = useProfile((s) => s.profile?.id);
  const near = useGame((s) => nearCounter(s.playerPos[0], s.playerPos[1], s.playerPos[2]));
  const airport = useGame((s) => inAirport(s.playerPos[0], s.playerPos[2]));
  const roster = useNet((s) => s.roster);
  const live = charter && !charter.flown ? charter : null;
  const mySeat = live?.seats.find((s) => s.id === me);
  const invited = !!live && !live.mine && mySeat?.status === "invited";
  const poll = !film && airport;
  useEffect(() => {
    if (!poll) return;
    void charterCommand("read");
    const timer = setInterval(() => void charterCommand("read"), 2000);
    return () => clearInterval(timer);
  }, [poll]);
  if (!airport) return null;
  if (film) return <Film />;
  if (cabin) return <Welcome />;
  if (!panel && !invited) return null;
  const close = () => !busy && useCharter.setState({ panel: false });
  const taken = new Set(live?.seats.map((s) => s.id));
  const friends = roster.filter((p) => {
    const at = remoteStates.get(p.id);
    return !!p.userId && !taken.has(p.userId) && !!at && nearCounter(at.x, at.y, at.z);
  });
  return (
    <GameModal
      className="game-light bromo-panel jet-charter"
      title={live ? charterStops[live.destination ?? "jemplang"] : "Jakarta (CGK) → Malang (MLG)"}
      subtitle={
        live?.paid ? "Tiket lunas · Garbarata A1" : "Check-in · Cung Air · Maksimal 6 orang"
      }
      onClose={close}
    >
      {live?.paid ? (
        <div className="game-light-card bromo-total">
          <strong>Soekarno-Hatta → Abdulrachman Saleh</strong>
          <span>
            Lewati pintu A1 di tengah konter. Ikuti panah lalu belok kiri di ujung garbarata.
          </span>
          <GameButton onClick={close}>Lanjut jalan ke A1</GameButton>
          {!live.mine && (
            <GameButton
              className="game-button-soft"
              disabled={busy}
              onClick={() => void charterCommand("decline")}
            >
              Batal ikut
            </GameButton>
          )}
        </div>
      ) : live && !live.mine ? (
        <div className="game-light-card bromo-total">
          <strong>Gratis untuk penumpang</strong>
        </div>
      ) : (
        <div className="game-light-card bromo-total">
          <strong>{money(fare)} per rombongan</strong>
          <span>
            {cash === null ? "Tabungan" : "Kas usaha"} kamu {money(cash ?? savings)}
          </span>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!live ? (
        <>
          <p>Soekarno-Hatta ke Abdulrachman Saleh. Pilih tempat turun sebelum mengajak teman.</p>
          {!destinations.length && <p role="status">Menghubungkan ke bandara…</p>}
          {destinations.map(
            (stop) =>
              charterStops[stop] && (
                <GameButton
                  key={stop}
                  disabled={busy || !near}
                  onClick={() => void charterCommand("create", { destination: stop })}
                >
                  {charterStops[stop]}
                </GameButton>
              ),
          )}
          {!near && <p>Dekati konter check-in.</p>}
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
          {live.paid ? null : live.mine ? (
            <>
              {live.seats.length < 5 && friends.length > 0 && (
                <>
                  <h3>Ajak teman di konter</h3>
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
              <p>
                Bayar sekali untuk semua yang sudah setuju di konter. Setelah itu, jalan ke
                garbarata A1.
              </p>
              <div className="jet-actions">
                <GameButton
                  disabled={busy || !near}
                  aria-label={`Bayar tiket · ${money(fare)}`}
                  onClick={() => void charterCommand("checkin")}
                >
                  Bayar tiket <PurchaseAmount amount={fare} />
                </GameButton>
                <GameButton
                  className="game-button-soft"
                  disabled={busy}
                  onClick={() => void charterCommand("cancel")}
                >
                  Batalkan
                </GameButton>
              </div>
            </>
          ) : mySeat?.status === "invited" ? (
            <>
              <p>Tunggu di konter sampai pemesan membayar tiket.</p>
              <GameButton disabled={busy || !near} onClick={() => void charterCommand("accept")}>
                Ikut
              </GameButton>
              <GameButton disabled={busy} onClick={() => void charterCommand("decline")}>
                Tolak
              </GameButton>
            </>
          ) : (
            <>
              <p>Tunggu pembayaran di konter, lalu ikuti panah ke garbarata A1.</p>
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
