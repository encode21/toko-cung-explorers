import { useEffect, useState } from "react";
import { Check, Hand, LockKeyhole, Pencil, RotateCw, Utensils } from "lucide-react";
import { useAccount } from "@/auth/useSession";
import { useGang } from "@/game/gang/store";
import { hasReward, type PetData } from "@/game/pets/model";
import {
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
  // The stray waits by your own house, so it exists once the gang has assigned one.
  const housed = useGang((s) => !!s.data);
  const data = usePets((s) => s.data);
  const panel = usePets((s) => s.panel);
  const nextDayAt = data?.nextDayAt;
  useEffect(() => {
    if (!user || !housed) return;
    void loadPets();
    return resetPets;
  }, [user, housed]);
  useEffect(() => {
    if (!nextDayAt) return;
    // A client left open past WIB midnight, or a laptop waking up later, asks again.
    const timer = window.setInterval(() => {
      if (Date.now() > Date.parse(nextDayAt) && document.visibilityState === "visible")
        void loadPets();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [nextDayAt]);
  return panel && data?.adopted ? <PetPanel pet={data} /> : null;
}

function PetPanel({ pet }: { pet: PetData }) {
  const busy = usePets((s) => s.busy);
  const error = usePets((s) => s.error);
  const out = usePets((s) => s.out);
  const [name, setName] = useState<string | null>(null);
  const balance = pet.kas.cash ?? pet.kas.savings;
  const next = pet.levels.find((l) => !l.reached);
  const top = pet.levels[pet.levels.length - 1]!.bond;
  return (
    <GameModal
      title={pet.name}
      subtitle={
        pet.bond === 0
          ? "Dia ikut pulang! Mulai sekarang dia tinggal di rumahmu."
          : pet.fedToday && pet.strokedToday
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
          <GameButton
            disabled={busy || pet.fedToday || balance < pet.foodPrice}
            aria-label={
              pet.fedToday ? "Sudah makan hari ini" : `Kasih makan ${rupiah(pet.foodPrice)}`
            }
            onClick={() => void feedPet()}
          >
            {pet.fedToday ? <Check aria-hidden /> : <Utensils aria-hidden />}
            <span>{pet.fedToday ? "Sudah makan" : "Kasih makan"}</span>
            {!pet.fedToday && <PurchaseAmount amount={pet.foodPrice} />}
          </GameButton>
          <GameButton disabled={busy || pet.strokedToday} onClick={() => void strokePet()}>
            {pet.strokedToday ? <Check aria-hidden /> : <Hand aria-hidden />}
            <span>{pet.strokedToday ? "Sudah dielus" : "Elus"}</span>
          </GameButton>
          {hasReward(pet, "trick") && (
            <GameButton onClick={rollPet}>
              <RotateCw aria-hidden />
              <span>Berguling</span>
            </GameButton>
          )}
        </section>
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
          <label className="pet-out">
            <input
              type="checkbox"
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
                aria-label="Nama kucing"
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
