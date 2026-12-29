import { MapPin } from "lucide-react";
import { useState } from "react";
import { useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { useBromoTrip } from "@/game/bromo/trip";
import { enterGang, useGang } from "@/game/gang/store";
import { helicopterBlockReason, useMountain } from "@/game/mountain/store";
import { useControls } from "@/game/player/control-state";
import { returnToSpawn } from "@/game/player/recovery";
import { useBusRide } from "@/game/world/bus-ride";
import { useLrtRide } from "@/game/world/lrt-ride";
import { useJetSki } from "@/game/seribu/jet-ski-ride";
import { useWorkshop } from "@/game/vehicles/workshop";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { useLoader, useTravelScene } from "@/ui/hud/travel-loader";

function spawnBlockReason() {
  if (
    !useChannels.getState().playing ||
    !useControls.getState().playerReady ||
    useGame.getState().pendingTeleport ||
    useLoader.getState().loader ||
    useMountain.getState().flight
  )
    return "Tunggu sampai perjalanan selesai.";
  if (
    useBusRide.getState().riding ||
    useLrtRide.getState().trip ||
    useJetSki.getState().ride ||
    useBromoTrip.getState().horse ||
    useWorkshop.getState().service
  )
    return "Turun dari kendaraan dahulu.";
  const art = useTravelScene.getState().mounted?.art;
  if (
    useChannels.getState().lease?.visit ||
    (art && !["kota", "gang", "gunung", "bromo", "mandalika", "seribu", "bandara"].includes(art))
  )
    return "Keluar dari ruangan atau arena dahulu.";
  return helicopterBlockReason();
}

export function MapSpawnButton({
  position,
  name,
  gang,
}: {
  position: readonly [number, number, number];
  name?: string;
  gang?: number | undefined;
}) {
  const [reason, setReason] = useState<string | null>(null);
  async function spawn() {
    const block = spawnBlockReason();
    setReason(block);
    if (block) return;
    if (gang !== undefined && useGang.getState().inside !== gang) {
      if ((await enterGang(undefined, { gang })) && useGang.getState().inside === gang)
        useGame.getState().requestTeleport([...position]);
      return;
    }
    await returnToSpawn(undefined, position);
  }
  return (
    <>
      <GameButton className="world-map-spawn" onClick={spawn}>
        <MapPin size={19} />
        {name ? `Spawn · ${name}` : "Spawn"}
      </GameButton>
      {reason && (
        <p className="world-map-caption" role="status">
          {reason}
        </p>
      )}
    </>
  );
}
