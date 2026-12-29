import { roadRoute } from "../navigation/roads.ts";
import { ease } from "../vehicles/boarding.ts";
import { VEHICLE_DEFINITIONS, vehicleSeatAnchor } from "../vehicles/definitions.ts";
import { pathLength, sampleRide } from "../world/bus-motion.ts";
import type { BuildingLot, Point } from "../world/outdoor-layout";
import { lotFront, lotRoadZ } from "../warung/lots.ts";
import { smoothRoadPath } from "../world/road-path.ts";
import { deliveryApproach } from "./dropoff.ts";
import { adminTrip, type DeliverySnapshot, type DeliveryVehicle } from "./model.ts";

export type DeliveryDock = Point & {
  yaw: number;
  side: 1 | -1;
  road: number;
  gangExit?: Point;
  alleyExit?: Point;
};

export function cityDock(lot: BuildingLot): DeliveryDock {
  const [x, z] = lotFront(lot, 1.6);
  const dock = {
    x,
    z,
    yaw: lot.rotation,
    road: lotRoadZ(lot) - lot.depth / 2 - 1.6,
    side: 1 as const,
  };
  // Leave the pedestrian lane through its mouth before joining the road network.
  if (lot.id.startsWith("infill-west"))
    return { ...dock, alleyExit: { x: x - dock.road, z: z < 20 ? 15.2 : 24.8 } };
  if (lot.id.startsWith("infill-north"))
    return { ...dock, alleyExit: { x: -28.4, z: z - dock.road } };
  return dock;
}

export function packingSpot(dock: DeliveryDock) {
  return {
    x: dock.x - 1.4 * dock.side * Math.cos(dock.yaw),
    z: dock.z + 1.4 * dock.side * Math.sin(dock.yaw),
  };
}

/** The admin stands next to the parcel. Any closer to the door is inside the shop's porch. */
export function adminSpot(dock: DeliveryDock) {
  const { x, z } = packingSpot(dock);
  return {
    x: x - 0.9 * dock.side * Math.cos(dock.yaw),
    z: z + 0.9 * dock.side * Math.sin(dock.yaw),
  };
}

export function courierKind(vehicle: DeliveryVehicle) {
  if (vehicle.type === "motor") return "motorcycle";
  if (vehicle.type === "truk") return "truck";
  return vehicle.variant?.startsWith("pickup_") ? "pickup" : "viar";
}

/** Multiple stops on one dispatch share the driver, the vehicle and its ETA. */
export function courierTrips(delivery: DeliverySnapshot) {
  return delivery.vehicles.flatMap((vehicle) => {
    const orders = delivery.orders.filter(
      (o) => !o.assignedSelf && o.status === "IN_TRANSIT" && o.etaAt && o.vehicleId === vehicle.id,
    );
    const order = orders[0];
    const courier = order && delivery.couriers.find((c) => c.id === order.courierId);
    if (!order || !courier) return [];
    const boxes = orders.reduce((sum, o) => sum + o.boxes, 0);
    return [{ order, courier, vehicle, boxes }];
  });
}

type CourierAlert = {
  key: string;
  title: string;
  text: string;
  hint?: string;
  tab: "kurir" | "antar";
  /** Set when the owner can approve the admin's trip from the popup. */
  trip?: NonNullable<ReturnType<typeof adminTrip>>;
};

/** What the owner should know without opening Warungku: a waiting admin, road trouble, sickness. */
export function courierAlerts(delivery: DeliverySnapshot): CourierAlert[] {
  const trip = adminTrip(delivery);
  // A courier on the road frees up on their own, so only report a wait the owner must solve.
  const stuck = trip?.waiting && !delivery.couriers.some((c) => c.status !== "IDLE");
  const waiting: CourierAlert[] =
    trip && (!trip.waiting || stuck)
      ? [
          {
            // A dismissed wait must not hide the request that follows it.
            key: `offer-${trip.offer.id}${stuck ? "-wait" : ""}`,
            title: stuck ? `Paket ${trip.offer.npcName} menunggu` : `${trip.admin.name} minta izin`,
            text: stuck
              ? `${trip.offer.boxes} dus sudah disiapkan ${trip.admin.name}.`
              : `${trip.offer.boxes} dus untuk ${trip.offer.npcName} sudah siap. Boleh ${trip.courier!.name} berangkat?`,
            tab: trip.courier ? "antar" : "kurir",
            ...(trip.waiting ? { hint: trip.waiting } : { trip }),
          },
        ]
      : [];
  const sick: CourierAlert[] = delivery.couriers
    .filter((c) => c.status === "SICK")
    .map((c) => ({
      // Only paying cures a courier, so a new pay day means a new sickness.
      key: `sick-${c.id}-${c.lastPaidDay}`,
      title: `${c.name} sakit`,
      text: "Belum bisa mengantar pesanan.",
      hint: "Bayar gaji kurir hari ini supaya pulih.",
      tab: "kurir",
    }));
  const trouble: CourierAlert[] = courierTrips(delivery).flatMap(({ order, courier }) =>
    order.gimmick
      ? [
          {
            key: `trip-${order.id}`,
            title: `${order.gimmick.label} · ${courier.name}`,
            text: order.gimmick.text,
            hint: `Paket ${order.npcName} tetap diantar, tapi sampainya lebih lama.`,
            tab: "antar",
          },
        ]
      : [],
  );
  return [...waiting, ...trouble, ...sick];
}

type Kind = ReturnType<typeof courierKind>;

// Local +z runs along the street. The courier starts directly behind the bed, on the pavement.
export function courierTrip(dock: DeliveryDock, kind: Kind, destination: Point) {
  const bike = kind === "motorcycle" || kind === "viar";
  const body = VEHICLE_DEFINITIONS[kind];
  const back = body.size[2] / 2 + 0.55;
  const [doorX, , doorZ] = body.seats[0]!.door;
  const seat = vehicleSeatAnchor(kind, { x: 0, z: 0, yaw: 0 });
  const spot = packingSpot(dock);
  const exit = dock.gangExit ?? dock.alleyExit;
  const reverse =
    exit && (exit.x - dock.x) * Math.cos(dock.yaw) - (exit.z - dock.z) * Math.sin(dock.yaw) < 0;
  const yaw = dock.yaw + ((reverse ? -1 : 1) * Math.PI) / 2;
  const across = reverse ? -dock.road : dock.road;
  const start = {
    x: spot.x + back * Math.sin(yaw) - across * Math.cos(yaw),
    z: spot.z + back * Math.cos(yaw) + across * Math.sin(yaw),
  };
  const road = dock.gangExit
    ? [dock.gangExit]
    : roadRoute(dock.alleyExit ?? { ...start, yaw }, deliveryApproach(destination));
  const path = smoothRoadPath([
    start,
    ...road.filter((p, i) => i > 0 || Math.hypot(p.x - start.x, p.z - start.z) > 0.5),
  ]);
  const length = pathLength(path);
  const reach = 0.8 + dock.road / 1.85;
  const loaded = reach + 0.75;
  const corner = loaded + doorX / 2.4;
  const board = corner + (back + doorZ) / 2.4;
  const depart = board + 0.9;
  const facing = (-Math.sign(across) * Math.PI) / 2;
  const view = {
    eye: { x: spot.x + Math.sin(yaw) * (6 + back), z: spot.z + Math.cos(yaw) * (6 + back) },
    focus: { x: start.x * 0.65 + spot.x * 0.35, z: start.z * 0.65 + spot.z * 0.35 },
  };

  function pose(seconds: number, duration: number) {
    const walk = Math.min(1, Math.max(0, (seconds - 0.8) / (reach - 0.8)));
    const transfer = ease(reach + 0.1, loaded, seconds);
    const round = ease(loaded, corner, seconds);
    const approach = ease(corner, board, seconds);
    const mount = ease(board, depart - 0.15, seconds);
    const drive = ease(depart, duration, seconds);
    const vehicle = drive && length ? sampleRide(path, length * drive) : { ...start, yaw };
    const riding = bike ? "RideBike" : "RideDrive";
    const boarding = bike ? "RideMount" : "RideBoard";
    return {
      vehicle,
      x: across * (1 - walk) + doorX * round + (seat.x - doorX) * mount,
      y: (seat.y - 0.83) * mount + 0.1 * Math.sin(mount * Math.PI),
      z: -back + (doorZ + back) * approach + (seat.z - doorZ) * mount,
      yaw:
        facing * (1 - ease(reach - 0.35, reach, seconds)) +
        (Math.PI / 2) *
          (ease(loaded - 0.1, loaded + 0.2, seconds) - ease(corner - 0.18, corner + 0.12, seconds)),
      lift: ease(0.18, 0.7, seconds),
      transfer,
      loaded: seconds >= loaded,
      boarding: seconds >= board,
      speed: seconds >= board ? 0 : seconds >= loaded ? 2.4 : walk > 0 && walk < 1 ? 1.85 : 0,
      animation:
        seconds < loaded ? "CarryBox" : seconds < board ? "Walk" : mount < 0.7 ? boarding : riding,
    } as const;
  }
  return { pose, depart, back, view };
}
