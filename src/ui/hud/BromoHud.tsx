import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CarFront, Mountain, Coffee, SkipForward } from "lucide-react";
import { useChannels, connectionId } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { showSpending } from "@/state/spending";
import { declineHorse, leaveBromo, order, sip, syncWallet } from "@/game/bromo/actions";
import { horseRide, RIDE_SECONDS } from "@/game/bromo/horse";
import { horseRoutes, rental, rentals } from "@/game/bromo/places";
import { useSceneTime } from "@/game/time/scene-time";
import { useBromoTrip } from "@/game/bromo/trip";
import { atPost, canExploreBromo, checkpoints, inBromo, landmarks } from "@/game/bromo/model";
import { returnToSpawn } from "@/game/player/recovery";
import { mobilityCommand, useMobility } from "@/game/mobility/store";
import { standsInJeep, vehicleFor } from "@/game/vehicles/model";
import { boardVehicle, changeSeat } from "@/game/vehicles/runtime";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { useNet } from "@/net/net-store";
import { GameButton, GameModal } from "../game-ui/GamePanel";
import { NpcDialogueShell } from "../dialogue/NpcDialogueShell";
import { npcAppearance } from "../dialogue/npc-appearance";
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

function HorseOffer() {
  const busy = useBromoTrip((s) => s.ordering);
  const error = useBromoTrip((s) => s.horseError);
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
            onClick={() => void order(stall)}
          >
            {busy ? "Memproses…" : downhill ? "Ya, turun" : "Ya, naik"}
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

/** Every checkpoint reached on this visit, nearest first. */
function CheckpointPicker({ room }: { room: string }) {
  const [passed, setPassed] = useState<string[]>();
  const pos = useGame((s) => s.playerPos);
  const vehicleId = useBromoTrip((s) => s.vehicleId);
  const raptor = useMobility((s) =>
    s.vehicles?.some((v) => v.id === vehicleId && v.model === "cung-raptor"),
  );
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
  const close = () => useBromoTrip.setState({ panel: null });
  const known = (passed ?? []).filter((id) => id in checkpoints);
  const distance = (id: string) =>
    Math.hypot(pos[0] - checkpoints[id]![1], pos[2] - checkpoints[id]![3]);
  return (
    <GameModal
      className="game-light bromo-panel"
      title="Pilih Checkpoint"
      subtitle="Pulang ke Jakarta lewat Pos Jemplang"
      onClose={close}
    >
      {vehicleId && (
        <GameButton
          onClick={() => {
            close();
            void returnToSpawn();
          }}
        >
          Di samping {raptor ? "Raptor" : "jip"}
        </GameButton>
      )}
      {!passed ? (
        <p role="status">Memuat checkpoint…</p>
      ) : (
        // The post is always offered: a stranded player can end the visit there without a vehicle.
        [...new Set([...known, "jemplang"])]
          .sort((a, b) => distance(a) - distance(b))
          .map((id) => {
            const [name, x, y, z] = checkpoints[id]!;
            return (
              <GameButton
                key={id}
                className="game-button-soft"
                onClick={() => {
                  close();
                  void returnToSpawn([x, y, z]);
                }}
              >
                {name} ·{" "}
                {(distance(id) / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km
              </GameButton>
            );
          })
      )}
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

/** Anyone who agreed to the trip takes any free seat, the wheel included. */
function JeepSeats() {
  const id = useBromoTrip((s) => s.vehicleId);
  const jeep = useMobility((s) => s.vehicles?.find((v) => v.id === id && v.model === "bromo-jeep"));
  const busy = useMobility((s) => s.busy);
  const roster = useNet((s) => s.roster);
  const close = () => useBromoTrip.setState({ panel: null });
  if (!jeep) return null;
  const aboard = jeep.occupants.some((s) => s.connectionId === connectionId);
  return (
    <GameModal
      className="game-light bromo-panel"
      title="Pilih Kursi"
      subtitle="Gantian menyetir saat jip berhenti"
      onClose={close}
    >
      {VEHICLE_DEFINITIONS["bromo-jeep"].seats.map((_, seat) => {
        const taken = jeep.occupants.find((s) => s.seat === seat)?.connectionId;
        return (
          <GameButton
            key={seat}
            disabled={busy || !!taken}
            onClick={() => {
              // An open panel blocks the walk to the door.
              flushSync(close);
              void (aboard ? changeSeat(jeep, seat) : boardVehicle(jeep, "vehicle-mount", seat));
            }}
          >
            {JEEP_SEATS[seat]}
            {standsInJeep(jeep, seat) && " (berdiri)"}
            {taken &&
              ` · ${taken === connectionId ? "Kamu" : (roster.find((r) => r.id === taken)?.name ?? "Terisi")}`}
          </GameButton>
        );
      })}
    </GameModal>
  );
}

export function BromoHud() {
  const room = useChannels((s) => s.lease?.channel);
  const inside = useGame((s) => inBromo(s.playerPos[0], s.playerPos[2]));
  return room && inside ? <BromoRental key={room} room={room} /> : null;
}

function BromoRental({ room }: { room: string }) {
  const [r, set] = useState<Rental>();
  const panel = useBromoTrip((s) => s.panel);
  const talk = useBromoTrip((s) => s.talk);
  const stall = useBromoTrip((s) => s.stall);
  const sips = useBromoTrip((s) => s.sips);
  const open = panel === "rental";
  const [leaving, confirmLeave] = useState(false);
  const show = useCallback((on: boolean) => {
    confirmLeave(false);
    // A background rental refresh must not dismiss the guide during a purchase.
    const current = useBromoTrip.getState().panel;
    if (current !== "horse" && current !== "checkpoint" && current !== "seats")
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
          // A Raptor called from the garage is ours before the next visit refresh.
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
          show(false);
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
          useGame.getState().setToast("Jip siap. Semua anggota rombongan bisa langsung naik.");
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
        if (!next.trip && prev?.trip) show(false);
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
  }, [here, send]);
  const me = r?.party.find((p) => p.me);
  const due =
    (r?.price ?? 0) - (r?.party.reduce((a, p) => a + (p.driver ? 0 : (p.amount ?? 0)), 0) ?? 0);
  const target = landmarks.reduce((a, b) =>
    Math.hypot(pos[0] - a[1], pos[2] - a[2]) < Math.hypot(pos[0] - b[1], pos[2] - b[2]) ? a : b,
  );
  const canOpen = !ride && (here || !!r?.trip);
  if (sheet) return null;
  const picker = (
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
          <img src={`/assets/bromo/rent-${j.name.toLowerCase()}.webp`} alt="" draggable={false} />
          <b>{j.name}</b>
          <small>{j.roof}</small>
        </label>
      ))}
    </fieldset>
  );
  return (
    <>
      {talk && (
        <div className="bromo-talk" role="status" key={talk.id + talk.turn}>
          <b>{talk.name}</b>
          <p>{talk.text}</p>
        </div>
      )}
      {horse && <div className="bromo-film" />}
      <div className="bromo-hud" data-panorama={panorama || horse || undefined} data-hud-control>
        {horse && (
          <GameButton onClick={() => (horseRide.t = RIDE_SECONDS)}>
            <SkipForward size={16} /> Lewati
          </GameButton>
        )}
        {summit && (
          <GameButton onClick={() => useBromoTrip.setState({ panorama: !panorama })}>
            <Mountain size={16} />
            {panorama ? "Tutup panorama" : "Lihat panorama"}
          </GameButton>
        )}
        {sips > 0 && !ride && !panorama && !horse && (
          <GameButton onClick={sip}>
            <Coffee size={18} /> Seruput · {sips}x
          </GameButton>
        )}
        {!panorama &&
          !horse &&
          (canOpen ? (
            <GameButton
              onClick={() => {
                fail("");
                show(true);
                void send("read");
              }}
            >
              <CarFront size={18} />
              {!r?.trip
                ? r?.canLeave
                  ? "Pos Jemplang"
                  : "Sewa jip"
                : !r.paid
                  ? "Rombongan"
                  : me?.driver && here
                    ? "Kembalikan jip"
                    : "Jip Bromo"}
            </GameButton>
          ) : (
            <span>
              <Mountain size={16} />
              {here && ride?.model === "cung-raptor" && ride.personal
                ? "Raptor • Lanjut tanpa sewa"
                : pos[2] > 2380
                  ? "Tol • Malang"
                  : target[0]}
            </span>
          ))}
      </div>
      {panel === "horse" && <HorseOffer />}
      {panel === "checkpoint" && <CheckpointPicker room={room} />}
      {panel === "seats" && <JeepSeats />}
      {panel === "menu" && stall && (
        <GameModal
          className="game-light bromo-panel"
          title={stall.title}
          subtitle="Menu"
          onClose={() => show(false)}
        >
          <div className="bromo-row">
            <span>{stall.label}</span>
            <b>{money(stall.price)}</b>
          </div>
          <p>Dibayar dari Kas usaha, atau Tabungan kalau belum punya warung.</p>
          <GameButton onClick={() => void order(stall)}>Beli · {money(stall.price)}</GameButton>
        </GameModal>
      )}
      {panel === "board" && (
        <GameModal
          className="game-light bromo-panel"
          title="Papan Informasi"
          subtitle="Pos Jemplang"
          onClose={() => show(false)}
        >
          <div className="game-light-card bromo-total">
            <strong>
              Pukul {String(Math.floor(minutes / 60)).padStart(2, "0")}.
              {String(minutes % 60).padStart(2, "0")} WIB
            </strong>
            <span>
              {minutes > 150 && minutes < 510
                ? "Kabut tebal di Lautan Pasir. Nyalakan lampu dan jaga jarak."
                : "Kabut tipis di Lautan Pasir. Jalur terbuka."}
            </span>
          </div>
          {[
            ["Savana & Bukit Teletubbies", "±6 menit"],
            ["Parkir Kawah & Pura Poten", "±13 menit"],
            ["Penanjakan 1", "±24 menit"],
          ].map(([place, time]) => (
            <div className="bromo-row" key={place}>
              <span>{place}</span>
              <b>{time}</b>
            </div>
          ))}
          <p>Jalur pasir khusus jip dan Ford Raptor. Tetap di lajur kiri, jip wisata juga lewat.</p>
        </GameModal>
      )}
      {canOpen && open && (
        <GameModal
          className="game-light bromo-panel"
          title={leaving ? "Kembali ke Jakarta?" : "Jip Bromo"}
          subtitle={leaving ? "Pos Jemplang" : "Pos Jemplang • Maksimal 6 orang"}
          onClose={() => {
            if (!busy) show(false);
          }}
        >
          {!r ? (
            <p role="status">Menghubungkan ke pos…</p>
          ) : leaving && r.canLeave && !r.trip ? (
            <>
              <p>Kunjunganmu di Bromo akan selesai. Untuk ke sini lagi, masuk lewat Tol Cawang.</p>
              <GameButton disabled={busy} onClick={() => void send("leave")}>
                Ya, kembali ke Jakarta
              </GameButton>
              <GameButton
                className="game-button-soft"
                disabled={busy}
                onClick={() => confirmLeave(false)}
              >
                Tetap di Bromo
              </GameButton>
            </>
          ) : (
            <>
              <div className="game-light-card bromo-total">
                <strong>{money(r.price)} per jip</strong>
                <span>
                  {r.cash === null ? "Tabungan" : "Kas usaha"} kamu {money(r.cash ?? r.savings)}
                </span>
              </div>
              {!r.trip ? (
                <>
                  <p>
                    Sewa sampai jip dikembalikan. Kamu bisa parkir dan berjalan kaki. Teman bisa
                    ikut dari pos ini.
                  </p>
                  {picker}
                  <GameButton disabled={busy} onClick={() => void send("create", { split: false })}>
                    Saya bayar penuh
                  </GameButton>
                  <GameButton disabled={busy} onClick={() => void send("create", { split: true })}>
                    Patungan dengan teman
                  </GameButton>
                  {here && r.canLeave && (
                    <GameButton
                      className="game-button-soft"
                      disabled={busy}
                      onClick={() => confirmLeave(true)}
                    >
                      Kembali ke Jakarta
                    </GameButton>
                  )}
                </>
              ) : (
                <>
                  <h3>
                    {r.paid ? "Sedang disewa" : r.split ? "Patungan" : "Sopir membayar penuh"} ·{" "}
                    {r.party.length}/6
                  </h3>
                  {r.party.map((p) => (
                    <div className="bromo-row" key={p.id}>
                      <span>
                        {p.name}
                        {p.me ? " (kamu)" : ""}
                        {p.driver ? (r.paid ? " · Penyewa" : " · Sopir") : ""}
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
                  {r.paid ? (
                    <>
                      {jeep && (
                        <p>
                          Rubicon {rental(jeep.color).name.toLowerCase()} ·{" "}
                          {Math.round(Math.hypot(jeep.pose.x - pos[0], jeep.pose.z - pos[2]))} m
                          dari sini. Ikuti penanda jip di peta.
                        </p>
                      )}
                      {me?.driver ? (
                        <GameButton disabled={busy || !here} onClick={() => void send("return")}>
                          Kembalikan jip di pos
                        </GameButton>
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
                          <h3>Ajak teman di pos</h3>
                          {!r.others.length && <p>Belum ada teman lain di pos.</p>}
                          {r.others.map((p) => (
                            <GameButton
                              disabled={busy}
                              key={p.id}
                              onClick={() => void send("invite", { target: p.id })}
                            >
                              Ajak {p.name}
                            </GameButton>
                          ))}
                        </>
                      )}
                      <p>
                        Setiap anggota menyetujui bagiannya. Saldo dipotong bersama saat kamu
                        membayar.
                      </p>
                      {picker}
                      <GameButton
                        disabled={busy || !here || r.party.some((p) => p.amount === null)}
                        onClick={() =>
                          void send("pay", { amount: due, revision: r.revision, color: paint })
                        }
                      >
                        Konfirmasi & bayar {money(due)}
                      </GameButton>
                      <GameButton disabled={busy} onClick={() => void send("cancel")}>
                        Batalkan rombongan
                      </GameButton>
                    </>
                  ) : (
                    <>
                      {r.split && (
                        <label>
                          Kontribusi kamu (Rp)
                          <input
                            type="number"
                            min={0}
                            max={due + (me?.amount ?? 0)}
                            inputMode="numeric"
                            value={amount}
                            placeholder="0"
                            onChange={(e) => pledge(e.target.value)}
                          />
                        </label>
                      )}
                      <p>
                        Saldo dipotong saat sopir mengonfirmasi. Kamu bisa membatalkan sebelum itu.
                      </p>
                      <GameButton
                        disabled={
                          busy ||
                          !here ||
                          !Number.isSafeInteger(+amount) ||
                          +amount < 0 ||
                          +amount > due + (me?.amount ?? 0)
                        }
                        onClick={() => void send("agree", { amount: +amount })}
                      >
                        Setuju ikut · {money(+amount)}
                      </GameButton>
                      <GameButton disabled={busy} onClick={() => void send("decline")}>
                        Batal ikut
                      </GameButton>
                    </>
                  )}
                </>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </GameModal>
      )}
    </>
  );
}
