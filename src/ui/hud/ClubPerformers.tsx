import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useRef, useState } from "react";
import { MIKA_FOOTWEAR } from "@/game/club/companion-appearance";
import { DANCE_LABELS } from "@/game/club/model";
import {
  CLUB_ROSTER,
  activeBooking,
  companionAtSeat,
  type ClubService,
  type PerformerId,
} from "@/game/club/performers";
import { clubNow, hirePerformer, useClub } from "@/game/club/store";
import { isClubSeat } from "@/game/club/venue-layout";
import { rupiah } from "@/game/warung/model";
import { useWarung, warungCommand } from "@/game/warung/store";
import { connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { GameButton, GameIconButton, GameModal } from "@/ui/game-ui/GamePanel";
import { GameChoice } from "@/ui/game-ui/GamePrimitives";
import { ClubMusicIcon } from "./ClubMusicIcon";
import { WarungKasBalance } from "./WarungKasBalance";
import "./club-performers.css";

const services = [...new Set(CLUB_ROSTER.map((p) => p.service))];
const showMikaFootwear = CLUB_ROSTER.some((p) => p.id === "mika");
const labels: Record<ClubService, string> = { dance: "Dance", cheers: "Teman minum" };

function CrewIcon({ color = "currentColor" }: { color?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="13" cy="10" r="6.5" fill={color} />
      <path d="M1.5 28Q1.5 18 13 18T24.5 28Q13 31 1.5 28Z" fill={color} />
      <path d="m25 6 1.8 5.1L32 13l-5.2 1.9L25 20l-1.8-5.1L18 13l5.2-1.9Z" fill="#ffa415" />
    </svg>
  );
}

export function ClubPerformers() {
  const [open, setOpen] = useState(false);
  const blocked = useGameUi((s) => s.panels > 0);
  const booking = useClub((s) => s.data?.members[connectionId]?.booking);
  const [now, setNow] = useState(clubNow);
  const endsAt = booking?.endsAt;
  useEffect(() => {
    if (!open && (!endsAt || endsAt <= clubNow())) return;
    setNow(clubNow());
    const timer = setInterval(() => {
      const time = clubNow();
      setNow(time);
      if (!open && endsAt && time >= endsAt) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [open, endsAt]);

  if (blocked && !open) return null;
  const seconds = endsAt && endsAt > now ? Math.ceil((endsAt - now) / 1000) : 0;
  return (
    <>
      <GameIconButton
        label={seconds ? `Kru klub · ${seconds} detik lagi` : "Kru klub"}
        className="club-music-button club-crew-trigger"
        data-hud-control
        data-club-crew
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setNow(clubNow());
          setOpen(true);
        }}
      >
        <CrewIcon />
        {seconds > 0 && <span aria-hidden="true">{seconds} dtk</span>}
      </GameIconButton>
      {open && <CrewPicker now={now} onClose={() => setOpen(false)} />}
    </>
  );
}

function CrewPicker({ now, onClose }: { now: number; onClose: () => void }) {
  const { data, busy, performersReady, mikaFootwear } = useClub();
  const connected = useNet((s) => s.connected);
  const seatId = useGame((s) => (s.sitting ? s.sittingBenchId : null));
  const seated = isClubSeat(seatId);
  const seatTaken = seated && companionAtSeat(data, seatId, now);
  const wallet = useWarung((s) => s.data);
  const walletError = useWarung((s) => s.error);
  const [order, setOrder] = useState<{ id: PerformerId; price: number } | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (connected && !useWarung.getState().data) void warungCommand("read");
  }, [connected]);

  const cash = wallet?.warung?.cash;
  const rates = data?.performerRates;
  const member = data?.members[connectionId];
  const mine = member?.booking;
  const active =
    mine && mine.endsAt > now ? CLUB_ROSTER.find((p) => p.id === mine.performer) : null;
  const selected = CLUB_ROSTER.find((p) => p.id === order?.id);
  function bookingNotice() {
    if (!connected) return "Koneksi terputus. Menunggu tersambung kembali…";
    if (!member || member.expiresAt <= now) return "Menunggu data klub…";
    if (mine && mine.endsAt > now && !active) return "Sesi kru sebelumnya masih aktif.";
    if (!rates) return "Pemesanan kru belum tersedia di server ini.";
    if (!performersReady) return "Menyiapkan kru klub…";
    if (!wallet) return walletError || "Memuat saldo Kas…";
    if (cash == null) return "Buka warung dulu untuk menggunakan Kas.";
    if (!selected || !order) return "";
    if (activeBooking(data, selected.id, now))
      return `${selected.name} sedang sibuk. Pilih kru lain.`;
    if (rates[selected.service] !== order.price) return "Tarif berubah. Pilih ulang kru.";
    if (selected.service === "cheers" && !seated) return "Duduk dulu untuk mengajak teman minum.";
    if (selected.service === "cheers" && seatTaken)
      return "Sesi di kursi ini masih aktif. Pilih kursi lain.";
    if (cash < order.price) return `Kas kurang ${rupiah(order.price - cash)}.`;
    return "";
  }
  const warning = bookingNotice();
  const canPay = !busy && !pending && !active && !warning && !!selected && !!order;

  async function confirm() {
    if (!selected || !order || !canPay || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      const confirmed = await hirePerformer(selected.id, selected.service, order.price);
      if (!mounted.current) return;
      if (confirmed) onClose();
      else setError(useClub.getState().error || "Pemesanan belum berhasil. Coba lagi.");
    } finally {
      submitting.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return (
    <GameModal
      title="Kru klub"
      className="game-light club-crew-panel"
      bodyClassName="club-crew-body"
      onClose={onClose}
      headerAccessory={<WarungKasBalance />}
      footer={
        <>
          <p role="status">
            {active && mine
              ? `${active.name} · ${labels[mine.service]} · ${Math.ceil((mine.endsAt - now) / 1000)} detik lagi`
              : warning ||
                error ||
                (!selected
                  ? "Pilih kru untuk sesi 60 detik."
                  : selected.service === "dance"
                    ? `${selected.name} menari ${DANCE_LABELS[selected.dance]} selama 60 detik.`
                    : `${selected.name} menemanimu minum selama 60 detik.`)}
          </p>
          {active ? (
            <GameButton onClick={onClose}>Kembali</GameButton>
          ) : (
            <GameButton
              aria-label={order ? `Bayar ${rupiah(order.price)} dari Kas` : undefined}
              disabled={!canPay}
              onClick={() => void confirm()}
            >
              {pending ? (
                "Memproses…"
              ) : order ? (
                <PurchaseAmount amount={order.price} />
              ) : (
                "Pilih kru"
              )}
            </GameButton>
          )}
        </>
      }
    >
      {services.map((service) => {
        const price = rates?.[service];
        const rate = price && Number.isSafeInteger(price) && price > 0 ? price : null;
        const needsSeat = service === "cheers" && (!seated || seatTaken);
        return (
          <section key={service} aria-label={labels[service]}>
            <h3>
              {labels[service]}
              {needsSeat && !active && (
                <small>{seatTaken ? "Pilih kursi lain" : "Duduk dulu"}</small>
              )}
              {rate != null && <span>{rupiah(rate)}</span>}
            </h3>
            <div className="club-crew-list">
              {CLUB_ROSTER.filter((p) => p.service === service).map((p) => {
                const until = activeBooking(data, p.id, now)?.endsAt;
                const picked = (active?.id ?? selected?.id) === p.id;
                return (
                  <GameButton
                    key={p.id}
                    aria-pressed={picked}
                    disabled={pending || !!active || !!until || needsSeat || !rate}
                    onClick={() => {
                      if (!rate) return;
                      setError("");
                      setOrder({ id: p.id, price: rate });
                    }}
                  >
                    <CrewIcon color={p.color} />
                    <span>
                      {p.name}
                      {until ? (
                        <small>
                          {active?.id === p.id
                            ? "Bersamamu"
                            : `Sibuk · ${Math.ceil((until - now) / 1000)} dtk`}
                        </small>
                      ) : (
                        p.service === "dance" && <small>{DANCE_LABELS[p.dance]}</small>
                      )}
                    </span>
                    {picked && <ClubMusicIcon name="check" />}
                  </GameButton>
                );
              })}
            </div>
          </section>
        );
      })}
      {showMikaFootwear && (
        <section className="club-crew-footwear">
          <h3>
            Alas kaki Mika <small>Hanya terlihat olehmu</small>
          </h3>
          <GameChoice
            label="Alas kaki Mika"
            options={MIKA_FOOTWEAR}
            value={mikaFootwear}
            onChange={(footwear) => useClub.setState({ mikaFootwear: footwear })}
          />
        </section>
      )}
    </GameModal>
  );
}
