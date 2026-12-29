import { useEffect, useRef, useState } from "react";
import { playWarungSfx } from "@/game/audio/sfx";
import { courierAlerts } from "@/game/delivery/courier";
import { deliveryCommand, useDelivery } from "@/game/delivery/store";
import { rupiah } from "@/game/warung/model";
import { openWarungPanel, useWarung } from "@/game/warung/store";
import { NPC_AVATARS } from "@/identity/characters";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { AvatarPortrait } from "@/ui/profile/AvatarPortrait";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { useHudClear } from "./use-hud-clear";
import "./daily-recap.css";
import "./courier-alert.css";

/** Shown wherever the player is when the admin waits for approval or a courier needs attention. */
export function CourierAlert({ visible }: { visible: boolean }) {
  const delivery = useWarung((s) => s.data?.delivery);
  const disaster = useWarung((s) => !!s.disasterAlert);
  // Let the departure scene finish before reporting trouble on the road.
  const departing = useDelivery((s) => !!s.courierView);
  const busy = useDelivery((s) => s.busy);
  const error = useDelivery((s) => s.error);
  const clear = useHudClear();
  const [closed, setClosed] = useState<string[]>([]);
  // The store also keeps errors from other delivery actions.
  const [failed, setFailed] = useState(false);
  const heard = useRef<string>(undefined);
  const alert =
    delivery && visible && clear && !disaster && !departing
      ? courierAlerts(delivery).find((a) => !closed.includes(a.key))
      : undefined;
  const key = alert?.key;
  useEffect(() => {
    // The card may hide behind a panel and return; announce it once.
    if (!key || heard.current === key) return;
    heard.current = key;
    playWarungSfx("visitor");
    navigator.vibrate?.(200);
  }, [key]);
  if (!alert) return null;
  const { trip } = alert;
  const close = () => setClosed((keys) => [...keys, alert.key]);
  return (
    <section
      role="alert"
      data-hud-control
      data-ui-panel
      className="game-panel game-light daily-recap courier-alert"
    >
      <header className="daily-recap-heading">
        {alert.key.startsWith("offer") ? (
          <AvatarPortrait avatar={NPC_AVATARS["npc-delivery-admin"]!} size="sm" label="Admin" />
        ) : (
          <PhoneAppArtwork kind="warung" />
        )}
        <h2>{alert.title}</h2>
      </header>
      <div className="courier-alert-body">
        <p>{alert.text}</p>
        {alert.hint && <p>{alert.hint}</p>}
        {trip && failed && error && (
          <p className="courier-alert-error" role="status">
            {error}
          </p>
        )}
      </div>
      {trip?.ride && (
        <dl className="daily-recap-ledger">
          <div>
            <dt>Kurir</dt>
            <dd>{trip.courier?.name}</dd>
          </div>
          <div>
            <dt>Kendaraan</dt>
            <dd>{trip.ride.label}</dd>
          </div>
          <div>
            <dt>Ongkir</dt>
            <dd>{rupiah(trip.offer.ongkir)}</dd>
          </div>
          <div>
            <dt>{trip.rent ? "Komisi + sewa" : "Komisi"}</dt>
            <dd>{rupiah(trip.commission + trip.rent)}</dd>
          </div>
        </dl>
      )}
      <footer className="daily-recap-actions">
        {trip?.ride ? (
          <GameButton
            disabled={busy}
            onClick={async () => {
              setFailed(false);
              const ok = await deliveryCommand("delivery_dispatch", {
                orderIds: [trip.offer.id],
                vehicleId: trip.ride!.id,
                courierId: trip.admin.id,
                approveAdmin: true,
              });
              setFailed(!ok);
            }}
          >
            Izinkan berangkat
          </GameButton>
        ) : (
          <GameButton
            onClick={() => {
              close();
              openWarungPanel(alert.tab);
            }}
          >
            {alert.tab === "kurir" ? "Cek kurir" : "Cek antaran"}
          </GameButton>
        )}
        <GameButton className="game-button-soft" onClick={close}>
          Nanti
        </GameButton>
      </footer>
    </section>
  );
}
