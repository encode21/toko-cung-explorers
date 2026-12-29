import { useEffect, useState } from "react";
import { playWarungSfx } from "@/game/audio/sfx";
import { courierAlerts } from "@/game/delivery/courier";
import { useDelivery } from "@/game/delivery/store";
import { openWarungPanel, useWarung } from "@/game/warung/store";
import "./disaster-alert.css";

/** Shown wherever the player is when a courier runs into trouble or falls sick. */
export function CourierAlert() {
  const delivery = useWarung((s) => s.data?.delivery);
  const disaster = useWarung((s) => !!s.disasterAlert);
  // Let the departure scene finish before reporting trouble on the road.
  const departing = useDelivery((s) => !!s.courierView);
  const [closed, setClosed] = useState<string[]>([]);
  const alert =
    delivery && !disaster && !departing
      ? courierAlerts(delivery).find((a) => !closed.includes(a.key))
      : undefined;
  const key = alert?.key;
  useEffect(() => {
    if (!key) return;
    playWarungSfx("visitor");
    navigator.vibrate?.(200);
  }, [key]);
  if (!alert) return null;
  const close = () => setClosed((keys) => [...keys, alert.key]);
  return (
    <div className="disaster-alert courier-alert" role="alert">
      <strong>{alert.title}</strong>
      <p>{alert.text}</p>
      <p className="disaster-alert-hint">{alert.hint}</p>
      <div className="disaster-alert-actions">
        <button
          type="button"
          className="disaster-alert-primary"
          onClick={() => {
            close();
            openWarungPanel(alert.tab);
          }}
        >
          {alert.tab === "kurir" ? "Cek kurir" : "Cek antaran"}
        </button>
        <button type="button" onClick={close}>
          Oke
        </button>
      </div>
    </div>
  );
}
