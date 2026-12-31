import { useEffect, useRef } from "react";
import { Fish, Medal, Settings, Timer, X } from "lucide-react";
import { FishingActionIcon } from "./FishingActionIcon";
import {
  showTrophy,
  finishCatch,
  closeFishing,
  fishingAction,
  fishingNow,
  useFishing,
} from "@/game/fishing/store";
import { reelTarget } from "@/game/fishing/reel";
import { FISH_MEDALS, rareOdds } from "@/game/fishing/model";
import { fightMs, flightMs } from "@/game/fishing/float";
import { TimingRing } from "./TimingRing";
import { FishIcon } from "./FishIcon";
import { EnergyBar } from "./EnergyBar";
import { RestInvite } from "./TiredNotice";
import { useEnergy } from "@/game/energy/store";
import { useFishingPhase } from "@/game/fishing/use-fishing-phase";
import { useFishingPose } from "@/net/local-pose";
import { useHud } from "@/state/hud-store";
import { GameChoice } from "@/ui/game-ui/GamePrimitives";
import { useGame } from "@/state/game-store";
import { useGameUi } from "@/state/game-ui-store";
import { useTouchControls } from "@/hooks/use-touch";
import { GameButton, GameIconButton } from "@/ui/game-ui/GamePanel";
import "./context-actions.css";
import { WeeklyFishPanel } from "./WeeklyFishPanel";
import "./fishing.css";

export function FishingHud() {
  const state = useFishing(),
    { now, phase, active, pull, label, disabled } = useFishingPhase(),
    touch = useTouchControls();
  const sheet = useHud((s) => s.sheet),
    overlay = useGame((s) => s.overlay),
    blocked = useGameUi((s) => s.panels > 0 || s.portrait);
  const carrying = useFishingPose((s) => s.rod?.mode === "carry");
  const holding = useFishingPose((s) => !!s.trophy);
  const energy = useEnergy((s) => s.enabled);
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
    if (
      state.open &&
      !state.error &&
      !state.busy &&
      !sheet &&
      phase === "bite" &&
      key !== lastBite.current
    ) {
      lastBite.current = key;
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden)
        navigator.vibrate?.([80, 50, 100]);
    }
  }, [state.open, state.error, state.busy, sheet, phase, state.data?.cast]);
  if (sheet || overlay !== "none" || blocked) return null;
  if (!state.open) {
    const fishHeld = holding && !!state.trophy;
    if (!fishHeld && !carrying) return null;
    return (
      <div className="fish-hand-tools">
        {fishHeld && (
          <GameButton className="fish-show" onClick={showTrophy}>
            <Fish size={20} aria-hidden />
            Pamer
          </GameButton>
        )}
        <GameIconButton
          label={fishHeld ? "Simpan ikan yang dipamerkan" : "Simpan pancing"}
          className="fish-put-away"
          onClick={() =>
            useFishing.setState(fishHeld ? { trophy: null, trophyId: null } : { carryRod: false })
          }
        >
          <X size={21} aria-hidden />
        </GameIconButton>
      </div>
    );
  }
  const caught = state.data?.catch,
    fish = state.data?.fish.find((f) => f.id === caught?.fishId),
    cast = state.data?.cast;
  const record = state.data?.collection.find((c) => c.fishId === caught?.fishId);
  if (caught && state.revealStarted !== null) {
    const age = performance.now() - state.revealStarted;
    if (age < fightMs(caught.tier) + flightMs)
      return (
        <div data-fishing-hud role="status" className="fish-announce">
          Menggulung senar…
        </div>
      );
    return (
      <section
        data-fishing-hud
        data-fishing-phase="caught"
        className="fish-prize"
        aria-label="Hasil pancing"
        aria-live="polite"
      >
        <strong>{fish?.name ?? caught.fishId}</strong>
        <div className="fish-disc" data-tier={caught.tier}>
          <span className="sr-only">{caught.tier}</span>
          <FishIcon id={caught.fishId} />
          {record?.count === 1 && <span className="fish-new">Baru</span>}
        </div>
        <div className="fish-measure">
          <span>
            Ukuran <b>{caught.sizeCm.toFixed(1)} cm</b>
          </span>
          {record && (
            <span>
              Rekor terbaik <b>{record.bestCm.toFixed(1)} cm</b>
            </span>
          )}
        </div>
        {caught.medal && (
          <strong className="fish-medal">
            <Medal size={16} aria-hidden /> Medali {FISH_MEDALS[caught.medal - 1]} ikan minggu ini
          </strong>
        )}
        <div className="fish-prize-actions">
          <GameButton onClick={() => finishCatch(false)}>Simpan</GameButton>
          <GameButton
            disabled={!caught.proof && record?.bestCm !== caught.sizeCm}
            onClick={() => finishCatch(true)}
          >
            Pamer
          </GameButton>
        </div>
      </section>
    );
  }
  const strike = phase === "bite" && !state.busy && !state.error;
  const legacy = cast && !cast.shadow && active;
  const target = cast?.shadow ? reelTarget(cast) : 0;
  const taps = state.tapTimes.length;
  const full = target > 0 && taps === target;
  const missed = taps && !full ? "Tarikan belum penuh." : (state.miss ?? "Terlambat.");
  const text =
    state.error ||
    (state.busy
      ? ""
      : legacy && strike
        ? "Tarik saat jarum di hijau"
        : phase === "missed"
          ? missed + " Ikan kabur!"
          : phase === "ready"
            ? "Lempar kail"
            : "");
  return (
    <div data-fishing-hud data-fishing-phase={phase} className="fish-focus">
      {legacy && phase === "bite" && !state.busy && !state.error && (
        <TimingRing
          target={cast}
          start={cast.biteAt}
          clock={fishingNow}
          reverse={cast.step === 1}
          title={String(cast.step + 1) + " / 3"}
          action="Tarik"
        />
      )}
      {energy && (
        <div className="fish-energy">
          <EnergyBar />
        </div>
      )}
      <RestInvite />
      <div className="fish-tools">
        <GameIconButton
          label="Pengaturan memancing"
          onClick={() => {
            useFishing.setState({ browsing: true });
            useHud.getState().setSheet("fishing-settings");
          }}
        >
          <Settings size={20} />
        </GameIconButton>
        <GameIconButton label="Berhenti memancing" onClick={closeFishing}>
          <X size={20} />
        </GameIconButton>
      </div>
      {cast?.shadow && (strike || (full && state.busy)) ? (
        <div className="fish-announce fish-reel">
          <div className="fish-reel-line">
            <b aria-hidden>!</b>
            <span role="status">
              {full ? "Menggulung…" : touch ? "Ketuk terus!" : "Tarik terus!"}
            </span>
            <strong>
              {taps}/{target}
            </strong>
            {!full && (
              <span
                role="timer"
                aria-label="Waktu menarik ikan"
                data-urgent={cast.expiresAt - now < 1000}
              >
                <Timer size={15} aria-hidden />
                {(Math.max(0, Math.ceil((cast.expiresAt - now) / 100)) / 10)
                  .toFixed(1)
                  .replace(".", ",")}{" "}
                s
              </span>
            )}
          </div>
          <progress aria-label="Tarikan ikan" max={target} value={taps} />
        </div>
      ) : (
        text && (
          <div className="fish-announce" role="status">
            {strike && <b aria-hidden>!</b>}
            {text}
            {strike && cast && (
              <progress
                aria-label="Waktu menarik ikan"
                max={cast.expiresAt - cast.biteAt}
                value={Math.max(0, cast.expiresAt - now)}
              />
            )}
          </div>
        )
      )}
      {!touch && (
        <button
          className="fish-hook"
          aria-label={label}
          aria-keyshortcuts="Space"
          onKeyDown={(event) => {
            if (event.repeat) event.preventDefault();
          }}
          onClick={() => void fishingAction()}
          disabled={disabled}
        >
          <FishingActionIcon pull={pull} />
          <span>{state.error ? "Coba lagi" : pull ? "Tarik" : "Spasi"}</span>
        </button>
      )}
    </div>
  );
}
export function FishingSettings() {
  const s = useFishing();
  const active = s.data?.rods.find((r) => r.id === s.rodId);
  const { phase } = useFishingPhase();
  useEffect(() => {
    useFishing.setState({ browsing: true });
    return () => useFishing.setState({ browsing: false });
  }, []);
  return (
    <section className="fishing-settings" aria-label="Pengaturan memancing">
      <p className="fishing-settings-hint">
        Tunggu pelampung tenggelam dan tanda seru muncul. Ketuk Tarik atau tekan Spasi berulang kali
        sampai bar hijau penuh. Jika terlalu cepat atau waktu habis, ikan kabur. Kilau di air
        menandai ikan langka. Bergerak untuk berhenti.
      </p>
      {s.error && <p role="alert">{s.error}</p>}
      {s.data?.weekly && <WeeklyFishPanel weekly={s.data.weekly} />}
      <div className="fishing-rod-choice">
        <span>Pancing aktif{active?.rareChance != null && " · " + rareOdds(active)}</span>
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
