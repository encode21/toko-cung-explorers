import { useEffect, useState } from "react";
import { useChannels } from "@/net/channel-store";
import { useGang } from "@/game/gang/store";
import { activeTrips } from "./delivery-route";
import { useWarung } from "./store";

// Wake up at the exact dispatch/return boundary even between fleet polls.
export function useDeliveryTrips() {
  const channel = useChannels((s) => s.lease?.channel);
  const shared = useWarung((s) => s.deliveryTrips);
  const owned = useWarung((s) => s.data?.warung?.deliveryTrips);
  const gang = useGang((s) => s.data?.deliveryTrips);
  const [tick, setTick] = useState(0);
  const all = [...shared, ...(owned ?? []), ...(gang ?? [])];
  const now = Date.now();
  const next = Math.min(...all.flatMap((t) => [t.departAt, t.returnAt]).filter((v) => v > now));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setTick((v) => v + 1), Math.max(1, next - Date.now()));
    return () => clearTimeout(timer);
  }, [next, tick]);
  return activeTrips(all, channel, now);
}
