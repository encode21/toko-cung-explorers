import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { Box, Camera, CarFront, Check } from "lucide-react";
import { useGarasi } from "@/game/garasi/store";
import { useGame } from "@/state/game-store";
import { motorFloorAt, SHOWROOM_NAME } from "@/game/showroom/layout";
import { clearShowroomCatalogFrame, setShowroomCatalogFrame } from "@/game/showroom/catalog-camera";
import { motorZone } from "@/game/showroom/gallery";
import { SHOWROOM_EXHIBITS } from "@/game/showroom/models";
import { showroomVehicles, type VehicleOffer } from "@/game/showroom/catalog";
import { ojekCommand, useOjek } from "@/game/ojek/store";
import { useWarung, warungCommand } from "@/game/warung/store";
import {
  equipShowroomGear,
  loadShowroomCatalog,
  purchaseShowroomItem,
  useShowroomShop,
} from "@/game/showroom/shop";
import { rupiah } from "@/game/warung/model";
import { createId } from "@/lib/id";
import { useHud } from "@/state/hud-store";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { HudBalance } from "./HudBalance";
import { ShowroomGearCatalog, type ShowroomGearKind } from "./ShowroomGearCatalog";
import { ShowroomVehiclePreview } from "./ShowroomVehiclePreview";
import { VehicleCollectionScreen } from "./VehicleCollectionScreen";
import { VehicleThumbnail } from "./VehicleThumbnail";
import { VehicleSpecs } from "./VehicleSpecs";
import "./showroom-panel.css";

type Purchase = {
  kind: Exclude<VehicleOffer["kind"], "display"> | ShowroomGearKind;
  slot?: number | undefined;
  replaces?: string | undefined;
  id: string;
  name: string;
  price: number;
  requestId: string;
};

export function ShowroomPanel({ gear = false }: { gear?: boolean }) {
  const [selected, setSelected] = useState<string>(useShowroomShop.getState().selected);
  const [quoteState, setQuoteState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [order, setOrder] = useState<Purchase | null>(null);
  const [buying, setBuying] = useState(false);
  const [notice, setNotice] = useState("");
  const [orbitVehicle, setOrbitVehicle] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const { data, busy, error } = useGarasi();
  const ojek = useOjek((s) => s.data);
  const warung = useWarung((s) => s.data);
  const setSheet = useHud((s) => s.setSheet);
  const refresh = useCallback(async () => {
    setQuoteState("loading");
    const [snapshot] = await Promise.all([
      loadShowroomCatalog(),
      !gear && ojekCommand("read"),
      !gear && warungCommand("read"),
    ]);
    setQuoteState(snapshot ? "ready" : "unavailable");
  }, [gear]);
  useEffect(() => void refresh(), [refresh]);

  const quote = quoteState === "ready" ? data : null;
  const vehicles = showroomVehicles(quote, ojek, warung);
  const vehicle = vehicles.find((item) => item.id === selected) ?? vehicles[0]!;
  const offer = vehicle.item;
  const cash = quote?.garasi.cash;
  const owned = vehicle.owned;
  const canPay = (price: number) =>
    Boolean(quote?.garasi.hasWarung && cash != null && cash >= price);
  const pending = buying || busy;
  const vehicleView = !gear;
  const exhibit = SHOWROOM_EXHIBITS.find(({ id }) => id === vehicle.id);
  const floor = useGame((s) => motorFloorAt(s.playerPos[1]));
  const onDisplay = exhibit?.floor === floor && !compact;
  const live = vehicleView && onDisplay && orbitVehicle !== vehicle.id;

  useLayoutEffect(() => {
    stage?.parentElement
      ?.querySelector('.showroom-shop-choice[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [stage, vehicle.id, owned, quoteState]);

  useLayoutEffect(() => {
    const viewport = stage?.closest(".world-viewport");
    if (!stage || !viewport) return;
    const measure = () => setCompact(viewport.clientWidth <= 600);
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    measure();
    return () => observer.disconnect();
  }, [stage]);

  useLayoutEffect(() => {
    if (!live || !exhibit || !stage) return;
    const measure = () => setShowroomCatalogFrame(exhibit.id, stage);
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    measure();
    return () => {
      observer.disconnect();
      clearShowroomCatalogFrame();
    };
  }, [exhibit, live, stage]);

  function startPurchase(
    kind: Purchase["kind"] | "display",
    id: string,
    name: string,
    price: number,
  ) {
    if (kind === "display" || pending || !canPay(price)) return;
    setNotice("");
    setOrder({
      kind,
      id,
      name,
      price,
      requestId: createId(),
      slot: vehicle.slot,
      replaces: gear ? undefined : vehicle.replaces,
    });
  }

  async function confirmPurchase() {
    if (!order || pending || !canPay(order.price)) return;
    setNotice("");
    setBuying(true);
    try {
      if (await purchaseShowroomItem(order.kind, order.id, order.requestId, order.slot)) {
        setNotice(
          vehicleView
            ? `${order.name} sudah masuk Garasi.`
            : `${order.name} berhasil dibeli dan dipakai.`,
        );
        setOrder(null);
      } else if (order.kind === "motor" || order.kind === "niaga") {
        setNotice(
          (order.kind === "motor" ? useOjek.getState().error : useWarung.getState().error) ||
            "Pembelian gagal. Coba lagi.",
        );
      }
    } finally {
      setBuying(false);
    }
  }

  const vehicleChoices = (vehicles: VehicleOffer[]) =>
    vehicles.map((item) => (
      <button
        key={item.id}
        type="button"
        aria-pressed={vehicle.id === item.id}
        disabled={buying}
        className="showroom-shop-choice"
        onClick={() => {
          setSelected(item.id);
          setOrbitVehicle(null);
          setOrder(null);
          setNotice("");
        }}
      >
        {item.image ? (
          <VehicleThumbnail
            vehicle={item.personal}
            src={item.image}
            alt=""
            width={108}
            height={64}
          />
        ) : (
          <CarFront
            className="showroom-shop-list-car"
            size={27}
            style={{ color: item.color }}
            aria-hidden
          />
        )}
        <span>
          <strong>{item.name}</strong>
          {item.owned ? (
            <small className="showroom-shop-choice-owned">Sudah dimiliki</small>
          ) : item.item ? (
            <small>{rupiah(item.item.price)}</small>
          ) : (
            quote && <small>Pratinjau</small>
          )}
        </span>
      </button>
    ));

  const confirmation = order
    ? `Beli ${order.name} seharga ${rupiah(order.price)} dari Kas usaha?${order.replaces ? ` Menggantikan ${order.replaces}.` : ""}`
    : null;
  const shortfall =
    vehicleView && offer && !owned && cash != null && cash < offer.price
      ? `Kas usaha kurang ${rupiah(offer.price - cash)}.`
      : null;
  const feedback =
    notice || confirmation || (vehicleView && !owned && vehicle.blocked) || shortfall;
  const actions = (
    <>
      {feedback && (
        <p className="showroom-shop-feedback" aria-live="polite">
          {feedback}
        </p>
      )}
      <div className="showroom-shop-actions">
        {order ? (
          <>
            <GameButton
              className="game-button-soft"
              disabled={buying}
              onClick={() => setOrder(null)}
            >
              Batal
            </GameButton>
            <GameButton
              disabled={pending || !canPay(order.price)}
              onClick={() => void confirmPurchase()}
            >
              <KasMoneyIcon className="showroom-shop-payment-icon" />
              {buying ? "Memproses…" : "Konfirmasi beli"}
            </GameButton>
          </>
        ) : vehicleView && owned ? (
          <GameButton onClick={() => setSheet("garasi")} disabled={pending}>
            Buka Garasi
          </GameButton>
        ) : vehicleView && !offer && quote ? null : quote && !quote.garasi.hasWarung ? (
          <GameButton onClick={() => setSheet("warung")}>Buka Warungku</GameButton>
        ) : vehicleView && offer ? (
          <GameButton
            onClick={() => startPurchase(vehicle.kind, vehicle.id, vehicle.name, offer.price)}
            disabled={pending || !!vehicle.blocked || !canPay(offer.price)}
          >
            <KasMoneyIcon className="showroom-shop-payment-icon" />
            <strong>{rupiah(offer.price)}</strong>
          </GameButton>
        ) : quoteState === "unavailable" ? (
          <GameButton disabled={pending} onClick={() => void refresh()}>
            Coba lagi
          </GameButton>
        ) : null}
      </div>
    </>
  );

  const unavailable = vehicleView && quote && !owned && !offer;
  const status =
    error || !quote || !quote.garasi.hasWarung || unavailable ? (
      <p className="showroom-shop-status" role={error ? "alert" : "status"}>
        {error ??
          (quoteState === "loading"
            ? "Memuat koleksi…"
            : !quote
              ? "Katalog belum tersedia."
              : unavailable
                ? "Kendaraan ini hanya untuk pratinjau."
                : "Buka warung untuk membeli dengan Kas usaha.")}
      </p>
    ) : null;

  const cashBadge = cash != null && (
    <div className="showroom-shop-cash">
      <HudBalance kind="kas" value={cash} />
    </div>
  );

  return (
    <VehicleCollectionScreen
      title={gear ? `Perlengkapan ${SHOWROOM_NAME}` : SHOWROOM_NAME}
      className={`showroom-shop${vehicleView ? " showroom-shop--vehicles" : ""}`}
      onClose={() => setSheet(null)}
      closeDisabled={buying}
    >
      {vehicleView ? (
        <div className="showroom-shop-layout">
          <div
            className="showroom-shop-showcase"
            ref={setStage}
            data-showroom-live={live || undefined}
          >
            {!live && (
              <ShowroomVehiclePreview
                model={vehicle.model}
                color={vehicle.personal?.color ?? vehicle.color}
                stockColor={vehicle.personal?.stockColor}
                tuning={vehicle.personal?.tuning}
                appearance={vehicle.personal}
                name={vehicle.name}
                image={vehicle.image}
              />
            )}
            {onDisplay && (
              <GameButton
                className="game-button-soft showroom-shop-view"
                onClick={() => setOrbitVehicle(live ? vehicle.id : null)}
              >
                {live ? <Box size={17} aria-hidden /> : <Camera size={17} aria-hidden />}
                {live ? "Putar model" : "Lihat di showroom"}
              </GameButton>
            )}
          </div>
          <div className="showroom-shop-sidebar">
            <div className="showroom-shop-top">
              <strong>
                {(exhibit && motorZone(exhibit.floor, exhibit.stand)) ?? SHOWROOM_NAME}
                {exhibit && ` · Lt. ${exhibit.floor}`}
              </strong>
              {cashBadge}
            </div>
            <section className="showroom-shop-detail" aria-label={vehicle.name}>
              <div className="showroom-shop-info">
                <VehicleSpecs vehicle={vehicle} />
                {offer?.blurb && <p className="showroom-shop-blurb">{offer.blurb}</p>}
              </div>
              {status}
              {actions}
            </section>
            <nav
              className="showroom-shop-models"
              aria-label="Koleksi Cung Motor"
              onWheel={(event) => {
                if (event.ctrlKey || event.shiftKey || event.deltaX) return;
                event.currentTarget.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
              }}
            >
              {vehicleChoices(vehicles)}
            </nav>
          </div>
        </div>
      ) : (
        <div className="showroom-shop-gear-page">
          <div className="showroom-shop-top">
            <strong>Perlengkapan</strong>
            {cashBadge}
          </div>
          {quote && (
            <ShowroomGearCatalog
              data={quote}
              busy={pending || !!order}
              onBuy={startPurchase}
              onSelect={() => setNotice("")}
              status={status}
              notice={notice}
              actions={order || !quote.garasi.hasWarung ? actions : null}
              onEquip={(kind, id) => {
                setNotice("");
                void equipShowroomGear(kind, id);
              }}
            />
          )}
          {!quote && (
            <div className="showroom-shop-gear-footer">
              {status}
              {actions}
            </div>
          )}
        </div>
      )}
    </VehicleCollectionScreen>
  );
}
