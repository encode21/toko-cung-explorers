import { useEffect, useState } from "react";
import { modes, gunMaps } from "../../../../relay/arena-world.mjs";
import { useArena, type Match } from "@/game/arena/store";

/** Long enough to read, and gone well before the relay's opening countdown ends. */
const SHORTEST = 2600,
  LONGEST = 15000;
const tips = [
  "Berhenti atau jongkok sebelum menembak supaya peluru lebih rapat.",
  "Bom asap menutup pandangan lawan, termasuk bot.",
  "Langkah lari terdengar lawan. Jalan biasa tidak.",
  "Lempar granat ke balik tembok. Pantulannya bisa diarahkan.",
  "Pistol selalu siap lebih cepat daripada isi ulang.",
];
export const mapPicture = (field?: string) =>
  "/assets/arena/maps/" + (field || "cawang") + ".webp?v=2";

/** Covers the field until its models are on screen. */
export function MapLoader({ m }: { m: Match }) {
  const key = m.id + "/" + m.game;
  const ready = useArena((s) => s.ready === key);
  // Coming back to a running match, only wait for what is still missing.
  const [step, setStep] = useState<"wait" | "due" | "over">(m.intro > 0 ? "wait" : "due");
  useEffect(() => {
    const due = setTimeout(() => setStep("due"), SHORTEST);
    // Never lock anyone out of a match over a slow download.
    const over = setTimeout(() => setStep("over"), LONGEST);
    return () => {
      clearTimeout(due);
      clearTimeout(over);
    };
  }, []);
  if (step === "over" || (step === "due" && ready)) return null;
  const map = gunMaps.find((v) => v.id === m.field) ?? gunMaps[0]!;
  return (
    <div className="battle-loader" role="status">
      <img src={mapPicture(m.field)} alt="" />
      <div>
        <small>
          {modes[m.mode]} · {m.size} vs {m.size}
        </small>
        <strong>{map.name}</strong>
        <p>{map.detail}</p>
      </div>
      <footer>
        <span>{tips[m.game % tips.length]}</span>
        <b>{ready ? "Siap" : "Memuat map"}</b>
        <i data-ready={ready || undefined} />
      </footer>
    </div>
  );
}
