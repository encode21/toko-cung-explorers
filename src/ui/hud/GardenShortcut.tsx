import { useEffect } from "react";
import { useAccount } from "@/auth/useSession";
import { useGang } from "@/game/gang/store";
import { canLeaveHome } from "@/game/home/model";
import { leaveHome, useHome } from "@/game/home/store";
import { useHomeDesign } from "@/game/home/design-store";
import { useProlog } from "@/game/prolog/store";
import { houseLevel } from "@/game/kebun/model";
import { loadKebun, resetKebun, tickGarden } from "@/game/kebun/store";

export function KebunRuntime() {
  const gang = useGang((s) => s.inside);
  const level = useGang((s) => houseLevel(s.data?.houses.find((h) => h.mine)));
  const user = useAccount((s) => s.user?.id);
  useEffect(() => {
    if (gang === null) return;
    void loadKebun();
    const timer = window.setInterval(tickGarden, 1000);
    return () => {
      window.clearInterval(timer);
      resetKebun();
    };
  }, [gang, user, level]);
  return null;
}

export function GardenShortcut() {
  const ready = useProlog((s) => canLeaveHome(s.data));
  const editing = useHomeDesign((s) => s.editing);
  const leaving = useHome((s) => s.leaving);
  if (!ready || editing) return null;
  return (
    <button
      type="button"
      data-hud-control
      className="home-game-shortcut garden-shortcut"
      aria-label="Ke kebun belakang"
      disabled={leaving}
      onClick={() => void leaveHome("garden")}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="33" r="30" fill="#347352" />
        <circle cx="32" cy="30" r="29" fill="#78be45" stroke="#fff1ac" strokeWidth="2" />
        <path
          d="M10 21Q16 8 29 7"
          fill="none"
          stroke="#b5ea77"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M33 42V28Q35 12 52 14Q52 29 33 28M33 35Q30 18 13 22Q12 37 33 35"
          fill="#e3fc90"
          stroke="#286440"
          strokeWidth="3.3"
          strokeLinejoin="round"
        />
        <path
          d="M14 46Q33 31 50 46L47 50H17Z"
          fill="#f2b96c"
          stroke="#854b32"
          strokeWidth="3.3"
          strokeLinejoin="round"
        />
      </svg>
      <span>Kebun</span>
    </button>
  );
}
