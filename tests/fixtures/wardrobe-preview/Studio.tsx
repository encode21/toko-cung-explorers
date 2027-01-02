import { isPlayerItemFor, playerLook, playerOutfit } from "@/identity/player-wardrobe";
import { useRef, useState } from "react";
import type { OrbitControls } from "three-stdlib";
import { useProgress } from "@react-three/drei";
import {
  Check,
  ChevronDown,
  Footprints,
  Glasses,
  Layers,
  LayoutGrid,
  SlidersHorizontal,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  ShoppingBag,
  Shirt,
  Sparkles,
  StepForward,
  Sun,
  Wind,
  X,
} from "lucide-react";
import { SKIN_TONES } from "@/identity/avatar";
import { DEFAULT_EXPLORER, EXPLORER_BUILDS, type ExplorerAppearance } from "@/identity/explorer";
import type { Outfit } from "@/identity/outfit";
import { active, catalog, collections, complete, label, picture, starter, wear } from "./catalog";
import { categoryMatches, type WardrobeCategory } from "@/ui/profile/wardrobe-category";
import { Stage, type Focus } from "./Stage";
import { motions, type Motion } from "./motions";
import "./studio.css";

function Trousers() {
  return (
    <svg viewBox="0 0 28 28" stroke="currentColor" fill="none" strokeLinejoin="round" aria-hidden>
      <path d="M6 3h16l2 22h-8l-2-13-2 13H4Z M6 7h16m-12 0q0 5-5 5m13-5q0 5 5 5" />
    </svg>
  );
}

const sections = [
  ["all", "Semua", LayoutGrid],
  ["set", "Set", Layers],
  ["top", "Atasan", Shirt],
  ["bottom", "Bawahan", Trousers],
  ["footwear", "Alas kaki", Footprints],
  ["hair", "Rambut", Scissors],
  ["accessories", "Aksesori", Glasses],
  ["bag", "Tas", ShoppingBag],
  ["back", "Sayap", Wind],
  ["aura", "Jejak", Sparkles],
] as const;
const tones = [
  "#ffe9d5",
  ...SKIN_TONES.slice(0, 3),
  DEFAULT_EXPLORER.colors.skin,
  ...SKIN_TONES.slice(3),
  "#603b2b",
];
const allItems = catalog.slice().reverse();
const recent = collections.find((c) => c === "lensa") ?? collections[0];
function initialPresets() {
  const first = recent ? complete(starter(), recent) : starter();
  const second = complete(
    { ...starter(), explorer: playerLook(undefined, undefined, "male") },
    "arsa",
  );
  const forest = allItems.find((item) => item.id === "set-forest");
  return [first, second, forest ? wear(starter(), forest) : starter()];
}
function Loader() {
  const { active, errors } = useProgress();
  if (errors.length) return <div className="loading">Aset gagal dimuat. Periksa file lokal.</div>;
  return active ? <div className="loading">Memuat model…</div> : null;
}

export function Studio() {
  const [presets, setPresets] = useState<Outfit[]>(initialPresets);
  const [slot, setSlot] = useState(0);
  const look = presets[slot]!,
    body = look.explorer;
  const [section, choose] = useState<WardrobeCategory>("all");
  const [settings, openSettings] = useState(false);
  const [focus, frame] = useState<Focus>("Tubuh");
  const [motion, pose] = useState<Motion>("Idle");
  const [night, toggle] = useState(false);
  const [paused, pause] = useState(false);
  const [rate, changeRate] = useState(1);
  const [view, orbit] = useState({ yaw: -0.28 });
  const controls = useRef<OrbitControls | null>(null),
    advanceStep = useRef(0);
  const items = allItems.filter((item) => isPlayerItemFor(item, body.gender));
  const wearing = items.filter((i) => active(look, i));
  const pieces = items.filter((i) => categoryMatches(section, i.slot));
  function update(next: Outfit) {
    setPresets(presets.map((current, i) => (i === slot ? next : current)));
    if (paused) advanceStep.current = 1 / 60;
  }
  const setBody = (change: Partial<ExplorerAppearance>) =>
    update(playerOutfit({ ...look, explorer: { ...body, ...change } }));
  function zoom(factor: number) {
    const c = controls.current;
    if (!c) return;
    const p = c.object.position;
    p.sub(c.target).multiplyScalar(factor).add(c.target);
    c.update();
  }
  function motionChange(next: Motion) {
    pose(next);
    pause(false);
  }
  function inspectShoulders() {
    openSettings(false);
    frame("Bahu");
    orbit({ yaw: 0 });
    motionChange("T");
  }
  return (
    <main data-night={night}>
      <section className="stage" aria-label="Karakter 3D">
        <header className="brand">
          <div>
            <h1>Ruang pas</h1>
            <small>Pratinjau lokal · Akun tidak berubah</small>
          </div>
          <button
            className="round"
            aria-label="Cahaya malam"
            aria-pressed={night}
            title="Ganti cahaya"
            onClick={() => toggle(!night)}
          >
            {night ? <Sun /> : <Moon />}
          </button>
        </header>
        <div className="viewport">
          <Stage
            {...{ look, focus, motion, night, controls, advanceStep, view }}
            playback={paused ? 0 : rate}
          />
          <Loader />
          <nav className="camera" aria-label="Sudut kamera">
            <button title="Perbesar" aria-label="Perbesar" onClick={() => zoom(0.82)}>
              <Plus />
            </button>
            <button title="Perkecil" aria-label="Perkecil" onClick={() => zoom(1.22)}>
              <Minus />
            </button>
            <button
              title="Putar seperempat"
              aria-label="Putar 90 derajat"
              onClick={() =>
                orbit({ yaw: (controls.current?.getAzimuthalAngle() ?? 0) + Math.PI / 2 })
              }
            >
              <RotateCw />
            </button>
            <button
              title="Tampak depan"
              aria-label="Tampak depan"
              onClick={() => orbit({ yaw: 0 })}
            >
              <RotateCcw />
            </button>
          </nav>
        </div>
        <div className="player">
          <nav className="tabs" aria-label="Fokus kamera">
            {(["Tubuh", "Bahu", "Wajah", "Kaki"] as const).map((f) => (
              <button
                key={f}
                aria-pressed={focus === f}
                onClick={() => {
                  frame(f);
                  orbit({ yaw: controls.current?.getAzimuthalAngle() ?? 0 });
                }}
              >
                {f}
              </button>
            ))}
          </nav>
          <div className="playback">
            <button
              className="round primary"
              aria-label={paused ? "Putar" : "Jeda"}
              onClick={() => pause(!paused)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
            <label>
              <select
                aria-label="Gerakan"
                value={motion}
                onChange={(e) => motionChange(e.target.value as Motion)}
              >
                {Object.entries(motions).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <label>
              <select
                aria-label="Kecepatan"
                value={rate}
                onChange={(e) => changeRate(Number(e.target.value))}
              >
                {[0.25, 0.5, 1, 1.5].map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <button
              className="round"
              title="Maju satu bingkai"
              aria-label="Maju satu bingkai"
              onClick={() => {
                pause(true);
                advanceStep.current = 1 / 30;
              }}
            >
              <StepForward />
            </button>
          </div>
        </div>
      </section>

      <section className="closet" aria-label="Pilihan penampilan">
        <header className="heading">
          <h2>
            Lemari <span>{items.length} item</span>
          </h2>
          <button
            className="body-menu"
            aria-label="Pengaturan karakter"
            aria-expanded={settings}
            onClick={() => openSettings(!settings)}
          >
            <SlidersHorizontal />
            {body.gender === "female" ? "Wanita" : "Pria"}
          </button>
          <nav className="presets" aria-label="Preset sementara">
            <small>Preset</small>
            {presets.map((_, i) => (
              <button
                key={i}
                aria-label={"Preset " + (i + 1)}
                aria-pressed={slot === i}
                onClick={() => setSlot(i)}
              >
                {i + 1}
              </button>
            ))}
          </nav>
          <button
            title="Atur ulang preset ini"
            aria-label="Atur ulang preset"
            className="round"
            onClick={() => {
              update(starter());
              frame("Tubuh");
              motionChange("Idle");
              toggle(false);
              changeRate(1);
              orbit({ yaw: 0 });
              choose("all");
              openSettings(false);
            }}
          >
            <RotateCcw />
          </button>
        </header>
        <div className="scroll" data-settings={settings}>
          <div className="options">
            <nav aria-label="Karakter" className="tabs">
              {(["male", "female"] as const).map((g) => (
                <button
                  key={g}
                  aria-pressed={body.gender === g}
                  onClick={() => setBody({ gender: g })}
                >
                  {g === "male" ? "Pria" : "Wanita"}
                </button>
              ))}
            </nav>
            <nav aria-label="Usia" className="tabs">
              {(["adult", "child"] as const).map((age) => (
                <button key={age} aria-pressed={body.age === age} onClick={() => setBody({ age })}>
                  {age === "adult" ? "Dewasa" : "Anak"}
                </button>
              ))}
            </nav>
            <label>
              <select
                aria-label="Bentuk tubuh"
                value={body.build}
                onChange={(e) => setBody({ build: e.target.value as ExplorerAppearance["build"] })}
              >
                {EXPLORER_BUILDS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
          </div>
          <div className="tools">
            <nav className="skin" aria-label="Warna kulit">
              {tones.map((hex) => (
                <button
                  key={hex}
                  title={hex}
                  aria-label={"Kulit " + hex}
                  aria-pressed={body.colors.skin === hex}
                  onClick={() => setBody({ colors: { ...body.colors, skin: hex } })}
                >
                  <span style={{ background: hex }} />
                </button>
              ))}
            </nav>
            <button className="inspect" onClick={inspectShoulders}>
              Cek bahu
            </button>
          </div>
          <nav className="sections" aria-label="Kategori">
            {sections
              .filter(([slot]) => items.some((i) => categoryMatches(slot, i.slot)))
              .map(([id, name, Icon]) => (
                <button
                  key={id}
                  aria-pressed={id === section}
                  onClick={() => {
                    choose(id);
                    openSettings(false);
                  }}
                >
                  <Icon />
                  {name}
                </button>
              ))}
          </nav>
          {(section === "set" || section === "all") && (
            <div className="collections">
              <small>Koleksi lengkap</small>
              {collections
                .filter((c) => items.some((i) => i.collection === c && i.slot === "top"))
                .map((c) => (
                  <button
                    key={c}
                    aria-pressed={items
                      .filter((i) => i.collection === c)
                      .every((i) => active(look, i))}
                    onClick={() => {
                      update(complete(look, c));
                      frame("Tubuh");
                    }}
                  >
                    {c
                      .split("-")
                      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                      .join(" ")}
                  </button>
                ))}
            </div>
          )}
          <div className="grid" data-slot={section}>
            {pieces.map((item) => {
              const selected = active(look, item);
              return (
                <button
                  key={item.id}
                  className="product"
                  aria-pressed={selected}
                  title={selected ? "Lepas " + label(item) : label(item)}
                  onClick={() => update(wear(look, item, selected))}
                >
                  <img
                    src={picture(look, item)}
                    alt=""
                    draggable={false}
                    onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                    onLoad={(e) => (e.currentTarget.style.visibility = "visible")}
                  />
                  <span>{label(item)}</span>
                  {selected && (
                    <i>
                      <Check />
                    </i>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <footer>
          <small>Dipakai</small>
          <div className="equipped">
            {!wearing.length && <span>Potongan netral</span>}
            {wearing.map((item) => (
              <button
                key={item.id}
                aria-label={"Lepas " + label(item)}
                onClick={() => update(wear(look, item, true))}
              >
                {label(item)} <X />
              </button>
            ))}
          </div>
        </footer>
      </section>
    </main>
  );
}
