import { useEffect, useState } from "react";
import { GameChoice } from "@/ui/game-ui/GamePrimitives";
import { AlertTriangle, LockKeyhole, Navigation, Star, Wrench } from "lucide-react";
import { ProductArt } from "@/game/warung/ProductArt";
import type { DeliveryOrderItem } from "@/game/delivery/model";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { useWarung } from "@/game/warung/store";
import { rupiah } from "@/game/warung/model";
import { deliveryCommand, useDelivery } from "@/game/delivery/store";
import { deliverySecondsLeft } from "@/game/delivery/model";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import "./delivery-panel.css";

const SECTIONS = [
  { id: "orders", label: "Pesanan", art: <PhoneAppArtwork kind="tokocung" /> },
  { id: "fleet", label: "Armada", art: <HudMenuArtwork kind="delivery" /> },
  { id: "couriers", label: "Kurir", art: <PhoneAppArtwork kind="ojek" /> },
  { id: "income", label: "Hasil", art: <PhoneAppArtwork kind="notes" /> },
] as const;

function OrderItems({ items }: { items: DeliveryOrderItem[] }) {
  return (
    <ul className="delivery-items">
      {items.map((item) => (
        <li key={item.itemId}>
          <ProductArt id={item.itemId} size={38} />
          {item.name} <b>×{item.qty}</b>
        </li>
      ))}
    </ul>
  );
}

export function DeliveryPanel() {
  const data = useWarung((s) => s.data);
  const delivery = data?.delivery;
  const warung = data?.warung;
  const busy = useDelivery((s) => s.busy);
  const error = useDelivery((s) => s.error);
  const setActiveSelfOrderId = useDelivery((s) => s.setActiveSelfOrderId);
  const setSheet = useHud((s) => s.setSheet);

  const [section, setSection] = useState<(typeof SECTIONS)[number]["id"]>("orders");
  // null = untouched: a single ready parcel is then picked for the player.
  const [pickedOrders, setPickedOrders] = useState<number[] | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | "">("");
  const [selectedCourierId, setSelectedCourierId] = useState<number | "self">("self");
  const [cancelling, setCancelling] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    void deliveryCommand("delivery_read");
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!warung || !delivery) {
    return (
      <div className="delivery-panel">
        <p className="delivery-muted">Memuat data pengantaran...</p>
      </div>
    );
  }

  if (!delivery.unlocked) {
    return (
      <div className="warung-scene delivery-scene">
        <img src="/assets/beginner-guide/jalanan.webp" alt="" />
        <div>
          <h4>
            <LockKeyhole size={20} aria-hidden /> Terbuka di Lv. 2
          </h4>
          <p>Naikkan level warung untuk mulai mengantar dengan motor.</p>
          <span className="delivery-badge">
            {warung.levelName} · Lv. {warung.level}
          </span>
          <details>
            <summary>Armada per level</summary>
            <p>Lv. 2 Motor · Lv. 3 Viar · Lv. 4 Dua Viar, dua motor dan kurir · Lv. 5 Truk</p>
          </details>
        </div>
      </div>
    );
  }

  const preparedOrders = delivery.orders.filter((o) => o.status === "PREPARED");
  const selectedOrders = (
    pickedOrders ?? (preparedOrders.length === 1 ? [preparedOrders[0]!.id] : [])
  ).filter((id) => preparedOrders.some((o) => o.id === id));
  const pendingOrders = delivery.orders.filter((o) => o.status === "PENDING");
  const transitOrders = delivery.orders.filter(
    (o) => o.status === "DISPATCHED" || o.status === "IN_TRANSIT",
  );
  const idleVehicles = delivery.vehicles.filter((v) => v.status === "IDLE");
  const selectedBoxes = delivery.orders
    .filter((o) => selectedOrders.includes(o.id))
    .reduce((total, o) => total + o.boxes, 0);
  const idleCouriers = delivery.couriers.filter((c) => c.status === "IDLE");
  const courier = idleCouriers.find((c) => c.id === selectedCourierId);
  // Truk: kurir harus Supir Truk; antar sendiri butuh minimal satu kurir terdaftar (aturan server).
  const canDriveTruck = courier
    ? courier.role === "supir_truk"
    : !delivery.rules.require_truck_courier || delivery.couriers.length > 0;
  // Kurir jalan sekali; antar sendiri boleh bolak-balik, asal tiap paket muat.
  const minCapacity = courier
    ? selectedBoxes
    : Math.max(
        0,
        ...preparedOrders.filter((o) => selectedOrders.includes(o.id)).map((o) => o.boxes),
      );
  const fitVehicles = idleVehicles
    .filter((v) => v.capacity >= minCapacity && (v.type !== "truk" || canDriveTruck))
    .sort((a, b) => a.capacity - b.capacity);
  // Tanpa pilihan pemain, pakai kendaraan terkecil yang muat.
  const vehicle =
    fitVehicles.find((v) => v.id === selectedVehicleId) ??
    fitVehicles.find((v) => v.capacity >= selectedBoxes) ??
    fitVehicles.at(-1);
  const unpaidCouriers = delivery.couriers.filter((c) => c.lastPaidDay !== delivery.payDay);

  const active = section === "couriers" && !delivery.rules.max_couriers ? "orders" : section;
  const hasOrders =
    delivery.chats.length + pendingOrders.length + preparedOrders.length + transitOrders.length > 0;
  const checkOrders = (
    <button
      type="button"
      className={`delivery-btn ${hasOrders ? "delivery-btn--secondary" : "delivery-btn--primary"}`}
      disabled={busy}
      onClick={() => void deliveryCommand("delivery_request_chat")}
    >
      Cek pesanan
    </button>
  );

  const toggleSelectOrder = (id: number) => {
    setPickedOrders(
      selectedOrders.includes(id)
        ? selectedOrders.filter((x) => x !== id)
        : selectedOrders.length < delivery.rules.max_orders_per_trip
          ? [...selectedOrders, id]
          : selectedOrders,
    );
  };

  // Tolak minta ketukan kedua, karena pesanannya hilang.
  const cancelButton = (id: number) => (
    <button
      type="button"
      className="delivery-btn delivery-btn--warn"
      disabled={busy}
      onClick={() => {
        if (cancelling !== id) return setCancelling(id);
        setCancelling(null);
        void deliveryCommand("delivery_cancel", { orderId: id });
      }}
    >
      {cancelling === id ? "Yakin tolak? Stok kembali" : "Tolak pesanan"}
    </button>
  );

  const handleDispatch = async () => {
    if (!selectedOrders.length || !vehicle) return;
    const ok = await deliveryCommand("delivery_dispatch", {
      orderIds: selectedOrders,
      vehicleId: vehicle.id,
      ...(courier ? { courierId: courier.id } : {}),
    });
    if (ok) {
      setPickedOrders(null);
      setSelectedVehicleId("");
      setSelectedCourierId("self");
      if (!courier) {
        setActiveSelfOrderId(selectedOrders[0]!);
        const game = useGame.getState();
        game.setWaypoint("delivery-target");
        game.setToast("📦 Ikuti panah ke paketnya di depan warungmu, lalu antar ke pelanggan.");
        setSheet(null);
      }
    }
  };

  return (
    <div className="delivery-panel">
      {error && (
        <div className="delivery-badge delivery-badge--warn" role="alert">
          {error}
        </div>
      )}

      <div
        className="warung-manager-switch warung-manager-switch--operations"
        role="group"
        aria-label="Pesan antar"
      >
        {SECTIONS.map(({ id, label, art }) =>
          id === "couriers" && !delivery.rules.max_couriers ? null : (
            <button
              key={id}
              type="button"
              aria-pressed={active === id}
              onClick={(event) => {
                setSection(id);
                event.currentTarget.closest(".warung-manager-body")?.scrollTo({ top: 0 });
              }}
            >
              {art}
              <span>
                {label}
                {id === "orders" && delivery.chats.length > 0 && ` (${delivery.chats.length})`}
              </span>
            </button>
          ),
        )}
      </div>
      {active === "fleet" && (
        <section className="delivery-section">
          <div className="delivery-section-header">
            <h4>
              {idleVehicles.length}/{delivery.vehicles.length} siap
            </h4>
            <span className="delivery-badge">
              Maks. {delivery.rules.max_orders_per_trip} pesanan sekali jalan
            </span>
          </div>
          <div className="delivery-grid">
            {delivery.vehicles.map((v) => (
              <div key={v.id} className="delivery-card">
                <div className="delivery-card-title">
                  <span className="delivery-vehicle">
                    {v.type === "motor" ? (
                      <PhoneAppArtwork kind="ojek" />
                    ) : (
                      <HudMenuArtwork kind="delivery" />
                    )}
                    {v.label}
                  </span>
                  <span
                    className={`delivery-badge ${
                      v.status === "BROKEN"
                        ? "delivery-badge--warn"
                        : v.status === "IDLE"
                          ? "delivery-badge--ok"
                          : ""
                    }`}
                  >
                    {v.status === "IDLE" ? "Siap" : v.status === "BUSY" ? "Di jalan" : "Rusak"}
                  </span>
                </div>
                <div className="delivery-muted">
                  {v.capacity} dus · Kondisi {v.condition}%
                </div>
                <div className="warung-meter" aria-hidden>
                  <span style={{ width: `${v.condition}%` }} />
                </div>
                {(v.status === "BROKEN" || v.condition < 85) && v.status !== "BUSY" && (
                  <button
                    type="button"
                    className="delivery-btn delivery-btn--warn"
                    disabled={busy}
                    onClick={() => void deliveryCommand("delivery_repair", { vehicleId: v.id })}
                  >
                    <Wrench size={14} aria-hidden /> Servis
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {active === "orders" && !hasOrders && (
        <div className="warung-scene delivery-scene">
          <img src="/assets/beginner-guide/jalanan.webp" alt="" />
          <div>
            <h4>Belum ada pesanan</h4>
            <p>Pesanan masuk saat warung buka dan stok tersedia.</p>
            {checkOrders}
          </div>
        </div>
      )}
      {active === "orders" &&
        delivery.chats.map((chat) => {
          const left = deliverySecondsLeft(chat.expiresAt, now);
          return (
            <div key={chat.id} className="delivery-card delivery-request">
              <div className="delivery-card-title">
                <span>
                  {chat.npcName} · {chat.area === "kota" ? "Kota" : "Kampung"}
                </span>
                <span className="delivery-badge">{left} dtk</span>
              </div>
              <OrderItems items={chat.items} />
              <div className="delivery-muted">
                {chat.boxes} dus · {rupiah(chat.goodsTotal)} + ongkir {rupiah(chat.ongkir)}
              </div>
              <details>
                <summary>
                  <PhoneAppArtwork kind="cungchat" /> Baca pesan
                </summary>
                <p>{chat.message}</p>
              </details>
              <div className="delivery-actions">
                <button
                  type="button"
                  className="delivery-btn delivery-btn--primary"
                  disabled={busy}
                  onClick={() => void deliveryCommand("delivery_accept", { chatId: chat.id })}
                >
                  Terima
                </button>
                <button
                  type="button"
                  className="delivery-btn delivery-btn--secondary"
                  disabled={busy}
                  onClick={() => void deliveryCommand("delivery_reject", { chatId: chat.id })}
                >
                  Tolak
                </button>
              </div>
            </div>
          );
        })}

      {active === "orders" && (pendingOrders.length > 0 || preparedOrders.length > 0) && (
        <section className="delivery-section">
          {pendingOrders.map((o) => (
            <div key={o.id} className="delivery-card">
              <div className="delivery-card-title">
                <span>
                  #{o.id} {o.npcName} ({o.boxes} dus)
                </span>
                <span className="delivery-badge">Perlu disiapkan</span>
              </div>
              <div className="delivery-muted">{o.addressLabel}</div>
              <OrderItems items={o.items} />
              <div className="delivery-actions">
                <button
                  type="button"
                  className="delivery-btn delivery-btn--primary"
                  disabled={busy}
                  onClick={() => {
                    setCancelling(null);
                    void deliveryCommand("delivery_prepare", { orderId: o.id });
                  }}
                >
                  Siapkan paket
                </button>
                {cancelButton(o.id)}
              </div>
            </div>
          ))}

          {preparedOrders.length > 0 && (
            <div className="delivery-dispatch-bar">
              <strong>Siap kirim · {selectedOrders.length} dipilih</strong>
              {preparedOrders.map((o) => {
                const checked = selectedOrders.includes(o.id);
                return (
                  <div
                    key={o.id}
                    className={`delivery-card delivery-ready ${checked ? "delivery-card--selected" : ""}`}
                  >
                    <label className="delivery-card-title">
                      <span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectOrder(o.id)}
                        />
                        #{o.id} {o.npcName} ({o.boxes} dus)
                      </span>
                      <span className="delivery-badge">Ongkir {rupiah(o.ongkir)}</span>
                      <span className="delivery-muted">{o.addressLabel}</span>
                    </label>
                    {cancelButton(o.id)}
                  </div>
                );
              })}

              <span className="delivery-muted">Kendaraan</span>
              {fitVehicles.length ? (
                <GameChoice
                  label="Pilih kendaraan"
                  options={fitVehicles.map((v) => ({
                    value: String(v.id),
                    label: `${v.label} · ${v.capacity} dus${v.setoranPercent ? ` · setoran ${v.setoranPercent}% ongkir` : ""}`,
                  }))}
                  value={vehicle ? String(vehicle.id) : null}
                  onChange={(id) => setSelectedVehicleId(Number(id))}
                />
              ) : (
                <span className="delivery-muted">
                  {idleVehicles.length
                    ? `Tidak ada kendaraan siap yang cocok untuk ${selectedBoxes} dus. Kurangi paket atau ganti pengantar.`
                    : "Semua kendaraan sedang dipakai."}
                </span>
              )}

              {vehicle && selectedBoxes > 0 && (
                <span className="delivery-muted">
                  Muatan {selectedBoxes}/{vehicle.capacity} dus
                  {selectedBoxes > vehicle.capacity && " · perlu bolak-balik"}
                </span>
              )}

              <span className="delivery-muted">Pengantar</span>
              <GameChoice
                label="Pilih pengantar"
                options={[
                  { value: "self", label: "Antar sendiri · bebas komisi, keluar warung" },
                  ...(delivery.rules.max_couriers > 0
                    ? idleCouriers.map((c) => ({
                        value: String(c.id),
                        label: `${c.name} · ${c.role === "supir_truk" ? "Sopir truk" : "Kurir"} · komisi ${c.commissionPercent}%`,
                      }))
                    : []),
                ]}
                value={courier ? String(courier.id) : "self"}
                onChange={(id) => setSelectedCourierId(id === "self" ? "self" : Number(id))}
              />

              <button
                type="button"
                className="delivery-btn delivery-btn--accent"
                disabled={busy || !selectedOrders.length || !vehicle}
                onClick={() => void handleDispatch()}
              >
                {selectedOrders.length ? "Kirim paket" : "Pilih paket dulu"}
              </button>
            </div>
          )}
        </section>
      )}

      {active === "orders" && transitOrders.length > 0 && (
        <section className="delivery-section">
          <div className="delivery-section-header">
            <h4>
              <HudMenuArtwork kind="delivery" /> Di jalan ({transitOrders.length})
            </h4>
          </div>
          {transitOrders.map((o) => {
            const etaLeft = deliverySecondsLeft(o.etaAt, now);
            return (
              <div key={o.id} className="delivery-card">
                <div className="delivery-card-title">
                  <span>
                    #{o.id} {o.npcName}
                  </span>
                  <span className="delivery-badge">
                    {o.assignedSelf
                      ? "Antar sendiri"
                      : etaLeft > 0
                        ? `Kurir (${etaLeft} dtk)`
                        : "Tiba, menghitung…"}
                  </span>
                </div>
                <div className="delivery-muted">
                  Tujuan: {o.addressLabel} · Total {rupiah(o.goodsTotal + o.ongkir)}
                </div>
                {o.gimmick && (
                  <div className="delivery-badge delivery-badge--warn">
                    <AlertTriangle size={12} aria-hidden /> {o.gimmick.label}: {o.gimmick.text}
                  </div>
                )}
                {o.assignedSelf && (
                  <div className="delivery-muted">
                    {o.status === "DISPATCHED"
                      ? "Ambil paket di depan warung."
                      : `Serahkan ke ${o.npcName} di depan rumah.`}
                  </div>
                )}
                {o.assignedSelf && (
                  <div className="delivery-actions">
                    <button
                      type="button"
                      className="delivery-btn delivery-btn--secondary"
                      onClick={() => {
                        setActiveSelfOrderId(o.id);
                        useGame.getState().setWaypoint("delivery-target");
                        setSheet(null);
                      }}
                    >
                      <Navigation size={14} aria-hidden /> Lihat rute
                    </button>
                    <button
                      type="button"
                      className="delivery-btn delivery-btn--warn"
                      disabled={busy}
                      onClick={() => void deliveryCommand("delivery_recall", { orderId: o.id })}
                    >
                      Batalkan antar sendiri
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {active === "orders" && hasOrders && checkOrders}
      {active === "couriers" && (
        <section className="delivery-section">
          <div className="delivery-section-header">
            <h4>
              Kurir ({delivery.couriers.length}/{delivery.rules.max_couriers})
            </h4>
            {delivery.couriers.length > 0 && (
              <button
                type="button"
                className="delivery-btn delivery-btn--primary"
                disabled={busy || unpaidCouriers.length === 0}
                onClick={() => void deliveryCommand("delivery_courier_pay")}
              >
                {unpaidCouriers.length
                  ? `Bayar gaji (${rupiah(unpaidCouriers.reduce((t, c) => t + c.dailySalary, 0))})`
                  : "Gaji hari ini lunas"}
              </button>
            )}
          </div>
          {delivery.rules.require_truck_courier && (
            <p className="delivery-muted">Truk butuh minimal satu kurir atau sopir.</p>
          )}
          <div className="delivery-grid">
            {delivery.couriers.map((c) => (
              <div key={c.id} className="delivery-card">
                <div className="delivery-card-title">
                  <span>{c.name}</span>
                  <span
                    className={`delivery-badge ${
                      c.status === "SICK"
                        ? "delivery-badge--warn"
                        : c.status === "IDLE"
                          ? "delivery-badge--ok"
                          : ""
                    }`}
                  >
                    {c.status === "IDLE" ? "Siap" : c.status === "DELIVERING" ? "Antar" : "Sakit"}
                  </span>
                </div>
                <div className="delivery-muted">
                  {c.role === "supir_truk" ? "Sopir truk" : "Kurir"} · {rupiah(c.dailySalary)}/hari
                  <br />
                  Komisi {c.commissionPercent}% · Mood {c.mood}%
                </div>
                {c.status !== "DELIVERING" && (
                  <button
                    type="button"
                    className="delivery-btn delivery-btn--secondary"
                    disabled={busy}
                    onClick={() =>
                      void deliveryCommand("delivery_courier_fire", { courierId: c.id })
                    }
                  >
                    Berhentikan
                  </button>
                )}
              </div>
            ))}
          </div>
          {delivery.couriers.length < delivery.rules.max_couriers && (
            <div className="delivery-actions">
              <button
                type="button"
                className="delivery-btn delivery-btn--secondary"
                disabled={busy}
                onClick={() => void deliveryCommand("delivery_courier_hire", { role: "kurir" })}
              >
                Rekrut kurir · Rp15.000
              </button>
              {warung.level >= 5 && (
                <button
                  type="button"
                  className="delivery-btn delivery-btn--secondary"
                  disabled={busy}
                  onClick={() =>
                    void deliveryCommand("delivery_courier_hire", { role: "supir_truk" })
                  }
                >
                  Rekrut sopir truk · Rp35.000
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {active === "income" && (
        <section className="delivery-section">
          <div className="delivery-section-header">
            <h4>Hasil antar</h4>
            <span className="delivery-badge">
              <Star size={15} fill="#ffa415" aria-hidden /> {delivery.rating.average} (
              {delivery.rating.count} ulasan)
            </span>
          </div>
          <div className="delivery-economy-row">
            <div className="delivery-stat">
              <span className="delivery-muted">Pemasukan</span>
              <strong>{rupiah(delivery.economy.income)}</strong>
            </div>
            <div className="delivery-stat">
              <span className="delivery-muted">Gaji &amp; servis</span>
              <strong>{rupiah(delivery.economy.opex)}</strong>
            </div>
            <div className="delivery-stat">
              <span className="delivery-muted">Hasil bersih</span>
              <strong>{rupiah(delivery.economy.net)}</strong>
            </div>
          </div>
          {delivery.rating.recent.length > 0 && (
            <div className="delivery-card-title">
              <span>{delivery.rating.recent[0]!.comment}</span>
              <span className="delivery-badge">
                <Star size={15} fill="#ffa415" aria-hidden /> {delivery.rating.recent[0]!.stars}
              </span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
