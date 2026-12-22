import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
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
import { HudBalance } from "./HudBalance";
import { PurchaseConfirmation } from "./PurchaseConfirmation";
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
  image: string | undefined;
};

export function ShowroomPanel({ gear = false }: { gear?: boolean }) {
  const [selected, setSelected] = useState<string>(useShowroomShop.getState().selected);
  const [quoteState, setQuoteState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [order, setOrder] = useState<Purchase | null>(null);
  const [buying, setBuying] = useState(false);
  const [purchaseError, setPurchaseError] = useState("");
  const [receipt, setReceipt] = useState("");
  useEffect(() => {
    if (!receipt) return;
    const timer = window.setTimeout(() => setReceipt(""), 2500);
    return () => window.clearTimeout(timer);
  }, [receipt]);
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
  const vehicles = showroomVehicles(quote, ojek);
  const vehicle = vehicles.find((item) => item.id === selected) ?? vehicles[0]!;
  const offer = vehicle.item;
  const cash = quote?.garasi.cash;
  const owned = vehicle.owned;
  const canPay = (price: number) =>
    Boolean(quote?.garasi.hasWarung && cash != null && cash >= price);
  const pending = buying || busy;
  const gearKind = order?.kind === "helmet" || order?.kind === "jacket" ? order.kind : null;
  const validOrder =
    order &&
    (gearKind
      ? quote?.catalog[gearKind].some(
          (item) => item.id === order.id && item.price === order.price,
        ) &&
        !quote.garasi.owned.some((item) => item.kind === order.kind && item.itemId === order.id)
      : vehicle.id === order.id &&
        vehicle.kind === order.kind &&
        offer?.price === order.price &&
        !owned &&
        !vehicle.blocked &&
        vehicle.replaces === order.replaces);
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
    image = vehicle.image,
  ) {
    if (kind === "display" || pending || !canPay(price)) return;
    setReceipt("");
    setPurchaseError("");
    setOrder({
      kind,
      id,
      name,
      price,
      requestId: createId(),
      image,
      slot: vehicle.slot,
      replaces: gear ? undefined : vehicle.replaces,
    });
  }

  async function confirmPurchase() {
    if (!order || pending || !validOrder || !canPay(order.price)) return;
    setPurchaseError("");
    setBuying(true);
    try {
      if (await purchaseShowroomItem(order.kind, order.id, order.requestId, order.slot)) {
        setReceipt(gearKind ? `${order.name} dibeli dan dipakai` : `${order.name} masuk Garasi`);
        setOrder(null);
      } else {
        const reason =
          order.kind === "motor"
            ? useOjek.getState().error
            : order.kind === "niaga"
              ? useWarung.getState().error
              : useGarasi.getState().error;
        setPurchaseError(reason || "Pembelian gagal. Coba lagi.");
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
          setReceipt("");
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

  const shortfall =
    vehicleView && offer && !owned && cash != null && cash < offer.price
      ? `Kas usaha kurang ${rupiah(offer.price - cash)}.`
      : null;
  const feedback = (vehicleView && !owned && vehicle.blocked) || shortfall;
  const actions = (
    <>
      {feedback && (
        <p className="showroom-shop-feedback" aria-live="polite">
          {feedback}
        </p>
      )}
      <div className="showroom-shop-actions">
        {vehicleView && owned ? (
          <GameButton onClick={() => setSheet("garasi")} disabled={pending}>
            Buka Garasi
          </GameButton>
        ) : vehicleView && !offer && quote ? null : quote && !quote.garasi.hasWarung ? (
          <GameButton onClick={() => setSheet("warung")}>Buka Warungku</GameButton>
        ) : vehicleView && offer ? (
          <GameButton
            aria-haspopup="dialog"
            aria-label={`Beli ${vehicle.name} ${rupiah(offer.price)}`}
            onClick={() => startPurchase(vehicle.kind, vehicle.id, vehicle.name, offer.price)}
            disabled={pending || !!vehicle.blocked || !canPay(offer.price)}
          >
            <PurchaseAmount amount={offer.price} iconClassName="showroom-shop-payment-icon" />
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

  const successToast = receipt && (
    <div className="showroom-receipt" role="status">
      <Check size={15} strokeWidth={3} aria-hidden />
      {receipt}
    </div>
  );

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
      closeDisabled={!!order}
    >
      {vehicleView ? (
        <div className="showroom-shop-layout">
          <div
            className="showroom-shop-showcase"
            ref={setStage}
            data-showroom-live={live || undefined}
          >
            {successToast}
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
            {successToast}
            {cashBadge}
          </div>
          {quote && (
            <ShowroomGearCatalog
              data={quote}
              busy={pending || !!order}
              onBuy={startPurchase}
              status={status}
              actions={!quote.garasi.hasWarung ? actions : null}
              onEquip={(kind, id) => {
                setReceipt("");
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
      {order && (
        <PurchaseConfirmation
          className="showroom-order"
          total={order.price}
          busy={buying}
          disabled={pending || !validOrder || !canPay(order.price)}
          error={
            purchaseError ||
            (buying
              ? null
              : !validOrder
                ? "Penawaran berubah. Tutup dan pilih kembali barang."
                : !canPay(order.price)
                  ? "Kas usaha tidak cukup."
                  : null)
          }
          summary={
            buying
              ? "Menunggu konfirmasi…"
              : cash != null && `Sisa kas usaha ${rupiah(cash - order.price)}`
          }
          onClose={() => setOrder(null)}
          onPay={confirmPurchase}
        >
          <div className="showroom-order-item">
            {order.image ? <img src={order.image} alt="" /> : <CarFront aria-hidden size={50} />}
            <strong>{order.name}</strong>
          </div>
          {order.replaces && <p>Menggantikan {order.replaces}</p>}
          {gearKind && <p>Langsung dipakai setelah dibeli</p>}
        </PurchaseConfirmation>
      )}
    </VehicleCollectionScreen>
  );
}
