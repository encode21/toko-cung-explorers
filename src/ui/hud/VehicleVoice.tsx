import { useEffect, useState, type PointerEvent } from "react";
import { Flag, Mic, Volume2, VolumeX } from "lucide-react";
import { useMobility } from "@/game/mobility/store";
import { vehicleFor } from "@/game/vehicles/model";
import {
  followVehicle,
  reportVoice,
  talk,
  toggleVoiceMute,
  useVoice,
} from "@/game/voice/vehicle-voice";
import { voiceKey } from "@/game/voice/voice-key";
import { connectionId } from "@/net/channel-store";
import { GameButton, GameModal } from "../game-ui/GamePanel";
import "./vehicle-voice.css";

/** Keeps the voice room in step with the vehicle, also while a panel is open. */
export function VehicleVoiceRuntime() {
  const key = useMobility((s) =>
    voiceKey(vehicleFor(s.vehicles ?? [], connectionId), connectionId),
  );
  const canTalk = useVoice((s) => s.connected && s.speak);
  useEffect(() => void followVehicle(key), [key]);
  useEffect(() => () => void followVehicle(null), []);
  useEffect(() => {
    if (!canTalk) return;
    const down = (e: KeyboardEvent) => {
      if (e.code !== "KeyT" || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]"))
        return;
      talk(true);
    };
    const up = (e: KeyboardEvent) => e.code === "KeyT" && talk(false);
    const stop = () => talk(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [canTalk]);
  return null;
}

/** Hold to talk. Rendered beside the emote button, or beside the horn for a driver on a phone. */
export function TalkButton({ className, label = false }: { className: string; label?: boolean }) {
  const visible = useVoice((s) => s.connected && s.speak);
  const talking = useVoice((s) => s.talking);
  // The button may disappear mid-hold when the last passenger gets out.
  useEffect(() => () => talk(false), []);
  if (!visible) return null;
  const press = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    talk(true);
  };
  const release = () => talk(false);
  return (
    <button
      type="button"
      className={className + " voice-talk"}
      data-voice-talk
      // While driving, the shared touch surface routes this hold (MobileControls).
      data-vehicle-drive-action="talk"
      aria-label="Tahan untuk bicara (T)"
      title="Tahan untuk bicara (T)"
      aria-keyshortcuts="T"
      aria-pressed={talking}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => [" ", "Enter"].includes(e.key) && !e.repeat && talk(true)}
      onKeyUp={(e) => [" ", "Enter"].includes(e.key) && release()}
      onBlur={release}
    >
      {label ? <kbd>T</kbd> : <Mic aria-hidden />}
      {label && (talking ? "Bicara…" : "Tahan bicara")}
    </button>
  );
}

/** Who can hear you, who is talking, and the way to mute or report them. */
export function VoiceStatus() {
  const { connected, talking, people, muted } = useVoice();
  const [open, setOpen] = useState(false);
  const [reported, setReported] = useState<string[]>([]);
  if (!connected && !open) return null;
  const speaker = people.find((p) => p.speaking);
  const count = people.filter((p) => p.here).length;
  return (
    <>
      {connected && (
        <button
          type="button"
          className="voice-status"
          data-hud-control
          data-live={talking || !!speaker || undefined}
          aria-label="Voice kendaraan. Buka untuk membisukan atau melaporkan"
          onClick={() => setOpen(true)}
        >
          <Volume2 aria-hidden />
          <span role="status">
            {talking ? "Kamu bicara" : speaker ? speaker.name + " bicara" : `Voice · ${count}`}
          </span>
        </button>
      )}
      {open && (
        <GameModal
          className="game-light voice-panel"
          title="Voice kendaraan"
          onClose={() => setOpen(false)}
        >
          <p>Hanya orang di kendaraan yang sama yang bisa mendengar.</p>
          {!people.length && <p>Belum ada pemain lain.</p>}
          <ul>
            {people.map((p) => (
              <li key={p.id}>
                <span>
                  <b>{p.name}</b>
                  {!p.here && <small>Sudah turun</small>}
                </span>
                <GameButton
                  className="game-button-soft"
                  aria-pressed={muted.includes(p.id)}
                  onClick={() => toggleVoiceMute(p.id)}
                >
                  {muted.includes(p.id) ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  {muted.includes(p.id) ? "Dengarkan" : "Bisukan"}
                </GameButton>
                <GameButton
                  className="game-button-soft"
                  disabled={reported.includes(p.id)}
                  onClick={async () => {
                    if (await reportVoice(p.id)) setReported((ids) => [...ids, p.id]);
                  }}
                >
                  <Flag size={16} /> {reported.includes(p.id) ? "Dilaporkan" : "Laporkan"}
                </GameButton>
              </li>
            ))}
          </ul>
        </GameModal>
      )}
    </>
  );
}
