import { PawPrint } from "lucide-react";
import { adultPet, hasWings, mountPet, usePetRide } from "@/game/pets/ride";
import { petOutdoors } from "@/game/pets/on-foot";
import { petLook } from "@/game/pets/model";
import { useGame } from "@/state/game-store";
import { useEffect, useState } from "react";
import { Check, Hand, LockKeyhole, Pencil, RotateCw, Utensils } from "lucide-react";
import { useAccount } from "@/auth/useSession";
import { PetCatalog } from "./PetCatalog";
import { PetGoods } from "./PetGoods";
import { ageNames, levelFor, stageFor } from "@/game/pets/model";
import "./pet-book.css";
import { hasReward, type PetData } from "@/game/pets/model";
import {
  openPet,
  petCommand,
  closePet,
  feedPet,
  loadPets,
  namePet,
  resetPets,
  rollPet,
  setPetOut,
  strokePet,
  usePets,
} from "@/game/pets/store";
import { rupiah } from "@/game/warung/model";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import "./warung-kas-balance.css";
import "./pet.css";

export function PetHud() {
  const user = useAccount((s) => s.user?.id);
  const { view, focus, error, data, panel } = usePets();
  const nextDayAt = data?.nextDayAt;
  useEffect(() => {
    if (!user) return;
    void loadPets();
    return resetPets;
  }, [user]);
  useEffect(() => {
    if (!nextDayAt) return;
    // A client left open past WIB midnight, or a laptop waking up later, asks again.
    const timer = window.setInterval(() => {
      if (Date.now() > Date.parse(nextDayAt) && document.visibilityState === "visible")
        void loadPets();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [nextDayAt]);
  if (!panel) return null;
  if (data?.adopted && !data.egg && view === "care") return <PetPanel key={data.kind} pet={data} />;
  if (!data?.catalog?.oyen)
    return (
      <GameModal title="Petku" className="game-light" onClose={closePet}>
        {error ?? "Koleksi belum tersedia."}
        <GameButton onClick={() => void loadPets()}>Muat ulang</GameButton>
      </GameModal>
    );
  if (view === "food" || view === "furniture")
    return <PetGoods key={view} pet={data} view={view} />;
  return <PetCatalog pet={data} shop={view === "shop"} focus={focus} />;
}

function PetPanel({ pet }: { pet: PetData }) {
  const busy = usePets((s) => s.busy);
  const error = usePets((s) => s.error);
  const mounted = usePetRide((s) => s.look !== null);
  const out = usePets((s) => s.out);
  const [name, setName] = useState<string | null>(null);
  const balance = pet.kas.cash ?? pet.kas.savings;
  const stock = pet.foodStock ?? 0;
  const next = pet.levels.find((l) => !l.reached);
  const top = pet.levels[pet.levels.length - 1]!.bond;
  return (
    <GameModal
      title={pet.name + " · Lv. " + levelFor(pet.bond) + " · " + ageNames[stageFor(pet.bond)]}
      subtitle={
        pet.bond === 0
          ? "Dia ikut pulang! Mulai sekarang dia tinggal di rumahmu."
          : pet.fedToday &&
              pet.strokedToday &&
              pet.playedToday &&
              pet.bathedToday &&
              pet.restedToday
            ? "Kenyang dan senang. Sampai besok!"
            : "Menunggu perhatianmu hari ini."
      }
      className="game-light pet-modal"
      headerAccessory={
        <div
          className="warung-kas-balance"
          aria-label={`${pet.kas.cash == null ? "Tabungan" : "Kas warung"} ${rupiah(balance)}`}
        >
          <KasMoneyIcon className="warung-kas-icon" />
          <span>{rupiah(balance)}</span>
        </div>
      }
      onClose={closePet}
    >
      <div className="pet-body">
        <section className="pet-care">
          {adultPet(pet) && !mounted && (
            <GameButton
              disabled={busy}
              onClick={() => {
                if (!petOutdoors()) {
                  usePets.setState({
                    error: "Berdiri di luar ruangan di Jakarta atau Kampung untuk menunggangi pet.",
                  });
                  return;
                }
                setPetOut(true);
                mountPet(petLook(pet));
                closePet();
                if (hasWings(pet.kind))
                  useGame
                    .getState()
                    .setToast("Ketuk lompat atau tekan Spasi untuk terbang dan naik lebih tinggi.");
              }}
            >
              <PawPrint />
              <span>Tunggangi</span>
            </GameButton>
          )}
          <GameButton
            disabled={busy || pet.fedToday || (!stock && balance < pet.foodPrice)}
            aria-label={
              pet.fedToday
                ? "Sudah makan hari ini"
                : stock
                  ? `Kasih makan dari stok ${stock} porsi`
                  : `Kasih makan ${rupiah(pet.foodPrice)}`
            }
            onClick={() => void feedPet()}
          >
            {pet.fedToday ? <Check aria-hidden /> : <Utensils aria-hidden />}
            <span>{pet.fedToday ? "Sudah makan" : "Kasih makan"}</span>
            {!pet.fedToday && !stock && <PurchaseAmount amount={pet.foodPrice} />}
          </GameButton>
          <GameButton disabled={busy || pet.strokedToday} onClick={() => void strokePet()}>
            {pet.strokedToday ? <Check aria-hidden /> : <Hand aria-hidden />}
            <span>{pet.strokedToday ? "Sudah dielus" : "Elus"}</span>
          </GameButton>
          {pet.catalog?.oyen &&
            (
              [
                ["play", "Main", pet.playedToday],
                ["bath", "Mandikan", pet.bathedToday],
                ["rest", "Istirahat", pet.restedToday],
              ] as const
            ).map(([action, label, done]) => (
              <GameButton
                key={action}
                disabled={busy || done}
                onClick={() => void petCommand(action, pet.kind)}
              >
                {done && <Check aria-hidden />}
                {label}
              </GameButton>
            ))}
          {hasReward(pet, "trick") && (
            <GameButton onClick={rollPet}>
              <RotateCw aria-hidden />
              <span>Berguling</span>
            </GameButton>
          )}
        </section>
        {stock > 0 && (
          <p className="pet-stock">
            <Utensils aria-hidden /> Stok makanan · {stock} porsi
          </p>
        )}
        {error && (
          <p className="pet-error" role="alert">
            {error}
          </p>
        )}
        <section className="pet-bond">
          <p>
            <strong>Ikatan {pet.bond}</strong>
            <span>{next ? `${next.label} di ${next.bond}` : "Kalian sudah tak terpisahkan"}</span>
          </p>
          <progress value={Math.min(pet.bond, top)} max={top} aria-label="Ikatan" />
          <ul>
            {pet.levels.map((l) => (
              <li key={l.reward} data-reached={l.reached || undefined}>
                {l.reached ? <Check aria-label="Terbuka" /> : <LockKeyhole aria-label="Terkunci" />}
                {l.label}
              </li>
            ))}
          </ul>
          <small>Ikatan tidak pernah turun, walau kamu lama tidak mampir.</small>
        </section>
        <section className="pet-options">
          {pet.catalog?.oyen && (
            <GameButton onClick={() => openPet("collection")}>Petku</GameButton>
          )}
          <label className="pet-out">
            <input
              type="checkbox"
              disabled={mounted}
              checked={out}
              onChange={(event) => setPetOut(event.target.checked)}
            />
            Ajak jalan di luar rumah
          </label>
          {name === null ? (
            <GameButton onClick={() => setName(pet.name)}>
              <Pencil aria-hidden /> Ganti nama
            </GameButton>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void namePet(name.trim()).then((ok) => ok && setName(null));
              }}
            >
              <input
                aria-label="Nama pet"
                value={name}
                maxLength={14}
                autoFocus
                onChange={(event) => setName(event.target.value)}
              />
              <GameButton type="submit" disabled={busy || !name.trim()}>
                Simpan
              </GameButton>
            </form>
          )}
        </section>
      </div>
    </GameModal>
  );
}
