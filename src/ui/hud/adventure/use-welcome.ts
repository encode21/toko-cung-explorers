import { useEffect, useState } from "react";
import { pollWarung } from "@/game/warung/store";
import { worldRequest } from "@/services/world/client";

export interface ReturnVisit {
  visit: number | null;
  since: string;
  claim: number | null;
  sales: number;
  votes: number;
  market: { name: string; before: number; price: number } | null;
  missions: number;
  record: { class: string; elapsed: number } | null;
}
export function useWelcome(id: string | undefined, playing: boolean) {
  const [visit, setVisit] = useState<(ReturnVisit & { account: string }) | null>(null);
  useEffect(() => {
    if (!id || !playing) return;
    setVisit(null);
    let active = true;
    async function load() {
      await pollWarung(false);
      if (!active) return;
      const data = await worldRequest<ReturnVisit>("adventure", { action: "welcome" });
      if (!active || !data.visit) return;
      try {
        if (localStorage.getItem("ad-visit-" + id) === String(data.visit)) return;
      } catch {
        /* private browsing */
      }
      setVisit({ ...data, account: id! });
    }
    void load().catch(() => {
      /* A failed recap must never block login. */
    });
    return () => {
      active = false;
    };
  }, [id, playing]);
  return visit?.account === id ? visit : null;
}
