import { useId, useLayoutEffect, useRef } from "react";
import { Check, RotateCcw, Zap } from "lucide-react";
import {
  PLATE_LIMIT,
  PLATE_THEMES,
  STOCK_PLATE,
  plateInput,
  type PlateChoice,
  type PlateTheme,
} from "@/game/vehicles/license-plate";
import { drawPlate } from "@/game/vehicles/plate-art";
import "./workshop-plate.css";

const themes = Object.keys(PLATE_THEMES) as PlateTheme[];

function PlateFace({
  theme,
  text,
  electric,
}: {
  theme: PlateTheme;
  text: string;
  electric: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (canvas.current) drawPlate(canvas.current, theme, text, electric);
  }, [text, theme, electric]);
  return <canvas ref={canvas} width={360} height={126} aria-hidden />;
}

export function WorkshopPlate({
  choice,
  electric,
  busy,
  found,
  update,
}: {
  choice: PlateChoice;
  electric: boolean;
  busy: boolean;
  /** The car came from the old warehouse, so its own plate is on offer. */
  found: boolean;
  update: (change: PlateChoice) => void;
}) {
  const hint = useId();
  const text = choice.plateText ?? "";
  const theme = choice.plateTheme ?? "jakarta";
  const rearOnly = !!choice.plateRearOnly && !!text.trim();
  const sample = text.trim() || STOCK_PLATE;
  return (
    <div className="workshop-plate">
      <div className="workshop-setting">
        <h3>Plat nomor</h3>
        {electric && (
          <span className="workshop-ev">
            <Zap size={14} fill="currentColor" aria-hidden /> Listrik
          </span>
        )}
        <button
          type="button"
          className="workshop-brake-reset"
          disabled={busy || !text}
          onClick={() => update({ plateText: "", plateTheme: "jakarta", plateRearOnly: false })}
        >
          <RotateCcw size={14} aria-hidden /> Bawaan
        </button>
      </div>
      <div className="plate-field">
        <label>
          <input
            type="text"
            aria-label="Teks plat"
            aria-describedby={hint}
            value={text}
            disabled={busy}
            maxLength={PLATE_LIMIT}
            placeholder="Nama atau nomor"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="done"
            onFocus={(e) => {
              if (text === STOCK_PLATE) e.currentTarget.select();
            }}
            onChange={(e) =>
              update({ plateText: plateInput(e.currentTarget.value), plateTheme: theme })
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
          <span>
            {text.length}/{PLATE_LIMIT}
          </span>
        </label>
        <button
          type="button"
          aria-pressed={rearOnly}
          disabled={busy}
          onClick={() => update({ plateText: sample, plateTheme: theme, plateRearOnly: !rearOnly })}
        >
          {rearOnly && <Check size={14} strokeWidth={3.5} aria-hidden />}
          Belakang saja
        </button>
        <p id={hint}>Huruf A–Z, angka, spasi, dan tanda hubung</p>
      </div>
      <div className="plate-themes" role="group" aria-label="Tema plat">
        {themes.map((id) => {
          if (id === "temuan" && !found) return null;
          const selected = !!text.trim() && theme === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              aria-label={PLATE_THEMES[id]}
              disabled={busy}
              onClick={() => update({ plateTheme: id, plateText: sample })}
            >
              <PlateFace theme={id} text={sample} electric={electric} />
              <span>
                {selected && <Check size={13} strokeWidth={3.5} aria-hidden />}
                {PLATE_THEMES[id]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
