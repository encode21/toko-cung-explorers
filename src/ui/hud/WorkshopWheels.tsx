import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from "lucide-react";
import {
  editWheels,
  getWheelSizes,
  rimPath,
  RIMS,
  RIM_COLORS,
  sameWheelSize,
  STOCK_SIZE,
  WHEEL_LIMITS,
  type RimId,
  type VehicleTuning,
  type WheelSize,
  type WheelTarget,
} from "@/game/vehicles/tuning";
import { WorkshopColorWheel, WheelButton } from "./WorkshopColorWheel";
import { reducedMotion } from "@/game/vehicles/visual";

export function WorkshopRims({
  rim,
  busy,
  onSelect,
}: {
  rim: RimId;
  busy: boolean;
  onSelect: (id: RimId) => void;
}) {
  const index = RIMS.findIndex((r) => r.id === rim);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const reveal = () => {
      const item = el.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (!item) return;
      el.scrollTo({
        left: item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2,
        behavior: reducedMotion() ? "instant" : "smooth",
      });
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(el);
    reveal();
    return () => observer.disconnect();
  }, [rim]);
  function advance(direction: number) {
    onSelect(RIMS[(index + direction + RIMS.length) % RIMS.length]!.id);
  }
  return (
    <section className="workshop-rail" aria-label="Katalog velg">
      <div className="workshop-model">
        <b>{RIMS[index]?.name}</b>
        <span>
          {index + 1} / {RIMS.length}
        </span>
      </div>
      <div className="workshop-track">
        <button
          type="button"
          disabled={busy}
          aria-label="Velg sebelumnya"
          onClick={() => advance(-1)}
        >
          <ChevronLeft />
        </button>
        <div
          ref={rail}
          className="workshop-rims"
          role="group"
          aria-label="Model velg"
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
          }}
        >
          {RIMS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              title={name}
              aria-label={name}
              disabled={busy}
              aria-pressed={rim === id}
              onClick={() => onSelect(id)}
            >
              {id === "stock" ? (
                <>
                  <RotateCcw size={20} aria-hidden />
                  Bawaan
                </>
              ) : (
                <img src={rimPath(id, "webp")} alt="" draggable={false} />
              )}
              {rim === id && (
                <span>
                  <Check size={13} strokeWidth={3.5} aria-hidden />
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={busy}
          aria-label="Velg berikutnya"
          onClick={() => advance(1)}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}

const dimensions = [
  ["wheelSize", "Diameter roda"],
  ["rimSize", "Diameter velg"],
  ["width", "Lebar roda"],
] as const;
const axles = [
  ["rear", "Belakang"],
  ["all", "Semua"],
  ["front", "Depan"],
] as const;

export function WorkshopWheels({
  resizable,
  choice,
  target,
  onTarget,
  busy,
  update,
}: {
  resizable: boolean;
  choice: VehicleTuning;
  target: WheelTarget;
  onTarget: (target: WheelTarget) => void;
  busy: boolean;
  update: (patch: Partial<VehicleTuning>) => void;
}) {
  const [wheel, setWheel] = useState(false);
  const sizes = getWheelSizes(choice);
  const current = target === "rear" ? sizes.rear : sizes.front;
  const reset =
    sameWheelSize(current, STOCK_SIZE) &&
    (target !== "all" || sameWheelSize(sizes.rear, STOCK_SIZE));
  const change = (patch: Partial<WheelSize>) =>
    update({ wheelSizes: editWheels(sizes, target, patch) });
  return (
    <>
      {resizable && !wheel && (
        <div className="workshop-size">
          <div className="workshop-size-head">
            <h3>Ukuran roda</h3>
            <button
              type="button"
              disabled={busy || reset}
              aria-label="Reset ukuran roda"
              title="Reset ukuran roda"
              onClick={() => change(STOCK_SIZE)}
            >
              <RotateCcw size={16} aria-hidden /> <span>Reset</span>
            </button>
          </div>
          <div className="workshop-axles" role="group" aria-label="Roda yang diatur">
            {axles.map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={id === target}
                disabled={busy}
                onClick={() => onTarget(id)}
              >
                <svg viewBox="0 0 48 20" width="46" height="20" aria-hidden>
                  <path d="M3 14V9L6 7l3-4h19l8 5 7 2 2 4H3Z" fill="currentColor" opacity=".35" />
                  <path d="M11 5h7v3H9zm10 0h6l5 3H21z" fill="currentColor" />
                  {[11, 36].map((x, i) => (
                    <circle
                      key={x}
                      cx={x}
                      cy={14}
                      r="4.4"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      fill={id === "all" || (i === 0) === (id === "rear") ? "#ffa415" : "#fffaf3"}
                    />
                  ))}
                </svg>
                {label}
              </button>
            ))}
          </div>
          <div className="workshop-dimensions">
            {dimensions.map(([key, label]) => {
              const [min, max] = WHEEL_LIMITS[key];
              const value = current[key];
              const mixed = target === "all" && sizes.front[key] !== sizes.rear[key];
              const display = mixed
                ? sizes.rear[key] + 100 + "% / " + (100 + value) + "%"
                : 100 + value + "%";
              const set = (n: number) => change({ [key]: n });
              return (
                <div key={key} className="workshop-measure">
                  <div className="workshop-setting">
                    {label}
                    <b>{display}</b>
                  </div>
                  <div className="workshop-slider">
                    <button
                      type="button"
                      aria-label={"Kurangi " + label.toLowerCase()}
                      disabled={busy || (!mixed && value <= min)}
                      onClick={() => set(value - 1)}
                    >
                      <Minus aria-hidden size={17} />
                    </button>
                    <input
                      type="range"
                      aria-label={label}
                      min={100 + min}
                      max={100 + max}
                      value={value + 100}
                      aria-valuetext={
                        mixed
                          ? "Belakang " +
                            (100 + sizes.rear[key]) +
                            "%, depan " +
                            (100 + value) +
                            "%"
                          : display
                      }
                      disabled={busy}
                      style={{
                        backgroundSize: ((value - min) * 100) / (max - min) + "% 7px, 100% 7px",
                      }}
                      onChange={(e) => set(e.currentTarget.valueAsNumber - 100)}
                    />
                    <button
                      type="button"
                      aria-label={"Tambah " + label.toLowerCase()}
                      disabled={busy || (!mixed && value >= max)}
                      onClick={() => set(value + 1)}
                    >
                      <Plus aria-hidden size={17} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="workshop-wheel-color">
        <p className="workshop-setting">
          Warna velg
          <b>
            {RIM_COLORS.find(([hex]) => hex === choice.rimColor)?.[1] ??
              choice.rimColor.toUpperCase()}
          </b>
        </p>
        {wheel ? (
          <WorkshopColorWheel
            color={choice.rimColor === "stock" ? "#ffffff" : choice.rimColor}
            disabled={busy}
            onPick={(rimColor) => update({ rimColor })}
            onBack={() => setWheel(false)}
          />
        ) : (
          <div className="workshop-rim-palette">
            <div className="workshop-swatches wheel-colors" role="group" aria-label="Warna velg">
              {RIM_COLORS.map(([hex, name]) => (
                <button
                  key={hex}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={choice.rimColor === hex}
                  disabled={busy}
                  onClick={() => update({ rimColor: hex })}
                >
                  <span style={{ backgroundColor: hex === "stock" ? "#f2e7db" : hex }}>
                    {hex === "stock" ? (
                      <RotateCcw size={16} aria-hidden />
                    ) : (
                      choice.rimColor === hex && <Check size={17} strokeWidth={3} aria-hidden />
                    )}
                  </span>
                </button>
              ))}
            </div>
            <WheelButton compact disabled={busy} onClick={() => setWheel(true)} />
          </div>
        )}
      </div>
    </>
  );
}
