import { useEffect } from "react";
import { useAccount } from "@/auth/useSession";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { usePets, closePet, loadPets, resetPets } from "@/game/pets/store";
import { PetCatalog } from "./PetCatalog";
import { PetDetails } from "./PetDetails";
import { PetGoods } from "./PetGoods";
import "./pet-book.css";
import "./warung-kas-balance.css";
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
  if (data?.adopted && !data.egg && (view === "care" || view === "tricks"))
    return (
      <PetDetails
        key={data.kind}
        kind={data.kind}
        pet={data}
        coat={data.coat ?? data.catalog?.[data.kind]?.coat}
        care
        initialTricks={view === "tricks"}
        onClose={closePet}
      />
    );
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
