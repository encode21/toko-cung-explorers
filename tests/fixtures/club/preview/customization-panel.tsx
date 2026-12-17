import { useEffect, useRef, useState } from "react";
import { Check, Footprints, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { MIKA_FOOTWEAR, type MikaFootwear } from "@/game/club/companion-appearance";
import { HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES } from "@/identity/avatar";
import { EXPLORER_BUILDS } from "@/identity/explorer";
import { ExplorerLookIcon } from "@/ui/profile/ExplorerLookIcon";
import { useCustomization, type Subject } from "./customization";
import type { looks } from "./look";

const palettes = [
  ["skin", "Kulit", SKIN_TONES, ["Gading", "Krem", "Madu", "Sawo matang", "Cokelat"]],
  ["hair", "Rambut", HAIR_COLORS, ["Hitam", "Cokelat tua", "Kastanye", "Pirang", "Merah", "Biru"]],
  ["top", "Atasan", OUTFIT_COLORS, ["Biru", "Hijau", "Jingga", "Merah muda", "Abu-abu", "Putih"]],
] as const;

function FootwearIcon({ id }: { id: MikaFootwear }) {
  if (id === "none") return <Footprints aria-hidden />;
  return (
    <svg viewBox="0 0 40 40" aria-hidden strokeLinejoin="round" strokeLinecap="round">
      {id === "sneakers" ? (
        <g stroke="#79584d" strokeWidth="1.5" fill="#fffdf9">
          <path d="M4 26V15Q5 12 9 15Q14 17 17 11L26 19L33 21Q37 22 36 26Z" />
          <path d="M4 25H36V27Q36 30 30 30H6Q4 30 4 28Z" fill="#e6dacb" />
          <path d="M5 19H10L16 24H5Z" fill="#922947" stroke="none" />
          <path d="M19 14L16 17M22 17L19 20" />
        </g>
      ) : id === "sandals" ? (
        <g transform="rotate(32 20 20)">
          <path
            d="M14 30C14 23 9 18 11 10C13 0 30 1 29 12L26 30C26 38 14 38 14 30Z"
            fill="#d69d69"
            stroke="#95512c"
            strokeWidth="2"
          />
          <path d="M12 12L26 23M28 12L14 23" stroke="#9f6424" strokeWidth="6" />
          <path d="M12 12L26 23M28 12L14 23" stroke="#ffcf60" strokeWidth="4" />
        </g>
      ) : (
        <g>
          <path d="M6 14L8 32H11L12 16Z" fill="#63233b" />
          <path d="M6 9H16M8 10V16" fill="none" stroke="#ad1d42" strokeWidth="3" />
          <path
            d="M6 12C14 11 15 25 24 25L29 23L36 28Q38 32 27 32H23C17 32 15 20 6 19Q4 17 6 12Z"
            fill="#cb254d"
          />
          <path
            d="M6 18C16 19 18 31 23 31H32M14 8V10"
            stroke="#e7ad46"
            strokeWidth="2"
            fill="none"
          />
        </g>
      )}
    </svg>
  );
}

function Options({ subject }: { subject: Subject }) {
  const look = useCustomization((s) => s[subject]);
  const update = useCustomization((s) => s.update);
  const reset = useCustomization((s) => s.reset);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="club-options">
      {subject === "mika" && (
        <fieldset>
          <legend>Alas kaki Mika</legend>
          <div className="club-builds club-footwear">
            {MIKA_FOOTWEAR.map(({ value, label }) => (
              <button
                key={value}
                aria-pressed={look.footwear === value}
                onClick={() => update(subject, { footwear: value })}
              >
                <span>
                  <FootwearIcon id={value} />
                  {look.footwear === value && <Check className="club-check" aria-hidden />}
                </span>
                {label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend>Bentuk tubuh</legend>
        <div className="club-builds">
          {EXPLORER_BUILDS.map(({ id, label }) => (
            <button
              key={id}
              aria-pressed={look.build === id}
              onClick={() => update(subject, { build: id })}
            >
              <span>
                <ExplorerLookIcon kind="body" id={id} />
                {look.build === id && <Check className="club-check" aria-hidden />}
              </span>
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      {palettes.map(([part, label, colors, names]) => (
        <fieldset key={part}>
          <legend>Warna {label.toLowerCase()}</legend>
          <div className="club-swatches">
            {[null, ...colors].map((color, i) => {
              const selected = look[part] === color;
              const description = label + " · " + (names[i - 1] ?? "Asli");
              return (
                <button
                  key={color ?? "original"}
                  aria-pressed={selected}
                  aria-label={description}
                  title={description}
                  onClick={() => update(subject, { [part]: color })}
                >
                  <span style={{ backgroundColor: color ?? "white" }}>
                    {color === null && "Asli"}
                    {selected && <Check className="club-check" aria-hidden />}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {confirming ? (
        <div className="club-reset-confirm">
          Kembalikan tampilan {subject === "mika" ? "Mika" : "pemain"} ke awal?
          <div>
            <button onClick={() => setConfirming(false)}>Tidak</button>
            <button
              onClick={() => {
                reset(subject);
                setConfirming(false);
              }}
            >
              Iya
            </button>
          </div>
        </div>
      ) : (
        <button className="club-reset" onClick={() => setConfirming(true)}>
          <RotateCcw size={16} aria-hidden /> Atur ulang
        </button>
      )}
    </div>
  );
}

export function CustomizationPanel({ look }: { look: keyof typeof looks }) {
  const [open, setOpen] = useState(false);
  const [companion, setCompanion] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const subject = look === "chibi" || companion ? "mika" : look === "perempuan" ? "female" : "male";
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <aside className="club-customize" aria-label="Kustomisasi">
      <button
        ref={toggle}
        className="club-toggle"
        aria-expanded={open}
        aria-controls="club-editor"
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={18} aria-hidden />
        <span>Kustomisasi{look === "chibi" && " Mika"}</span>
        {open && <X size={20} aria-hidden />}
      </button>
      <div id="club-editor" hidden={!open}>
        {look !== "chibi" && (
          <div className="club-subject" role="group" aria-label="Karakter yang diubah">
            <button aria-pressed={!companion} onClick={() => setCompanion(false)}>
              Pemain
            </button>
            <button aria-pressed={companion} onClick={() => setCompanion(true)}>
              Mika
            </button>
          </div>
        )}
        {open && <Options key={subject} subject={subject} />}
      </div>
    </aside>
  );
}
