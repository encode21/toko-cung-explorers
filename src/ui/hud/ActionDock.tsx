import { Fragment, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useAccount } from "@/auth/useSession";
import { useModernHud } from "@/state/game-settings";
import { useProlog } from "@/game/prolog/store";
import { useGame } from "@/state/game-store";
import { ParcelShortcut } from "./DeliveryTracking";
import { DeliveryShortcut } from "./DeliveryShortcut";
import { missionsReady, useWorldMissions } from "@/game/world-missions/store";
import { MissionDot } from "./MissionNotifications";
import { useHud, type HudSheet } from "@/state/hud-store";
import { useDungeon } from "@/game/dungeon/store";
import { useFishing } from "@/game/fishing/store";
import { useEasyJobs } from "@/game/easyjobs/store";
import { canClaimLogin, useDailyLogin } from "@/game/daily/login";
import { HudMenuArtwork } from "./HudMenuArtwork";
import { PhoneAppArtwork } from "./PhoneAppArtwork";
import { PhoneShortcut } from "./PhoneShortcut";
import { PrologShortcut } from "./PrologShortcut";
import { SpawnButton } from "./SpawnButton";
import { StopGuidanceButton } from "./StopGuidanceButton";
import { useMobility } from "@/game/mobility/store";
import { connectionId } from "@/net/channel-store";
import { claimBeginnerGuideTooltip } from "./announcements";
import "./side-menus.css";

const GUIDE_TOOLTIP_DURATION_MS = 6000;

const MENUS = {
  left: [
    { id: "daily-missions", label: "Misi" },
    { id: "beginner-guide", label: "Panduan Pemula" },
    { id: "kulakan-book", label: "Buku Mbah" },
  ],
  right: [
    { id: "daily-login", label: "Login Harian" },
    { id: "phone", label: "Handphone" },
    { id: "map", label: "Peta" },
    { id: "inventory", label: "Tas" },
  ],
} as const;

function useCityMenu() {
  const inProlog = useProlog((s) => !!s.data && !s.data.completedAt);
  const claimable = useDailyLogin((s) => canClaimLogin(s.status));
  const right = MENUS.right.filter(({ id }) => id !== "daily-login" || (!inProlog && claimable));
  return { inProlog, right };
}

/** Keep the phone in its city slot without mounting the other city actions. */
export function CityPhoneDock() {
  const { right } = useCityMenu();
  const slot = right.findIndex(({ id }) => id === "phone");
  return (
    <div
      className="mmo-side-menu mmo-side-menu-right mmo-phone-only"
      data-side-menu="right"
      style={{ "--phone-slot": slot } as CSSProperties}
    >
      <PhoneShortcut onClick={() => useHud.getState().setSheet("phone")} />
    </div>
  );
}

/** Floating side shortcuts leave the centre of the world and movement controls clear. */
export function ActionDock({
  inHome,
  walkingMap = false,
}: {
  inHome: boolean;
  walkingMap?: boolean;
}) {
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const modern = useModernHud();
  const { inProlog, right } = useCityMenu();
  const missionsDot = useWorldMissions((s) => missionsReady(s.board));
  const sheet = useHud((s) => s.sheet);
  const accountId = useAccount((s) => s.user?.id ?? null);
  // A guest who chose "Lanjut bermain" can still sign up later.
  const guest = useAccount((s) => !!s.user?.guest);
  const canRegister = useProlog((s) => guest && !!s.data?.completedAt);
  const hintId = useId();
  const fishing = useFishing((s) => s.open);
  const harvesting = useEasyJobs((s) => !!s.harvest);
  const eligibleHint =
    !sheet && !inProlog && !dungeon && !inHome && !fishing && !harvesting
      ? "Bingung cara main? Buka Panduan Pemula di sini."
      : null;
  const presentedFor = useRef<string | null>(null);
  const [visibleFor, setVisibleFor] = useState<string | null>(null);
  useEffect(() => {
    if (!accountId || !eligibleHint || presentedFor.current === accountId) return;
    presentedFor.current = accountId;
    if (claimBeginnerGuideTooltip(accountId)) setVisibleFor(accountId);
  }, [accountId, eligibleHint]);
  useEffect(() => {
    if (!visibleFor) return;
    const timer = window.setTimeout(() => setVisibleFor(null), GUIDE_TOOLTIP_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [visibleFor]);
  const hint = visibleFor && visibleFor === accountId ? eligibleHint : null;
  // Driving frees the right column for the speedometer; the phone stays (ojol needs it on the road).
  const driving = useMobility((s) =>
    (s.vehicles ?? []).some((v) =>
      v.occupants.some(
        (o) => o.connectionId === connectionId && o.seat === 0 && o.status === "active",
      ),
    ),
  );
  const trackingParcel = useGame((s) => s.waypoint === "delivery-target" && !s.guidanceMuted);
  const toggle = useHud((s) => s.toggleSheet);

  const press = (id: Exclude<HudSheet, null> | "quests") => {
    setVisibleFor(null);
    if (id === "quests") {
      toggle("quests");
    } else toggle(id);
  };

  return (
    <div data-world-dock className="mmo-side-menus">
      {(["left", "right"] as const).map((side) => (
        <nav
          key={side}
          aria-label={`Menu ${side === "left" ? "kiri" : "kanan"}`}
          data-side-menu={side}
          data-guide-hint={side === "left" && hint ? true : undefined}
          className={`mmo-side-menu mmo-side-menu-${side}`}
        >
          {side === "left" && !dungeon && !inHome && !(walkingMap && trackingParcel) && (
            <ParcelShortcut />
          )}
          {side === "left" && inProlog && !dungeon && (
            <>
              <PrologShortcut />
              {!sheet && !walkingMap && <StopGuidanceButton />}
            </>
          )}
          {side === "left" && canRegister && !dungeon && (
            <button
              type="button"
              data-hud-control
              data-side-action="register"
              aria-label="Daftar akun"
              aria-haspopup="dialog"
              onClick={() => useProlog.setState({ registrationPrompt: true })}
              className="mmo-side-button"
            >
              <PhoneAppArtwork kind="profile" />
              <span className="mmo-side-label">Daftar</span>
            </button>
          )}
          {(side === "right" ? right : MENUS.left)
            .filter(
              ({ id }) =>
                (id !== "map" || walkingMap) &&
                (!inHome || id === "daily-missions" || id === "phone") &&
                (!dungeon || id === "phone") &&
                (!driving || side === "left" || id === "phone"),
            )
            .map(({ id, label }) =>
              id === "daily-missions" && inProlog ? (
                <DeliveryShortcut key={id} />
              ) : id === "phone" ? (
                <PhoneShortcut key={id} onClick={() => press("phone")} />
              ) : (
                <Fragment key={id}>
                  <button
                    type="button"
                    data-hud-control
                    data-side-action={id}
                    onClick={() => press(id)}
                    aria-label={id === "inventory" ? "Tas · Inventory" : label}
                    aria-describedby={id === "beginner-guide" && hint ? hintId : undefined}
                    aria-haspopup="dialog"
                    aria-expanded={sheet === id}
                    className={`mmo-side-button ${sheet === id ? "is-active" : ""}`}
                  >
                    {id === "beginner-guide" ? (
                      <img
                        className="mmo-menu-artwork mmo-guide-shortcut-portrait"
                        src="/assets/beginner-guide/koko-cung.webp"
                        alt=""
                        draggable={false}
                      />
                    ) : id === "map" ? (
                      <PhoneAppArtwork kind="map" />
                    ) : (
                      <HudMenuArtwork kind={id} />
                    )}
                    {id === "daily-missions" && missionsDot && (
                      <span
                        className="quest-notification-dot"
                        role="img"
                        aria-label="Ada hadiah misi"
                      />
                    )}
                    {id === "inventory" && <MissionDot scope="inventory" />}
                    <span className="mmo-side-label">
                      {modern && id === "beginner-guide"
                        ? "Panduan"
                        : modern && id === "daily-login"
                          ? "Harian"
                          : label}
                    </span>
                    {id === "beginner-guide" && hint && (
                      <span id={hintId} role="tooltip" className="mmo-guide-hint">
                        {hint}
                      </span>
                    )}
                  </button>
                  {id === "daily-missions" && <DeliveryShortcut />}
                </Fragment>
              ),
            )}
          {side === "right" && !dungeon && !sheet && !driving && !inHome && <SpawnButton />}
          {side === "left" && !inProlog && !dungeon && !sheet && !walkingMap && (
            <StopGuidanceButton />
          )}
        </nav>
      ))}
    </div>
  );
}
