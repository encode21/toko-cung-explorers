import { useEffect, useState } from "react";
import { CarFront, Check, RefreshCw } from "lucide-react";
import { useGarageWarmup } from "@/game/assets/cars/vehicle-warmup";
import { ownedVehicles, type GarageVehicle } from "@/game/garasi/collection";
import { garasiCommand, summonVehicle, useGarasi } from "@/game/garasi/store";
import { useHome } from "@/game/home/store";
import { mobilityAvailable, useMobility } from "@/game/mobility/store";
import { kinds, type PetKind } from "@/game/pets/model";
import { localOnFoot } from "@/game/pets/on-foot";
import { usePetRide } from "@/game/pets/ride";
import { loadPets, openPet, petCommand, setPetOut, usePets } from "@/game/pets/store";
import { useChannels } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { PetBadge } from "./PetBadge";
import { petDisplayName } from "./pet-display";
import { useTravelScene } from "./travel-loader";
import { VehicleThumbnail } from "./VehicleThumbnail";

type OptionsProps = { close: () => void };

function retry(label: string, reload: () => void) {
  return (
    <button type="button" className="mmo-chat-retry" onClick={reload}>
      <RefreshCw size={16} aria-hidden /> {label}
    </button>
  );
}

export function PetOptions({ close }: OptionsProps) {
  const data = usePets((s) => s.data);
  const busy = usePets((s) => s.busy);
  const out = usePets((s) => s.out);
  const atHome = useHome((s) => s.inside && !s.guest);
  const [failed, setFailed] = useState(false);

  // PetHud keeps the snapshot up to date. Only request it if it hasn't arrived yet.
  useEffect(() => {
    if (!data && !busy && !failed) void loadPets().then((ok) => setFailed(!ok));
  }, [data, busy, failed]);
  if (!data)
    return failed ? (
      retry("Muat ulang pet", () => setFailed(false))
    ) : (
      <span role="status">Memuat pet…</span>
    );

  const owned = kinds.filter((kind) => data.catalog?.[kind]?.owned);
  if (!owned.length) return <span role="status">Belum punya pet.</span>;

  function choose(kind: PetKind) {
    const game = useGame.getState();
    const pet = usePets.getState();
    if (pet.busy || !pet.data?.catalog?.[kind]?.owned) return;
    if (usePetRide.getState().look != null) return game.setToast("Turun dari tunggangan dulu.");
    const place = useTravelScene.getState().mounted;
    if (
      useHome.getState().guest ||
      (place &&
        !["kota", "gang", "rumah", "bromo"].includes(place.art) &&
        !place.key.endsWith("/pets"))
    )
      return game.setToast("Pet belum bisa menemanimu di sini.");
    if (!localOnFoot() || game.pendingTeleport)
      return game.setToast("Panggil pet saat berjalan kaki.");
    close();
    if (kind !== pet.data.kind || !pet.data.adopted) {
      void petCommand("select", kind);
    } else if (atHome) {
      // The active pet is always present in its own home.
      openPet("care");
    } else {
      setPetOut(!pet.out);
      game.setToast(pet.data.name + (pet.out ? " pulang ke rumah." : " ikut bersamamu!"));
    }
  }

  return owned.map((kind) => {
    const info = data.catalog[kind];
    const name = (info.egg ? "Telur " : "") + petDisplayName(kind, info);
    const following = data.adopted && kind === data.kind && (atHome || out);
    const label = (following ? (atHome ? "Lihat " : "Simpan ") : "Panggil ") + name;
    return (
      <button
        key={kind}
        type="button"
        data-pet-kind={kind}
        className="mmo-chat-choice"
        disabled={busy}
        aria-label={label}
        title={label}
        aria-pressed={following}
        onClick={() => choose(kind)}
      >
        <PetBadge kind={kind} info={info} />
        <strong>{name}</strong>
        {following && <Check aria-hidden strokeWidth={3} />}
      </button>
    );
  });
}

function VehicleChoice({
  vehicle,
  disabled,
  close,
}: OptionsProps & { vehicle: GarageVehicle; disabled: boolean }) {
  // No preview scene here. Only prioritise assets for the vehicle actually tapped.
  const prepare = useGarageWarmup(vehicle, false);
  function choose() {
    const game = useGame.getState();
    if (useGarasi.getState().busy || useMobility.getState().busy) return;
    if (vehicle.unavailable) return game.setToast(vehicle.unavailable);
    if (
      !useNet.getState().connected ||
      !useChannels.getState().lease?.channel.startsWith("CHANNEL-")
    )
      return game.setToast("Sambungkan kembali ke kota untuk memanggil kendaraan.");
    if (usePetRide.getState().look != null) return game.setToast("Turun dari tunggangan dulu.");
    const place = useTravelScene.getState().mounted;
    if (
      (place && !["kota", "gang", "bromo", "bandara", "mandalika"].includes(place.art)) ||
      !mobilityAvailable() ||
      !localOnFoot()
    )
      return game.setToast("Panggil kendaraan saat berjalan kaki di area terbuka.");
    prepare();
    close();
    void summonVehicle(vehicle.id, "here", vehicle.model);
  }

  return (
    <button
      type="button"
      className="mmo-chat-choice"
      data-vehicle-id={vehicle.id}
      title={vehicle.unavailable ?? "Panggil " + vehicle.name}
      aria-label={"Panggil " + vehicle.name}
      disabled={disabled}
      onClick={choose}
    >
      <span aria-hidden>
        {vehicle.image ? (
          <VehicleThumbnail
            vehicle={vehicle}
            src={vehicle.image}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        ) : (
          <CarFront size={26} />
        )}
      </span>
      <strong>{vehicle.name}</strong>
    </button>
  );
}

export function GarageOptions({ close }: OptionsProps) {
  const { data, busy, error } = useGarasi();
  const moving = useMobility((s) => s.busy);
  useEffect(() => void garasiCommand("read"), []);
  if (error) return retry("Muat ulang garasi", () => void garasiCommand("read"));
  if (!data || busy) return <span role="status">Memuat garasi…</span>;
  const vehicles = ownedVehicles(data);
  if (!vehicles.length) return <span role="status">Garasi kosong.</span>;
  return vehicles.map((vehicle) => (
    <VehicleChoice key={vehicle.id} vehicle={vehicle} disabled={moving} close={close} />
  ));
}
