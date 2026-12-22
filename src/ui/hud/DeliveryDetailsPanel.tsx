import { Clock3, PackageCheck } from "lucide-react";
import { useHud } from "@/state/hud-store";
import { useWarung } from "@/game/warung/store";
import { useGame } from "@/state/game-store";
import { mapDestination, type WaypointId } from "@/game/navigation/map-destinations";
import { GameModal, type PanelProps } from "@/ui/game-ui/GamePanel";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { useDeliveryStatus } from "./use-delivery-status";
import "./delivery-details.css";

// Short things to do nearby so a new player leaves the warung instead of watching the timer.
const WHILE_WAITING: { id: WaypointId; title: string; hint: string }[] = [
  { id: "prolog-motor", title: "Narik ojek", hint: "Motor juragan · antar 1 penumpang" },
  { id: "venue-market", title: "Pasar Cung", hint: "Kuli pasar atau jajan" },
  { id: "venue-fishing", title: "Mancing", hint: "Dermaga Pantai Cung" },
  { id: "venue-gbk", title: "Main bola di GBK", hint: "5v5 · sekitar 5 menit" },
  { id: "venue-monas", title: "Puncak Monas", hint: "Naik lift 115 m" },
  { id: "venue-ragunan", title: "Ragunan", hint: "Jalan-jalan lihat satwa" },
];

function nearbyIdeas() {
  const [px, , pz] = useGame.getState().playerPos;
  return WHILE_WAITING.flatMap((idea) => {
    const place = mapDestination(idea.id);
    if (!place) return [];
    return [
      {
        ...idea,
        label: place.label,
        distance: Math.hypot(place.position[0] - px, place.position[2] - pz),
      },
    ];
  })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3);
}

export function DeliveryDetailsPanel({ onCloseAutoFocus }: Pick<PanelProps, "onCloseAutoFocus">) {
  const { active, boxes, trucks, left, countdown } = useDeliveryStatus();
  const destination = useWarung((s) => s.data?.warung?.name);
  const close = () => useHud.getState().setSheet(null);
  const multiple = trucks.length > 1;
  const ideas = active && left > 0 ? nearbyIdeas() : [];
  const go = (id: WaypointId, label: string) => {
    useGame.getState().setWaypoint(id);
    useGame.getState().setToast(`Ikuti panah ke ${label}`);
    close();
  };

  return (
    <GameModal
      title="Pengiriman Toko Cung"
      className="delivery-details-modal"
      bodyClassName="delivery-details-body"
      onClose={close}
      {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
      footer={
        <button type="button" className="delivery-details-confirm" onClick={close}>
          Oke
        </button>
      }
    >
      <div className="delivery-details-art" aria-hidden="true">
        <HudMenuArtwork kind="delivery" />
      </div>
      <div className="delivery-details-copy">
        <p className="delivery-details-summary" role="status">
          {active
            ? `${boxes.toLocaleString("id-ID")} dus ${multiple ? "dalam pengiriman" : left > 0 ? "sedang diantar" : "sedang diturunkan"}`
            : "Tidak ada pengiriman aktif"}
        </p>
        {active && (
          <p className="delivery-details-destination">
            Tujuan: <strong>{destination || "Warungmu"}</strong>
          </p>
        )}
        {multiple && <p className="delivery-details-count">Total {trucks.length} pengiriman.</p>}
        {active ? (
          <dl className="delivery-details-eta">
            <dt>
              <Clock3 aria-hidden="true" />
              {left > 0 ? (multiple ? "Tiba berikutnya" : "Perkiraan tiba") : "Status"}
            </dt>
            <dd>{left > 0 ? countdown : "Menurunkan barang"}</dd>
          </dl>
        ) : (
          <p className="delivery-details-empty">
            <PackageCheck aria-hidden="true" /> Tidak ada kiriman dalam perjalanan.
          </p>
        )}
        <p className="delivery-details-note">
          {active
            ? "Truk menaruh barang di etalase sendiri. Kamu tidak perlu menunggu di warung."
            : "Cek stok terbaru di warungmu."}
        </p>
        {ideas.length > 0 && (
          <section className="delivery-details-ideas" aria-label="Sambil nunggu">
            <h3>Sambil nunggu</h3>
            {ideas.map((idea) => (
              <button key={idea.id} type="button" onClick={() => go(idea.id, idea.label)}>
                <strong>{idea.title}</strong>
                <span>
                  {idea.hint} · {Math.round(idea.distance)} m
                </span>
              </button>
            ))}
          </section>
        )}
      </div>
    </GameModal>
  );
}
