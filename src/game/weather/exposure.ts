import { useGame } from "@/state/game-store";
import { inMall } from "../mall/layout";
import { hallAt } from "../entertainment/layout";
import { siteAt } from "@/game/venues/layout";
import { isHomeRoom } from "@/game/home/model";
import { useWarung } from "@/game/warung/store";
import { useUsaha } from "@/game/usaha/store";
import { useClub } from "@/game/club/store";
import { audioZoneAt } from "@/game/audio/world-acoustics";

export function weatherSheltered() {
  const [x, , z] = useGame.getState().playerPos;
  const club = useClub.getState();
  return (
    (x >= 3155 && x <= 3235 && Math.abs(z + 2990) < (x < 3193 ? 6 : 2.26)) ||
    inMall(...useGame.getState().playerPos) ||
    !!hallAt(...useGame.getState().playerPos) ||
    siteAt(x, z)?.indoor ||
    isHomeRoom(x, z) ||
    ["retail", "cashier", "warehouse"].includes(audioZoneAt(x, z)) ||
    !!useWarung.getState().inside ||
    !!useUsaha.getState().inside ||
    (club.inside && !club.outdoor)
  );
}
