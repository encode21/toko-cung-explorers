import { create } from "zustand";
import { playCashRegister } from "@/game/audio/workshop-sounds";
import { garasiCommand, type GarasiKind } from "@/game/garasi/store";
import type { ContextAction } from "@/game/interactions/context-action";
import { mobilityCommand } from "@/game/mobility/store";
import { ojekCommand } from "@/game/ojek/store";
import { warungCommand } from "@/game/warung/store";
import { connectionId, useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useTravelScene } from "@/ui/hud/travel-loader";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { isMotorcycle } from "@/game/vehicles/motorcycles";
import type { GearKind } from "@/game/garasi/racing-livery";
import { SHOWROOM_GEAR_ANCHOR } from "./gear-display";
import { isShowroomRoom, onMotorStairs, motorFloorAt, MOTOR_FLOORS, SHOWROOM_ROOM } from "./layout";
import { MOTOR_GALLERIES, SHOWROOM_EXHIBITS, type ShowroomExhibitId } from "./models";

export const useShowroomShop = create<{ selected: ShowroomExhibitId }>(() => ({
  selected: "cung-velocity",
}));

function showroomLocation() {
  const game = useGame.getState();
  const { lease, playing } = useChannels.getState();
  if (
    !playing ||
    !lease ||
    game.pendingTeleport ||
    !isShowroomRoom(game.playerPos[0], game.playerPos[2]) ||
    useTravelScene.getState().mounted?.art !== "showroom"
  )
    return null;
  return { room: lease.channel, connectionId };
}

export function openShowroomCatalog(selected?: ShowroomExhibitId) {
  if (!showroomLocation()) return;
  const floor = motorFloorAt(useGame.getState().playerPos[1]);
  useShowroomShop.setState({ selected: selected ?? MOTOR_GALLERIES[floor].exhibits[0]!.id });
  useHud.getState().setSheet("showroom");
}

function openShowroomGearCatalog() {
  if (showroomLocation()) useHud.getState().setSheet("showroom-gear");
}

export async function loadShowroomCatalog() {
  // Finish any older poll, then register the landed pose before asking for the server quote.
  if (!showroomLocation()) return undefined;
  await mobilityCommand("read");
  if (!showroomLocation()) return undefined;
  await mobilityCommand("read");
  const location = showroomLocation();
  return location ? garasiCommand("showroom-read", location) : undefined;
}

export async function purchaseShowroomItem(
  kind: GarasiKind | "showroom" | "motor" | "niaga",
  itemId: string,
  requestId: string,
  slot?: number,
) {
  const location = showroomLocation();
  if (!location) return false;
  if (kind === "motor" || kind === "niaga") {
    if (kind === "motor") {
      const result = await ojekCommand("buy_motor", { model: itemId, requestId });
      if (result?.ojek.motor?.id !== itemId) return false;
    } else {
      if (slot == null) return false;
      const variant = itemId.slice("niaga:".length);
      const result = await warungCommand("delivery_buy_vehicle", {
        vehicleId: slot,
        variant,
        requestId,
      });
      if (
        !result?.delivery?.vehicles.some(
          (v) => v.id === slot && v.ownership === "owned" && v.variant === variant,
        )
      )
        return false;
    }
    await garasiCommand("read");
    return true;
  }
  const snapshot =
    kind === "showroom"
      ? await garasiCommand("showroom-buy", { ...location, itemId, requestId })
      : await garasiCommand("buy", { kind, itemId, requestId });
  if (!snapshot?.garasi.owned.some((item) => item.kind === kind && item.itemId === itemId))
    return false;
  if (kind === "car" || (kind === "showroom" && !isMotorcycle(itemId))) playCashRegister();
  void warungCommand("read");
  return true;
}

export async function equipShowroomGear(kind: GearKind, itemId: string) {
  if (!showroomLocation()) return false;
  return Boolean(await garasiCommand("equip", { kind, itemId }));
}

const VEHICLE_REACH = 4.3;

export function showroomVehicleContextActions(): ContextAction[] {
  if (!showroomLocation()) return [];
  const [x, y, z] = useGame.getState().playerPos;
  const [ox, , oz] = SHOWROOM_ROOM.origin;
  const floor = motorFloorAt(y);
  const oy = MOTOR_FLOORS[floor].y;
  if (onMotorStairs(x, z) || Math.abs(y - oy - 0.83) > 1.65) return [];
  let closest: (typeof SHOWROOM_EXHIBITS)[number] | undefined;
  let distance = Infinity;
  for (const exhibit of MOTOR_GALLERIES[floor].exhibits) {
    const d = Math.hypot(x - (ox + exhibit.x), z - (oz + exhibit.z));
    if (d <= VEHICLE_REACH && d < distance) {
      closest = exhibit;
      distance = d;
    }
  }
  const [gearX, , gearZ] = SHOWROOM_GEAR_ANCHOR;
  const gearDistance = Math.hypot(x - gearX, z - gearZ);
  if (floor === 1 && gearDistance <= 3.4 && gearDistance < distance) {
    return [
      {
        id: "showroom:gear",
        label: "Lihat perlengkapan",
        title: "Helm dan Jaket",
        priority: 4,
        distance: gearDistance,
        busy: false,
        anchor: () => [...SHOWROOM_GEAR_ANCHOR],
        execute: openShowroomGearCatalog,
      },
    ];
  }
  if (closest) {
    const { id, model, name, x: standX, z: standZ } = closest;
    return [
      {
        id: `showroom:vehicle:${id}`,
        label: "Lihat kendaraan",
        title: name,
        priority: 4,
        distance,
        busy: false,
        anchor: () => [ox + standX, oy + VEHICLE_DEFINITIONS[model].size[1] + 0.85, oz + standZ],
        execute: () => openShowroomCatalog(id),
      },
    ];
  }
  return [];
}
