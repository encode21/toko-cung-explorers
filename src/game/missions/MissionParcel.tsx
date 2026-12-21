/** @jsxImportSource @/game/jsx */
import { HeldCarton } from "@/game/avatar/HeldCarton";
import { useMissions } from "./store";
/** Cosmetic local parcel; no inventory, physics ownership, or player transform changes. */
export function MissionParcel() {
  const carrying = useMissions(
    (s) => !!s.session.active?.carrying && s.session.active.expiresAt > Date.now(),
  );
  return carrying ? <HeldCarton name="MissionParcel" /> : null;
}
