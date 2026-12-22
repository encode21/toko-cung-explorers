import { useEffect, useState } from "react";
import { fishingPhase } from "./model";
import { escapeProgress } from "./float";
import { castProgress, fishingNow, useFishing } from "./store";

export function useFishingPhase() {
  const { open, data, castStarted, busy, pending, error, revealStarted } = useFishing();
  const [now, setNow] = useState(fishingNow);
  useEffect(() => {
    if (!open) return;
    setNow(fishingNow());
    const timer = setInterval(() => setNow(fishingNow()), 60);
    return () => clearInterval(timer);
  }, [open, data]);
  const cast = data?.cast;
  const phase = fishingPhase(cast ?? null, now);
  const casting =
    (busy && pending?.action === "cast") || (phase === "waiting" && castProgress(castStarted) < 1);
  const escaping = phase === "missed" && !!cast && escapeProgress(cast, data!.serverNow, now) < 1;
  const active = phase === "waiting" || phase === "bite";
  const pull = active && !casting && !error;
  const label = error
    ? "Coba lagi"
    : casting
      ? "Melempar kail"
      : pull
        ? "Tarik kail"
        : "Lempar kail";
  return {
    now,
    phase,
    active,
    pull,
    label,
    disabled: busy || casting || escaping || revealStarted !== null,
  };
}
