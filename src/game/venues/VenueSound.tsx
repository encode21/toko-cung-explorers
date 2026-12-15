import { useEffect } from "react";
import { audioAudible, audioBus } from "@/game/audio/audio-manager";
import { getAudioContext } from "@/game/audio/audio-context";
import { startBed } from "@/game/audio/recorded-beds";
import { useGame } from "@/state/game-store";
import { HABITATS, type Site } from "./layout";
import { useSports } from "./sports";

function note(
  hz: number,
  end: number,
  length: number,
  volume: number,
  shape: OscillatorType = "sine",
) {
  const ctx = getAudioContext();
  if (!ctx || !audioAudible()) return;
  const source = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime;
  source.type = shape;
  source.frequency.setValueAtTime(hz, t);
  source.frequency.exponentialRampToValueAtTime(end, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(gain);
  gain.connect(audioBus("sfx"));
  source.start();
  source.stop(t + length);
}
export function VenueSound({ site }: { site: Site }) {
  useEffect(() => {
    if (site.sport === "zoo") {
      const ctx = getAudioContext();
      const bed = ctx ? startBed(ctx, audioBus("sfx"), "ambience/park-birds") : undefined;
      if (bed) bed.gain.gain.value = 0.24;
      const call = setInterval(() => {
        const [x, , z] = useGame.getState().playerPos;
        const i = HABITATS.findIndex((h) => Math.hypot(h.x + site.x - x, h.z + site.z - z) < 29);
        const sound = [
          [340, 210],
          [360, 690],
          [112, 43],
          [550, 850],
          [650, 240],
          [198, 105],
        ][i];
        if (sound)
          note(
            sound[0]!,
            sound[1]!,
            i === 2 ? 1.7 : 0.74,
            0.065,
            i === 2 ? "sawtooth" : "triangle",
          );
      }, 4200);
      return () => {
        clearInterval(call);
        bed?.stop();
      };
    }
    return useSports.subscribe((s, before) => {
      for (const m of s.matches) {
        const old = before.matches.find((n) => n.court === m.court);
        if (!old) continue;
        if (m.score.join() !== old.score.join()) {
          note(880, 1240, 0.32, 0.1);
          if (m.football)
            for (let i = 0; i < 14; i++) note(110 + i * 16, 220 + i * 21, 1.5, 0.014, "triangle");
        } else if (
          m.players.some((p, i) => Math.abs(p.swing) === 10 && old.players[i]?.swing !== p.swing) ||
          m.players.some((p) => Math.abs(p.swing) === 9)
        )
          note(m.football ? 145 : 620, 85, 0.12, 0.14);
      }
    });
  }, [site]);
  return null;
}
