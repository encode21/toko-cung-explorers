import { useEffect, useRef } from "react";
import { Settings } from "lucide-react";
import { closeFishing, fishingAction, fishingNow, useFishing } from "@/game/fishing/store";
import { TimingRing } from "./TimingRing";
import { TIER_COLORS } from "@/game/fishing/model";
import { FishIcon } from "./FishIcon";
import { useFishingPhase } from "@/game/fishing/use-fishing-phase";
import { useHud } from "@/state/hud-store";
import { GameChoice } from "@/ui/game-ui/GamePrimitives";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { useTouchControls } from "@/hooks/use-touch";
import { GameButton, GameIconButton } from "@/ui/game-ui/GamePanel";
import "./context-actions.css";
import "./fishing.css";

export function FishingHud() {
  const state = useFishing(),
    { now, phase, revealing } = useFishingPhase(),
    touch = useTouchControls();
  const sheet = useHud((s) => s.sheet),
    overlay = useGame((s) => s.overlay),
    blocked = useGameUi((s) => s.panels > 0 || s.portrait);
  const lastBite = useRef("");
  useEffect(() => {
    if (!state.open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !useHud.getState().sheet) closeFishing();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [state.open]);
  useEffect(() => {
    const key = `${state.data?.cast?.id}:${state.data?.cast?.step}`;
    if (state.open && phase === "bite" && key !== lastBite.current) {
      lastBite.current = key;
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        navigator.vibrate?.([80, 50, 100]);
    }
  }, [state.open, phase, state.data?.cast]);
  if (sheet || overlay !== "none" || blocked) return null;
  if (!state.open) return null;
  const caught = state.data?.catch,
    fish = state.data?.fish.find((f) => f.id === caught?.fishId),
    cast = state.data?.cast;
  const active = cast && (phase === "bite" || (phase === "waiting" && cast.step > 0));
  const message =
    state.error ||
    (state.busy
      ? "Memproses…"
      : active
        ? `${cast.step ? "Tepat!" : "Ikan menyambar!"} Tarik di hijau · ${cast.step + 1}/3`
        : phase === "waiting"
          ? "Tunggu sambaran… Tarik 3× di hijau."
          : phase === "caught" && fish && caught
            ? `${fish.name} · ${fish.tier} · ${caught.sizeCm.toFixed(1)} cm · Masuk inventory`
            : phase === "missed"
              ? `${state.miss ?? "Waktu habis."} Ikan lepas · Lempar lagi`
              : "Siap memancing");
  return (
    <>
      {active && !state.busy && !state.error && cast.greenAt && (
        <TimingRing
          target={cast}
          start={cast.biteAt}
          clock={fishingNow}
          reverse={cast.step === 1}
          title={`${cast.step + 1} / 3`}
          action="Tarik"
        />
      )}
      <div className="activity-status fishing-status-card" data-fishing-hud>
        <div className="activity-status-line">
          <span role="status" aria-atomic="true" data-fishing-phase={phase}>
            {phase === "caught" && fish && caught && (
              <FishIcon id={caught.fishId} glow={TIER_COLORS[caught.tier]} className="fish-icon" />
            )}
            {message}
          </span>
          <GameIconButton
            label="Pengaturan memancing"
            onClick={() => {
              useFishing.setState({ browsing: true });
              useHud.getState().setSheet("fishing-settings");
            }}
          >
            <Settings size={18} aria-hidden="true" />
          </GameIconButton>
        </div>
        {!touch && (
          <GameButton
            className="fishing-cast-button"
            onClick={() => void fishingAction()}
            disabled={state.busy || revealing}
            aria-label={
              state.error
                ? "Coba lagi"
                : phase === "bite" || phase === "waiting"
                  ? "Tarik kail"
                  : "Lempar kail"
            }
          >
            {state.error
              ? "Coba lagi"
              : phase === "bite" || phase === "waiting"
                ? "Tarik kail"
                : "Lempar kail"}
          </GameButton>
        )}
        {phase === "bite" && cast && (
          <progress
            aria-label="Waktu menarik ikan"
            max={cast.expiresAt - cast.biteAt}
            value={Math.max(0, cast.expiresAt - now)}
          />
        )}
      </div>
    </>
  );
}
export function FishingSettings() {
  const s = useFishing();
  const { phase } = useFishingPhase();
  useEffect(() => {
    useFishing.setState({ browsing: true });
    return () => useFishing.setState({ browsing: false });
  }, []);
  return (
    <section className="fishing-settings" aria-label="Pengaturan memancing">
      <p className="fishing-settings-hint">
        Tunggu sambaran. Tekan tombol kail atau Spasi saat jarum melewati hijau bertanda wajik.
        Berhasil 3 kali berturut-turut untuk menggulung senar. Perhatikan perubahan arah dan
        kecepatan. Kuning, merah, atau kehabisan waktu membuat ikan lepas. Bergerak untuk berhenti.
      </p>
      {s.error && <p role="alert">{s.error}</p>}
      <div className="fishing-rod-choice">
        <span>Pancing aktif</span>
        <GameChoice
          label="Pilih pancing"
          options={(s.data?.rods ?? [])
            .filter((r) => s.data!.ownedRods.includes(r.id))
            .map((r) => ({ value: r.id, label: r.name }))}
          value={s.rodId}
          disabled={s.busy || !!s.pending || ["waiting", "bite"].includes(phase)}
          onChange={(rodId) => useFishing.setState({ rodId })}
        />
      </div>
      <div className="fishing-settings-actions">
        <GameButton
          className="fishing-stop-button"
          onClick={() => {
            closeFishing();
            useHud.getState().setSheet(null);
          }}
        >
          Berhenti memancing
        </GameButton>
        <GameButton
          className="fishing-collection-button"
          onClick={() => {
            closeFishing();
            useHud.getState().setSheet("inventory");
          }}
        >
          Koleksi ikan
        </GameButton>
      </div>
    </section>
  );
}
