import { useEffect } from "react";
import { useChannels } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useHome } from "@/game/home/store";
import { useDriving } from "@/game/navigation/drive-guide";
import { exitWarung, useWarung } from "@/game/warung/store";
import { emptyInbox, useCommunity, refreshInbox } from "@/game/social/community";

import { returnFromVisit } from "./activities";

export function CommunityRuntime() {
  const room = useChannels((s) => (s.playing ? s.lease?.channel : null));
  const player = useChannels((s) => s.lease?.playerId);
  const visit = useCommunity((s) => s.visit);
  const home = useHome((s) => s.inside && !!s.guest);
  const shop = useWarung((s) => s.inside?.id);
  const open = useHud((s) => s.sheet === "community");
  const friendsOpen = useCommunity((s) => open && s.tab === "people");
  const gate = useCommunity((s) => s.ride?.gate);
  const finish = useCommunity((s) => s.ride?.route.length);
  const driving = useDriving();

  useEffect(() => {
    if (!room?.startsWith("CHANNEL-") || !player) return;
    return () => {
      const closingShop = useCommunity.getState().visit?.shop;
      useCommunity.setState({ inbox: emptyInbox, ride: null, visit: null, dismissedRide: null });
      if (closingShop && useWarung.getState().inside?.id === closingShop) exitWarung();
      if (useHome.getState().guest) {
        useHome.setState({ inside: false, guest: null });
        useGame.getState().requestTeleport([0, 0.83, 12]);
      }
    };
  }, [room, player]);

  useEffect(() => {
    if (!room?.startsWith("CHANNEL-") || !player) return;
    let live = true;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const before = useCommunity.getState().inbox;
      try {
        await refreshInbox();
        if (!live) return;
        failures = 0;
        const inbox = useCommunity.getState().inbox;
        const next = inbox.invitations.find(
          (i) => !i.sent && !i.active && !before.invitations.some((p) => p.id === i.id),
        );
        if (next && !open)
          useGame.getState().setToast(`Undangan dari ${next.name} · Handphone → Bareng`);
        if (!open && inbox.convoy && inbox.convoy.id !== before.convoy?.id)
          useGame
            .getState()
            .setToast(
              driving && inbox.convoy.room === room
                ? "Teman satu klub menunggu di Jalan Utama."
                : "Konvoi klub dibuka! Buka Bareng → Klub mobil.",
            );
        const duel = inbox.duel;
        if (duel && !duel.result && duel.id !== before.duel?.id)
          useGame.getState().setToast(`Duel dengan ${duel.name} dimulai! Ayo ke dermaga.`);
        if (duel?.result && duel.id === before.duel?.id && !before.duel.result)
          useGame.getState().setToast(`${duel.result} · Lihat hasil di Bareng → Duel.`);
        if (visit && !inbox.visits.includes(visit.id)) {
          returnFromVisit();
          useGame.getState().setToast("Kunjungan sudah berakhir.");
        }
      } catch {
        if (live && visit && ++failures >= 3) returnFromVisit();
      }
      if (live) timer = setTimeout(poll, open || visit || home || driving ? 4000 : 15000);
    }
    void poll();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [room, player, open, friendsOpen, visit, home, driving]);

  useEffect(() => {
    if (!visit || (visit.shop ? visit.shop === shop : home)) return;
    returnFromVisit();
  }, [visit, shop, home]);

  useEffect(() => {
    const game = useGame.getState();
    if (gate != null && gate !== finish) {
      game.setWaypoint(`convoy-${gate}`);
      if (gate === 1) game.setToast("Konvoi mulai! Ikuti panah ke titik pertama.");
    } else {
      if (game.waypoint?.startsWith("convoy-")) game.setWaypoint(null);
      if (gate != null) game.setToast("Finis! Lihat rombongan di Bareng → Klub.");
    }
  }, [gate, finish]);
  return null;
}
