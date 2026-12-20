import { useState, type PointerEvent } from "react";
import { Palette } from "lucide-react";
import { colorToHsv, hsvToColor } from "@/game/garasi/paint";
import "./workshop-color-wheel.css";

export function WheelButton({
  onClick,
  disabled,
  compact = false,
}: {
  onClick: () => void;
  disabled: boolean;
  compact?: boolean;
}) {
  return (
    <button
      className="workshop-wheel-button"
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Roda warna"
      title="Roda warna"
    >
      <i aria-hidden />
      {!compact && "Roda warna"}
    </button>
  );
}

export function WorkshopColorWheel({
  color,
  disabled,
  onPick,
  onBack,
}: {
  color: string;
  disabled: boolean;
  onPick: (color: string) => void;
  onBack: () => void;
}) {
  // Preserve the cursor at zero brightness, where black has no hue or saturation.
  const [last, setLast] = useState(() => colorToHsv(color));
  const { h, s, v } = color === hsvToColor(last) ? last : colorToHsv(color);
  const angle = (h * Math.PI) / 180;
  function pick(hue: number, saturation: number, value: number) {
    const next = { h: (hue + 360) % 360, s: Math.min(1, Math.max(0, saturation)), v: value };
    setLast(next);
    onPick(hsvToColor(next));
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 2) / rect.width - 1;
    const y = ((e.clientY - rect.top) * 2) / rect.height - 1;
    pick((Math.atan2(x, -y) * 180) / Math.PI, Math.hypot(x, y), v || 1);
  }
  return (
    <div className="workshop-color-wheel">
      <button
        className="workshop-spectrum"
        type="button"
        disabled={disabled}
        aria-label="Pilih warna dan saturasi"
        aria-description="Panah kiri dan kanan untuk warna, atas dan bawah untuk saturasi."
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={(e) => {
          if (!disabled && e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
        }}
        onKeyDown={(e) => {
          if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
          e.preventDefault();
          const hue = e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0;
          const saturation = e.key === "ArrowUp" ? 0.05 : e.key === "ArrowDown" ? -0.05 : 0;
          pick(h + hue, s + saturation, v || 1);
        }}
      >
        <span
          style={{
            left: 50 + 50 * Math.sin(angle) * s + "%",
            top: 50 - 50 * Math.cos(angle) * s + "%",
            backgroundColor: color,
          }}
        />
      </button>
      <div>
        <button type="button" disabled={disabled} onClick={onBack}>
          <Palette size={16} aria-hidden /> Palet
        </button>
        <label>
          Kecerahan
          <input
            type="range"
            min={0}
            max={255}
            value={Math.round(v * 255)}
            disabled={disabled}
            style={{
              backgroundImage: `linear-gradient(to right, black, ${hsvToColor({ h, s, v: 1 })})`,
            }}
            onChange={(e) => pick(h, s, e.currentTarget.valueAsNumber / 255)}
          />
        </label>
      </div>
    </div>
  );
}
