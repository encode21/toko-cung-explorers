import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  Armchair,
  CarFront,
  Check,
  ChevronRight,
  CloudFog,
  Coffee,
  Utensils,
  House,
  MapPin,
  Mountain,
  SkipForward,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { useChannels, connectionId } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { useModernHud } from "@/state/game-settings";
import { useHud } from "@/state/hud-store";
import { showSpending } from "@/state/spending";
import { consumeMeal, declineHorse, leaveBromo, order, syncWallet } from "@/game/bromo/actions";
import { horseRide, RIDE_SECONDS } from "@/game/bromo/horse";
import { isBromoSeat, horseRoutes, rental, rentals, stalls, type Stall } from "@/game/bromo/places";
import { useSceneTime } from "@/game/time/scene-time";
import { useBromoTrip } from "@/game/bromo/trip";
import { TOLL_FARE } from "@/game/bromo/toll";
import { atPost, canExploreBromo, checkpoints, inBromo, landmarks, post } from "@/game/bromo/model";
import { returnToSpawn, useRecovery } from "@/game/player/recovery";
import { activePair } from "@/game/mobility/model";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import { standsInJeep, vehicleFor } from "@/game/vehicles/model";
import { boardVehicle, changeSeat, renderedVehicles } from "@/game/vehicles/runtime";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { useNet } from "@/net/net-store";
import { GameButton, GameModal } from "../game-ui/GamePanel";
import { NpcDialogueShell } from "../dialogue/NpcDialogueShell";
import { npcAppearance } from "../dialogue/npc-appearance";
import { useMobileHudLayout } from "@/hooks/use-mobile-hud";
import { HudActionMenu } from "./HudActionMenu";
import { CampingButton, CampingHud } from "./CampingHud";
import { BromoMenuArt } from "./BromoMenuArt";
import "./bromo.css";

type Person = { id: string; name: string };
type Rental = {
  carId: string | null;
  canLeave?: boolean;
  trip: string | null;
  revision: number;
  price: number;
  paid: boolean;
  split: boolean;
  party: (Person & { amount: number | null; me: boolean; driver: boolean })[];
  others: Person[];
  wait: number;
  driverOnline: boolean;
  cash: number | null;
  savings: number;
};
const money = (amount: number) => "Rp" + amount.toLocaleString("id-ID");

const distanceLabel = (meters: number) =>
  meters < 1000
    ? Math.round(meters) + " m"
    : (meters / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " km";
const mealLabels = {
  Drink: "Minum kopi",
  EatNoodles: "Makan mi",
  EatBakso: "Makan bakso",
  EatCorn: "Makan jagung",
  EatSatay: "Makan sate",
};

const closePanel = () => useBromoTrip.setState({ panel: null, stall: null });

function Balance({ wallet }: { wallet: Rental }) {
  return (
    <div className="bromo-balance">
      <Wallet size={16} aria-hidden />
      {wallet.cash === null ? "Tabungan" : "Kas usaha"}
      <b>{money(wallet.cash ?? wallet.savings)}</b>
    </div>
  );
}

function StallMenu({ stall, wallet }: { stall: Stall; wallet: Rental | undefined }) {
  const busy = useBromoTrip((s) => s.ordering);
  const error = useBromoTrip((s) => s.orderError);
  return (
    <GameModal
      className="game-light bromo-dialog"
      title={stall.title}
      onClose={() => !busy && closePanel()}
      footer={
        <>
          <GameButton className="game-button-soft" disabled={busy} onClick={closePanel}>
            Batal
          </GameButton>
          <GameButton
            disabled={busy}
            aria-label={`Beli · ${money(stall.price)}`}
            onClick={() => void order(stall)}
          >
            {busy ? "Memproses…" : <PurchaseAmount amount={stall.price} />}
          </GameButton>
        </>
      }
    >
      <div className="bromo-dish">
        <BromoMenuArt label={stall.label} />
        <div>
          <h3>{stall.label === "Kopi" ? "Kopi panas" : stall.label}</h3>
          <p>{"description" in stall && stall.description}</p>
        </div>
      </div>
      {wallet ? (
        <Balance wallet={wallet} />
      ) : (
        <p>Dibayar dari Kas usaha atau Tabungan jika belum punya warung.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </GameModal>
  );
}

function HorseOffer() {
  const busy = useBromoTrip((s) => s.ordering);
  const error = useBromoTrip((s) => s.orderError);
  const route = useBromoTrip((s) => horseRoutes.find((r) => r.stall === s.stall));
  if (!route) return null;
  const { keeper, stall, origin, downhill } = route;
  return (
    <NpcDialogueShell
      name={keeper.name}
      role={origin}
      avatar={npcAppearance(keeper.id, keeper.avatar)}
      onClose={declineHorse}
      busy={busy}
      footer={
        <div className="npc-dialogue-actions">
          <button
            type="button"
            className="npc-dialogue-secondary"
            disabled={busy}
            onClick={declineHorse}
          >
            Tidak
          </button>
          <button
            type="button"
            className="npc-dialogue-next"
            disabled={busy}
            aria-label={`${downhill ? "Ya, turun" : "Ya, naik"} · ${money(stall.price)}`}
            onClick={() => void order(stall)}
          >
            {busy ? "Memproses…" : <PurchaseAmount amount={stall.price} />}
          </button>
        </div>
      }
    >
      <p className="npc-dialogue-line">
        {keeper.lines[0]} Ongkosnya <b>{money(stall.price)}</b> sekali jalan.
      </p>
      <p className="npc-dialogue-progress">
        Dibayar dari Kas usaha atau Tabungan kalau belum punya warung.
      </p>
      {error && (
        <p className="npc-dialogue-error" role="alert">
          {error}
        </p>
      )}
    </NpcDialogueShell>
  );
}

/** Returning the jeep ends the rental for the whole party, so it asks first. */
function ReturnJeep({
  busy,
  occupied,
  shared,
  onReturn,
}: {
  busy: boolean;
  occupied: boolean;
  shared: boolean;
  onReturn: () => void;
}) {
  const [asking, ask] = useState(false);
  if (!asking || occupied)
    return (
      <>
        {occupied && <p>Semua penumpang harus turun dulu.</p>}
        <GameButton disabled={busy || occupied} onClick={() => ask(true)}>
          Kembalikan jip
        </GameButton>
      </>
    );
  return (
    <>
      <p role="status">
        {shared ? "Sewa berakhir untuk seluruh rombongan" : "Sewa akan berakhir"} dan jip langsung
        hilang. Lanjutkan?
      </p>
      <GameButton disabled={busy} onClick={onReturn}>
        Ya, kembalikan
      </GameButton>
      <GameButton className="game-button-soft" disabled={busy} onClick={() => ask(false)}>
        Batal
      </GameButton>
    </>
  );
}

/** Every checkpoint reached on this visit, nearest first. */
function CheckpointPicker({ room }: { room: string }) {
  const [passed, setPassed] = useState<string[]>();
  const pos = useGame((s) => s.playerPos);
  const vehicleId = useBromoTrip((s) => s.vehicleId);
  const model = useMobility((s) => s.vehicles?.find((v) => v.id === vehicleId)?.model);
  useEffect(() => {
    let live = true;
    worldRequest<{ passed?: string[] }>("bromo", { action: "saved", room, connectionId })
      .then((r) => r.passed ?? [])
      .catch(() => [])
      .then((ids) => live && setPassed(ids));
    return () => {
      live = false;
    };
  }, [room]);
  const known = (passed ?? []).filter((id) => id !== "jemplang" && Object.hasOwn(checkpoints, id));
  const distance = (id: string) =>
    Math.hypot(pos[0] - checkpoints[id]![1], pos[2] - checkpoints[id]![3]);
  return (
    <GameModal className="game-light bromo-dialog" title="Pilih checkpoint" onClose={closePanel}>
      <div className="bromo-grid">
        <GameButton
          className="bromo-post"
          onClick={() => {
            closePanel();
            void returnToSpawn([...post]);
          }}
        >
          <House size={20} aria-hidden />
          <span>
            Pos Jemplang<small>Untuk pulang ke Jakarta, pilih Pulang di pos.</small>
          </span>
          <ChevronRight size={18} aria-hidden />
        </GameButton>
        {vehicleId && (
          <GameButton
            onClick={() => {
              closePanel();
              void returnToSpawn();
            }}
          >
            <CarFront size={18} aria-hidden /> Di samping{" "}
            {model === "sport-bike" ? "Trail MX" : model === "cung-raptor" ? "Reptil" : "jip"}
          </GameButton>
        )}
        {!passed ? (
          <p role="status">Memuat checkpoint…</p>
        ) : (
          known
            .sort((a, b) => distance(a) - distance(b))
            .map((id) => {
              const [name, x, y, z] = checkpoints[id]!;
              return (
                <GameButton
                  key={id}
                  className="game-button-soft"
                  onClick={() => {
                    closePanel();
                    void returnToSpawn([x, y, z]);
                  }}
                >
                  <MapPin size={16} aria-hidden />
                  <span>
                    {name}
                    <small>{distanceLabel(distance(id))}</small>
                  </span>
                </GameButton>
              );
            })
        )}
      </div>
    </GameModal>
  );
}

const JEEP_SEATS = [
  "Sopir",
  "Samping sopir",
  "Tengah kiri",
  "Tengah kanan",
  "Belakang kiri",
  "Belakang kanan",
];

/** The renter's party takes any free seat. An invited guest may swap seats but not drive. */
function JeepSeats() {
  const id = useBromoTrip((s) => s.vehicleId);
  const jeep = useMobility((s) =>
    s.vehicles?.find(
      (v) =>
        v.model === "bromo-jeep" &&
        (v.id === id || v.occupants.some((o) => o.connectionId === connectionId)),
    ),
  );
  const busy = useMobility((s) => s.busy);
  const roster = useNet((s) => s.roster);
  if (!jeep) return null;
  const aboard = jeep.occupants.some((s) => s.connectionId === connectionId);
  return (
    <GameModal
      className="game-light bromo-dialog bromo-seat-picker"
      title="Pilih kursi jip"
      onClose={closePanel}
    >
      <div className="bromo-grid bromo-seats">
        {VEHICLE_DEFINITIONS["bromo-jeep"].seats.map((_, seat) => {
          const taken = jeep.occupants.find((s) => s.seat === seat)?.connectionId;
          const standing = standsInJeep(jeep, seat);
          const occupant =
            taken === connectionId ? "Kamu" : roster.find((r) => r.id === taken)?.name;
          return (
            <GameButton
              key={seat}
              aria-current={taken === connectionId ? "true" : undefined}
              aria-label={
                JEEP_SEATS[seat] +
                (standing ? " (berdiri)" : "") +
                (taken ? " · " + (occupant ?? "Terisi") : "")
              }
              disabled={busy || !!taken || (seat === 0 && jeep.id !== id)}
              onClick={() => {
                // An open panel blocks the walk to the door.
                flushSync(closePanel);
                void (aboard ? changeSeat(jeep, seat) : boardVehicle(jeep, "vehicle-mount", seat));
              }}
            >
              {taken === connectionId ? (
                <Check size={16} aria-hidden />
              ) : (
                <Armchair size={16} aria-hidden />
              )}
              <span>
                {JEEP_SEATS[seat]}
                {taken ? <small>{occupant ?? "Terisi"}</small> : standing && <small>Berdiri</small>}
              </span>
            </GameButton>
          );
        })}
      </div>
      <p>Ganti kursi saat jip berhenti.</p>
    </GameModal>
  );
}

export function BromoHud() {
  const room = useChannels((s) => s.lease?.channel);
  const inside = useGame((s) => inBromo(s.playerPos[0], s.playerPos[2]));
  const cafe = useBromoTrip((s) =>
    s.panel === "menu" && /^(malang|jalan)-/.test(s.stall?.id ?? "") ? s.stall : null,
  );
  if (room && cafe) return <StallMenu stall={cafe} wallet={undefined} />;
  return room && inside ? <BromoRental key={room} room={room} /> : null;
}

function BromoRental({ room }: { room: string }) {
  const modern = useModernHud();
  const { mobile } = useMobileHudLayout();
  const [r, set] = useState<Rental>();
  const panel = useBromoTrip((s) => s.panel);
  const talk = useBromoTrip((s) => s.talk);
  const stall = useBromoTrip((s) => s.stall);
  const dish = useBromoTrip((s) => s.portions[0]);
  const mealSeat = useGame((s) => !s.sitting || isBromoSeat(s.sittingBenchId));
  const moving = useRecovery((s) => s.busy);
  const teleporting = useGame((s) => !!s.pendingTeleport);
  const vehicleBusy = useMobility((s) => s.busy);
  const connected = useMobility((s) => !!s.confirmedAt);
  const sitting = useGame((s) => s.sitting);
  const carrying = useMobility((s) => !!activePair(s.carries, connectionId));
  const show = useCallback((on: boolean) => {
    // Background rental updates must not replace an open menu or the journey home.
    const current = useBromoTrip.getState().panel;
    if (current === null || current === "rental")
      useBromoTrip.setState({ panel: on ? "rental" : null });
  }, []);
  const minutes = useSceneTime((s) => Math.floor(s.minutes));
  const [paint, choose] = useState(rentals[0]!.paint);
  const [amount, pledge] = useState("");
  const [busy, block] = useState(false);
  const [error, fail] = useState("");
  const sheet = useHud((s) => s.sheet);
  const pos = useGame((s) => s.playerPos);
  const here = atPost(pos[0], pos[2]);
  const panorama = useBromoTrip((s) => s.panorama);
  const horse = useBromoTrip((s) => s.horse);
  const ride = useMobility((s) => vehicleFor(s.vehicles ?? [], connectionId));
  const jeep = useMobility((s) => s.vehicles?.find((v) => v.id === r?.trip));
  const vehicleId = useMobility(
    (s) =>
      s.vehicles?.find(
        (v) =>
          // A personal ride can appear before the next visit refresh.
          (v.id === (r?.paid ? r.trip : r?.carId) || (!r?.paid && v.mine && v.personal)) &&
          canExploreBromo(v) &&
          inBromo(v.pose.x, v.pose.z),
      )?.id ?? null,
  );
  useEffect(() => {
    useBromoTrip.setState({ vehicleId });
  }, [vehicleId]);
  const summit = !ride && !sheet && Math.hypot(pos[0] + 5610, pos[2] + 9650) < 45;
  useEffect(() => {
    if (!summit) useBromoTrip.setState({ panorama: false });
  }, [summit]);
  useEffect(
    () => () => useBromoTrip.setState({ panorama: false, vehicleId: null, panel: null }),
    [],
  );
  const pending = useRef<"read" | "write" | null>(null);
  const last = useRef<Rental | undefined>(undefined);
  const send = useCallback(
    async (action: string, extra: Record<string, unknown> = {}) => {
      const read = action === "read";
      if (pending.current === "write" || (read && pending.current)) return;
      pending.current = read ? "read" : "write";
      if (!read) {
        block(true);
        fail("");
      }
      try {
        if (action === "leave") {
          await leaveBromo(room);
          closePanel();
          return;
        }
        const prev = last.current;
        const next = await worldRequest<Rental>("bromo", {
          action,
          room,
          connectionId,
          ...(prev?.trip ? { trip: prev.trip } : {}),
          ...extra,
        });
        if (useChannels.getState().lease?.channel !== room || (read && pending.current !== "read"))
          return;
        const me = next.party.find((p) => p.me);
        if (next.paid && (!prev?.paid || prev.trip !== next.trip)) {
          syncWallet(next);
          if (me && !me.driver && me.amount && prev?.trip === next.trip)
            showSpending({
              amount: me.amount,
              wallet: next.cash === null ? "savings" : "cash",
              reason: "Sewa jip Bromo",
            });
          useGame.getState().setToast("Jip siap. Silakan naik bersama.");
          show(false);
          void mobilityCommand("read");
        }
        if (next.trip !== prev?.trip) {
          pledge("");
          if (me && !me.driver && !next.paid) show(true);
        }
        if (action === "return" || action === "decline" || action === "cancel") {
          show(false);
          void mobilityCommand("read");
        }
        if (action === "takeover") void mobilityCommand("read");
        if (!next.trip && prev?.trip) {
          show(false);
          if (read && prev.paid) useGame.getState().setToast("Sewa jip rombonganmu sudah selesai.");
        }
        if (read && !prev) fail("");
        last.current = next;
        set(next);
      } catch (e) {
        if (!read || !last.current)
          fail(e instanceof Error ? e.message : "Belum tersambung ke pos.");
      } finally {
        if (!read || pending.current === "read") {
          pending.current = null;
          block(false);
        }
      }
    },
    [room, show],
  );
  useEffect(() => {
    if (!connected || sitting || teleporting) return;
    const first = setTimeout(() => void send("read"), here ? 250 : 2500);
    const timer = setInterval(
      () => {
        if (here || last.current?.trip || !last.current) void send("read");
      },
      here ? 2500 : 6000,
    );
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [connected, here, send, sitting, teleporting]);
  useEffect(() => {
    if (panel === "menu" || panel === "home" || panel === "rental") {
      fail("");
      void send("read");
    }
  }, [panel, send]);
  const me = r?.party.find((p) => p.me);
  const due =
    (r?.price ?? 0) - (r?.party.reduce((a, p) => a + (p.driver ? 0 : (p.amount ?? 0)), 0) ?? 0);
  const target = landmarks.reduce((a, b) =>
    Math.hypot(pos[0] - a[1], pos[2] - a[2]) < Math.hypot(pos[0] - b[1], pos[2] - b[2]) ? a : b,
  );
  const canOpen = !ride && (here || !!r?.trip);
  const seatedInJeep =
    ride?.model === "bromo-jeep" &&
    ride.occupants.some(
      (o) => o.connectionId === connectionId && (!o.transition || o.transition.phase === "seated"),
    );
  if (sheet) return null;
  const waiting = r?.party.some((p) => p.amount === null);
  const maximum = due + (me?.amount ?? 0);
  const valid = Number.isSafeInteger(+amount) && +amount >= 0 && +amount <= maximum;
  const parked = jeep && atPost(jeep.pose.x, jeep.pose.z);
  const returnJeep = (
    <ReturnJeep
      busy={busy}
      occupied={!!jeep?.occupants.length}
      shared={(r?.party.length ?? 0) > 1}
      onReturn={() => void send("return")}
    />
  );
  const rentalLabel = !r?.trip
    ? "Sewa jip"
    : !r.paid
      ? "Rombongan"
      : me?.driver && here
        ? "Kembalikan jip"
        : "Jip Bromo";
  const location =
    here && ride?.personal && canExploreBromo(ride)
      ? (ride.model === "sport-bike" ? "Trail MX" : "Reptil") + " • Lanjut tanpa sewa"
      : pos[2] > 2380
        ? "Tol • Malang"
        : target[0];
  const home = () => useBromoTrip.setState({ panel: "home", talk: null });
  const close = () => !busy && closePanel();

  function journeyHome() {
    if (ride) {
      return (
        <>
          <p className="bromo-hint">
            {!r?.trip &&
              ride.model !== "bromo-jeep" &&
              pos[2] < -1740 &&
              "Kembali ke Pos Jemplang dan ikuti jalan Malang lewat Ngadas dan Tumpang. "}
            {ride.model === "bromo-jeep"
              ? ride.id !== vehicleId
                ? "Kamu ikut sebagai tamu. Turun dari jip kapan saja, lalu pilih Pulang lagi."
                : "Berhenti dan turun bersama semua penumpang. Penyewa perlu mengembalikan jip sebelum kalian pulang."
              : r?.trip
                ? "Selesaikan rombongan jip terlebih dahulu. Turun dan pilih Pulang untuk melihat langkahnya."
                : `Di Gerbang Tol Pakis, sopir membayar ${money(TOLL_FARE)} di jalur Jakarta. Setelah itu, ikuti tol sampai Gerbang Cawang.`}
          </p>
          <p>
            Untuk pulang tanpa kendaraan, turun di Pos Jemplang lalu pilih <b>Pulang</b>.
          </p>
        </>
      );
    }
    if (moving || teleporting) return <p role="status">Memindahkan…</p>;
    if (sitting)
      return (
        <p>
          Tekan tombol lompat untuk berdiri, lalu pilih <b>Pulang</b> lagi.
        </p>
      );
    if (carrying)
      return (
        <p>
          Selesaikan gendong dulu, lalu pilih <b>Pulang</b> lagi.
        </p>
      );
    if (!r) return !error && <p role="status">Menghubungkan ke pos…</p>;
    if (r.trip && !r.paid) {
      return (
        <>
          <p>
            Rombonganmu belum berangkat.{" "}
            {me?.driver ? "Batalkan rombongan" : "Batalkan keikutsertaanmu"} sebelum pulang.
          </p>
          <GameButton disabled={busy} onClick={() => void send(me?.driver ? "cancel" : "decline")}>
            {me?.driver ? "Batalkan rombongan" : "Batal ikut"}
          </GameButton>
        </>
      );
    }
    if (r.trip && me?.driver && (!jeep || parked)) {
      return (
        <>
          <p className="bromo-hint">Kembalikan jip dulu, lalu lanjutkan pulang.</p>
          {returnJeep}
        </>
      );
    }
    if (r.trip && jeep && !parked) {
      return (
        <>
          <p className="bromo-hint">
            {me?.driver
              ? "Kembalikan jip dari sini, atau kembali ke jip untuk lanjut jalan."
              : "Tunggu penyewa mengembalikan jip, atau kembali ke jip untuk lanjut jalan."}
          </p>
          {me?.driver && returnJeep}
          <GameButton
            disabled={vehicleBusy}
            onClick={() => {
              closePanel();
              void returnToSpawn();
            }}
          >
            <CarFront size={18} aria-hidden /> Ke samping jip
          </GameButton>
        </>
      );
    }
    if (!here) {
      return (
        <>
          <p className="bromo-hint">
            Pulang lewat Pos Jemplang. Kamu akan pindah ke pos dulu tanpa membawa kendaraan.
          </p>
          <GameButton disabled={vehicleBusy} onClick={() => void returnToSpawn([...post])}>
            <MapPin size={18} aria-hidden /> Ke Pos Jemplang
          </GameButton>
        </>
      );
    }
    if (r.trip) {
      return (
        <>
          <p className="bromo-hint">
            Turun dari jip dan tunggu penyewa mengembalikannya. Jika penyewa terputus, cek opsi
            ambil alih di Jip Bromo.
          </p>
          <GameButton onClick={() => useBromoTrip.setState({ panel: "rental" })}>
            Buka Jip Bromo
          </GameButton>
        </>
      );
    }
    if (!r.canLeave)
      return <p>Gunakan kendaraan pribadi dan ikuti jalan ke Gerbang Tol Pakis arah Jakarta.</p>;
    return (
      <>
        <p>Kunjunganmu di Bromo akan selesai. Kamu akan tiba di Jakarta tanpa kendaraan.</p>
        <GameButton disabled={busy || vehicleBusy} onClick={() => void send("leave")}>
          <House size={18} aria-hidden /> {busy ? "Memproses…" : "Ya, kembali ke Jakarta"}
        </GameButton>
      </>
    );
  }

  const compact = mobile && !ride && !horse && !panorama;
  const canCamp = !ride && !horse && !panorama && !panel && !carrying && pos[2] < -460;
  const meal = dish && !ride && !carrying && !horse && !panorama && mealSeat ? dish : null;
  const place = (compact || (modern && !ride) || (!canOpen && !summit)) && (
    <span className="bromo-location" data-walking={!ride || undefined}>
      <Mountain size={17} aria-hidden />
      {here && !ride ? "Pos Jemplang" : location}
    </span>
  );
  const actions = (
    <>
      {horse && (
        <GameButton onClick={() => (horseRide.t = RIDE_SECONDS)}>
          <SkipForward size={16} aria-hidden /> Lewati
        </GameButton>
      )}
      {summit && !horse && (
        <GameButton
          className="bromo-panorama"
          onClick={() => useBromoTrip.setState({ panorama: !panorama })}
          aria-label={panorama ? "Tutup panorama" : "Lihat panorama"}
        >
          <Mountain size={18} aria-hidden />
          {panorama ? "Tutup panorama" : "Panorama"}
        </GameButton>
      )}
      {!panorama && !horse && (
        <>
          {!modern && meal && (
            <GameButton onClick={consumeMeal}>
              {meal.meal === "Drink" ? (
                <Coffee size={17} aria-hidden />
              ) : (
                <Utensils size={17} aria-hidden />
              )}
              {mealLabels[meal.meal]} {meal.left}×
            </GameButton>
          )}
          {canOpen && (
            <GameButton
              className="bromo-hire"
              onClick={() => show(true)}
              aria-label={rentalLabel}
              title={rentalLabel}
            >
              <CarFront size={17} aria-hidden />
              {!r?.trip ? "Sewa jip" : !r.paid ? "Grup jip" : "Jip saya"}
            </GameButton>
          )}
          {!compact && (!modern || ride) && place}
          {seatedInJeep && (
            <GameButton
              className="bromo-switch"
              aria-label="Pindah kursi"
              title="Pindah kursi saat jip berhenti"
              disabled={
                vehicleBusy || Math.abs((renderedVehicles.get(ride.id) ?? ride.pose).speed) >= 0.8
              }
              onClick={() => useBromoTrip.setState({ panel: "seats" })}
            >
              <Armchair size={17} aria-hidden /> Kursi
            </GameButton>
          )}
          {canCamp && <CampingButton compact={compact} />}
          <GameButton className="bromo-home" onClick={home} aria-label="Pulang ke Jakarta">
            <House size={16} aria-hidden /> {compact ? "Pulang ke Jakarta" : "Pulang"}
          </GameButton>
        </>
      )}
    </>
  );

  return (
    <>
      {talk && !panel && (
        <div className="bromo-talk" role="status" key={talk.id + talk.turn}>
          <b>{talk.name}</b>
          <p>{talk.text}</p>
        </div>
      )}
      {horse && <div className="bromo-film" />}
      {canCamp && <CampingHud />}
      {modern && meal && !panel && (
        <button
          type="button"
          className="bromo-meal"
          data-hud-control
          aria-label={`${mealLabels[meal.meal]}, sisa ${meal.left} kali`}
          onClick={consumeMeal}
        >
          <BromoMenuArt
            label={stalls.find((s) => "meal" in s && s.meal === meal.meal)?.label ?? ""}
          />
          <b>{meal.left}×</b>
          <span className="hud-action-caption">{mealLabels[meal.meal]}</span>
        </button>
      )}
      {compact ? (
        <HudActionMenu className="bromo-trip" label="Menu Bromo" shortcuts={place}>
          {actions}
        </HudActionMenu>
      ) : (
        <div
          className="bromo-hud bromo-trip"
          data-panorama={panorama || horse || undefined}
          data-walking={(modern && !ride && !horse && !panorama) || undefined}
          data-hud-control
        >
          {modern && !ride && !horse && !panorama && place}
          {actions}
        </div>
      )}
      {panel === "horse" && <HorseOffer />}
      {panel === "checkpoint" && <CheckpointPicker room={room} />}
      {panel === "seats" && <JeepSeats />}
      {panel === "menu" && stall && <StallMenu wallet={r} stall={stall} />}
      {panel === "home" && (
        <GameModal className="game-light bromo-dialog" title="Kembali ke Jakarta?" onClose={close}>
          <div className="bromo-route">
            <Mountain size={19} aria-hidden /> {here ? "Pos Jemplang" : location}
            <ChevronRight size={16} aria-hidden /> <House size={18} aria-hidden /> Jakarta
          </div>
          {journeyHome()}
          {error && <p role="alert">{error}</p>}
          <GameButton className="game-button-soft" disabled={busy} onClick={close}>
            {ride ? "Lanjut berkendara" : "Tetap di Bromo"}
          </GameButton>
        </GameModal>
      )}
      {panel === "board" && (
        <GameModal className="game-light bromo-dialog" title="Pos Jemplang" onClose={closePanel}>
          <div className="bromo-hint">
            <h3>
              <CloudFog size={18} aria-hidden /> {String(Math.floor(minutes / 60)).padStart(2, "0")}
              .{String(minutes % 60).padStart(2, "0")} WIB
            </h3>
            {minutes > 150 && minutes < 510
              ? "Kabut tebal di Lautan Pasir. Nyalakan lampu dan jaga jarak."
              : "Kabut tipis di Lautan Pasir. Jalur terbuka."}
          </div>
          <div className="bromo-list">
            {[
              ["Savana & Bukit Teletubbies", "±6 menit"],
              ["Parkir Kawah & Pura Poten", "±13 menit"],
              ["Penanjakan 1", "±24 menit"],
            ].map(([place, time]) => (
              <div key={place}>
                <MapPin size={16} aria-hidden />
                <span>{place}</span>
                <b>{time}</b>
              </div>
            ))}
          </div>
          <p>Jalur pasir khusus jip, Reptil, dan Trail MX. Tetap di kiri, jip wisata juga lewat.</p>
          <GameButton onClick={home}>
            <House size={18} aria-hidden /> Pulang ke Jakarta
          </GameButton>
        </GameModal>
      )}
      {canOpen && panel === "rental" && (
        <GameModal
          className={`game-light bromo-dialog${!r?.paid && (!r?.trip || me?.driver) ? " bromo-wide" : ""}`}
          title={
            !r?.trip
              ? "Sewa jip"
              : r.paid
                ? "Jip Bromo"
                : r.split
                  ? "Patungan jip"
                  : "Rombongan jip"
          }
          headerAccessory={
            <span className="bromo-capacity">
              <Users size={16} aria-hidden />
              {r?.trip ? r.party.length + " / 6" : "Maks. 6 orang"}
            </span>
          }
          onClose={close}
          footer={
            r?.trip &&
            !r.paid && (
              <>
                <GameButton
                  className="game-button-soft"
                  disabled={busy}
                  onClick={() => void send(me?.driver ? "cancel" : "decline")}
                >
                  {me?.driver ? "Batalkan rombongan" : "Batal ikut"}
                </GameButton>
                {me?.driver ? (
                  <GameButton
                    aria-label={!waiting ? `Konfirmasi & bayar ${money(due)}` : undefined}
                    disabled={busy || !here || waiting}
                    onClick={() =>
                      void send("pay", { amount: due, revision: r.revision, color: paint })
                    }
                  >
                    {busy ? (
                      "Memproses…"
                    ) : waiting ? (
                      "Menunggu persetujuan"
                    ) : (
                      <PurchaseAmount amount={due} />
                    )}
                  </GameButton>
                ) : (
                  <GameButton
                    disabled={busy || !here || !valid}
                    aria-label={
                      valid && +amount > 0 ? `Setuju ikut · ${money(+amount)}` : undefined
                    }
                    onClick={() => void send("agree", { amount: +amount })}
                  >
                    {busy ? (
                      "Memproses…"
                    ) : valid && +amount > 0 ? (
                      <PurchaseAmount amount={+amount} />
                    ) : (
                      "Setuju ikut"
                    )}
                  </GameButton>
                )}
              </>
            )
          }
        >
          {error && <p role="alert">{error}</p>}
          {!r ? (
            !error && <p role="status">Menghubungkan ke pos…</p>
          ) : (
            <div className="bromo-booking">
              {!r.paid && (!r.trip || me?.driver) && (
                <fieldset className="bromo-jeeps" disabled={busy}>
                  <legend>Pilih jip</legend>
                  {rentals.map((j) => (
                    <label key={j.paint}>
                      <input
                        type="radio"
                        name="bromo-jeep"
                        checked={paint === j.paint}
                        onChange={() => choose(j.paint)}
                      />
                      <img
                        src={`/assets/bromo/rent-${j.name.toLowerCase()}.webp`}
                        alt=""
                        draggable={false}
                      />
                      {paint === j.paint && <Check size={18} aria-hidden />}
                      <b>{j.name}</b>
                      <small>{j.roof}</small>
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="bromo-summary">
                {!r.paid && (
                  <div className="bromo-price">
                    <strong>
                      {money(r.price)} <small>/ jip</small>
                    </strong>
                    <Balance wallet={r} />
                  </div>
                )}
                {!r.trip ? (
                  <>
                    <p>
                      Sewa berlaku sampai penyewa mengembalikan jip. Ajak teman dan cek biaya
                      sebelum membayar.
                    </p>
                    <GameButton
                      disabled={busy}
                      onClick={() => void send("create", { split: false })}
                    >
                      <Wallet size={17} aria-hidden /> Tanpa patungan
                    </GameButton>
                    <GameButton
                      className="game-button-soft"
                      disabled={busy}
                      onClick={() => void send("create", { split: true })}
                    >
                      <Users size={18} aria-hidden /> Patungan dengan teman
                    </GameButton>
                  </>
                ) : (
                  <>
                    {r.paid && jeep && (
                      <div className="bromo-vehicle">
                        <img
                          src={`/assets/bromo/rent-${rental(jeep.color).name.toLowerCase()}.webp`}
                          alt=""
                        />
                        <div>
                          <h3>Jip {rental(jeep.color).name}</h3>
                          <p>
                            {distanceLabel(Math.hypot(jeep.pose.x - pos[0], jeep.pose.z - pos[2]))}{" "}
                            dari sini · {parked ? "Di Pos Jemplang" : "Lihat di peta"}
                          </p>
                        </div>
                      </div>
                    )}
                    <div className="bromo-list">
                      {r.party.map((p) => (
                        <div key={p.id}>
                          <span>
                            {p.name}
                            {p.me && " (kamu)"}
                            {p.driver && (r.paid ? " · Penyewa" : " · Sopir")}
                          </span>
                          <b>
                            {p.driver && !r.paid
                              ? money(due)
                              : p.amount === null
                                ? "Menunggu"
                                : money(p.amount)}
                          </b>
                        </div>
                      ))}
                    </div>
                    {r.paid ? (
                      <>
                        <p>
                          Selesai memakai jip? Turun semua, lalu penyewa bisa mengembalikannya dari
                          mana saja di Bromo.
                        </p>
                        {me?.driver ? (
                          returnJeep
                        ) : (
                          <GameButton
                            disabled={busy || r.wait > 0}
                            onClick={() => void send("takeover")}
                          >
                            {r.driverOnline
                              ? "Penyewa masih aktif"
                              : r.wait
                                ? "Tunggu penyewa · " + r.wait + " dtk"
                                : "Ambil alih sewa"}
                          </GameButton>
                        )}
                      </>
                    ) : me?.driver ? (
                      <>
                        {r.party.length < 6 && (
                          <>
                            {!r.others.length && <p>Belum ada teman lain di pos.</p>}
                            {r.others.map((p) => (
                              <GameButton
                                className="game-button-soft"
                                disabled={busy}
                                key={p.id}
                                onClick={() => void send("invite", { target: p.id })}
                              >
                                <UserPlus size={16} aria-hidden /> Ajak {p.name}
                              </GameButton>
                            ))}
                          </>
                        )}
                        <p>Saldo dipotong saat kamu mengonfirmasi pembayaran.</p>
                      </>
                    ) : (
                      <>
                        {r.split && (
                          <label className="bromo-pledge">
                            Kontribusi kamu (maks. {money(maximum)})
                            <input
                              type="number"
                              min={0}
                              max={maximum}
                              inputMode="numeric"
                              value={amount}
                              placeholder="0"
                              aria-invalid={!valid}
                              onChange={(e) => pledge(e.target.value)}
                            />
                          </label>
                        )}
                        <p>
                          {!here
                            ? "Kembali ke Pos Jemplang untuk menyetujui."
                            : "Saldo dipotong saat sopir mengonfirmasi. Kamu bisa membatalkan sebelum itu."}
                        </p>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </GameModal>
      )}
    </>
  );
}
