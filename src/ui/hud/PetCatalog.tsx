/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Cat,
  Dog,
  PawPrint,
  Bird,
  Footprints,
  Cpu,
  Flame,
  Star,
  Heart,
  Check,
  ChevronRight,
  Egg,
} from "lucide-react";
import { companionRig } from "@/game/pets/companion";
import { reducedMotion } from "@/game/vehicles/visual";
import { ageNames, kinds, stageFor, levelFor, type PetKind, type PetData } from "@/game/pets/model";
import { openPet, closePet, usePets, petCommand } from "@/game/pets/store";
import { rupiah } from "@/game/warung/model";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { PetShopHeader } from "./PetGoods";
import "./warung-kas-balance.css";
import "./pet.css";

const icons = {
  oyen: Cat,
  persia: Cat,
  shiba: Dog,
  husky: Dog,
  panda: PawPrint,
  gorila: PawPrint,
  naga: Flame,
  pegasus: Star,
  feniks: Bird,
  naga_merah: Flame,
  raptor: Footprints,
  naga_mecha: Cpu,
};
const palette = {
  oyen: "#ffdb9f",
  persia: "#fbd6df",
  shiba: "#ffd6b0",
  husky: "#bee0f9",
  panda: "#b2eacb",
  gorila: "#e6c9fd",
  naga: "#88e3ed",
  pegasus: "#dfcfff",
  feniks: "#ffde89",
  naga_merah: "#ffbc98",
  raptor: "#abe4c7",
  naga_mecha: "#9cccfb",
};
// Frame the largest pose of each adult, keeping the floor aligned through all growth stages.
const previewPose: Record<
  PetKind,
  { scale: number; angle?: number; width?: number; offset?: number; y?: number }
> = {
  oyen: { scale: 1.31 },
  persia: { scale: 1.31 },
  husky: { scale: 1.11 },
  shiba: { scale: 1.11 },
  gorila: { scale: 1 },
  panda: { scale: 1.446 },
  pegasus: { scale: 0.92, angle: 0.742, width: 1.26, offset: 0.09 },
  feniks: { scale: 0.595, angle: 0.688, width: 1.31, offset: 0.07, y: -0.674 },
  naga_merah: { scale: 0.438, angle: 1.05, width: 1.2, offset: 0.012, y: -0.674 },
  raptor: { scale: 0.83, angle: 1.04, width: 1.42, offset: 0.1 },
  naga_mecha: { scale: 0.52, angle: -1.014, width: 1.22, offset: -0.14 },
  naga: { scale: 0.88, angle: 1, width: 1.44, offset: 0.32 },
};
function Preview({ kind, stage, accessory }: { kind: PetKind; stage: number; accessory: number }) {
  const rig = useMemo(() => companionRig(kind, stage, accessory), [kind, stage, accessory]);
  useEffect(() => () => rig.dispose(), [rig]);
  const flight = kind === "naga_mecha" && stage === 3 && !reducedMotion();
  const aspect = useThree(({ size }) => size.width / Math.max(1, size.height));
  const {
    width = 1,
    angle = 0.32,
    offset = 0,
    y = -0.62,
    scale,
  } = stage === 4
    ? { scale: 1.25 }
    : flight
      ? { scale: 0.409, angle: -0.9, width: 1.24, y: -0.55 }
      : previewPose[kind];
  // Babies share a physical height. Keep them readable even for species
  // framed for a very wide adult wingspan or tail.
  const fit = Math.min(1, aspect / width);
  const framing = stage === 0 ? 1.46 : scale;
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    // Let the full wingspan turn through the frame without clipping the tips.
    rig.root.rotation.y = flight
      ? rig.root.rotation.y - Math.min(0.08, dt) * 0.6
      : angle + 0.42 * Math.sin(t * 0.85);
    rig.animate(t, dt, { speed: 0, sit: 0, roll: 0, happy: 10 }, flight);
  });
  return (
    <group
      scale={framing * fit}
      rotation-y={flight ? angle : 0}
      position={[offset * fit * rig.root.scale.x, flight ? y * fit : y, 0]}
    >
      <primitive object={rig.root} />
    </group>
  );
}
export function PetCatalog({
  pet,
  shop,
  focus,
}: {
  pet: PetData;
  shop: boolean;
  focus: PetKind | null;
}) {
  const busy = usePets((s) => s.busy),
    error = usePets((s) => s.error);
  const [kind, pick] = useState<PetKind>(
    focus && pet.catalog[focus] ? focus : shop ? "persia" : pet.kind,
  );
  const [stage, preview] = useState<number | null>(null);
  const [confirm, ask] = useState(false);
  const [hatched, setHatched] = useState<PetKind | null>(null);
  const item = pet.catalog[kind],
    balance = pet.kas.cash ?? pet.kas.savings;
  const active = pet.kind === kind,
    stray = kind === "oyen" && !item.owned;
  const owned = item.owned,
    egg = item.egg || (!owned && item.rarity === "Legendary");
  const actual = egg ? 4 : stageFor(item.bond),
    shown = stage ?? actual;
  const disabled = busy || (!owned && !stray && (!shop || pet.guest || balance < item.price));
  const message =
    error ||
    (stray
      ? "Beri makan Oyen di depan rumahmu di Kampung selama " + pet.trustDays + " hari berbeda."
      : owned
        ? hatched === kind
          ? item.name + " menetas! Beri nama dan rawat teman barumu."
          : egg
            ? "Bawa telur berjalan-jalan atau tetaskan sekarang."
            : "Ikatan " + item.bond + " · Lv. " + levelFor(item.bond) + " · " + ageNames[actual]
        : !shop
          ? "Kunjungi Cung Pet House di samping Toko Cung."
          : pet.guest
            ? "Daftar akun untuk membeli pet."
            : balance < item.price
              ? "Saldo belum cukup. Harga " + rupiah(item.price)
              : confirm
                ? "Bayar " +
                  rupiah(item.price) +
                  " dari " +
                  (pet.kas.cash == null ? "tabungan" : "kas warung") +
                  "?"
                : egg
                  ? "Telur ini menetas menjadi " + item.name + "."
                  : "Mulai dari bayi. Rawat setiap hari agar tumbuh.");
  async function act() {
    if (stray && active) return closePet();
    if (active && owned && !egg) return openPet("care");
    if (!owned && !stray && !confirm) return ask(true);
    const command = owned || stray ? (active ? "hatch" : "select") : "buy";
    if (await petCommand(command, kind)) {
      ask(false);
      preview(null);
      if (command === "hatch") setHatched(kind);
      if (stray) closePet();
    }
  }
  return (
    <GameModal
      wide
      title={shop ? "Cung Pet House" : "Petku"}
      className={shop ? "game-light pet-book pet-shop" : "game-light pet-book"}
      bodyClassName="pet-catalog"
      onClose={closePet}
      headerAccessory={
        shop ? (
          <PetShopHeader kas={pet.kas} view="shop" />
        ) : (
          <div className="warung-kas-balance">
            <KasMoneyIcon className="warung-kas-icon" />
            <span>{rupiah(balance)}</span>
          </div>
        )
      }
    >
      <div className="pet-index">
        {kinds
          .filter((k) => pet.catalog[k] && (shop || pet.catalog[k].owned || k === "oyen"))
          .map((k) => {
            const info = pet.catalog[k],
              Icon = info.egg ? Egg : icons[k];
            return (
              <button
                key={k}
                type="button"
                disabled={busy}
                aria-pressed={k === kind}
                ref={(el) => {
                  if (el && k === kind) el.scrollIntoView({ block: "nearest" });
                }}
                onClick={() => {
                  pick(k);
                  setHatched(null);
                  ask(false);
                  preview(null);
                  usePets.setState({ error: null });
                }}
              >
                <span style={{ background: palette[k] }}>
                  <Icon size={21} />
                </span>
                <div>
                  <strong>{info.nickname ?? info.name}</strong>
                  <small>
                    {info.owned
                      ? info.egg
                        ? "Telur"
                        : "Lv. " + levelFor(info.bond)
                      : k === "oyen"
                        ? "Adopsi gratis"
                        : rupiah(info.price)}
                  </small>
                </div>
                {k === pet.kind && info.owned ? <Check size={18} /> : <ChevronRight size={16} />}
              </button>
            );
          })}
      </div>
      <div
        className="pet-show"
        style={{
          background:
            kind === "feniks" && shown !== 4
              ? "radial-gradient(ellipse at 50% 46%, #a8c6eb, #eff6ff 76%)"
              : "radial-gradient(ellipse at 50% 40%, #fff 0%, " + palette[kind] + " 160%)",
        }}
      >
        <div className="pet-show-title">
          <strong>{item.nickname ?? item.name}</strong>
          <span>{item.rarity}</span>
        </div>
        <div className="pet-stage" data-hatched={hatched === kind || undefined}>
          <Canvas flat camera={{ position: [0, 0.32, 3.25], fov: 35 }} dpr={[1, 1.5]}>
            <hemisphereLight intensity={2} groundColor="#e8c4ab" />
            <directionalLight position={[2, 4, 3]} intensity={1.54} />
            <Preview
              kind={kind}
              stage={shown}
              accessory={item.bond >= 220 ? 3 : item.bond >= 100 ? 2 : 1}
            />
          </Canvas>
        </div>
        <div className="pet-ages" aria-label="Pratinjau pertumbuhan">
          {(egg ? [4, 0, 1, 2, 3] : [0, 1, 2, 3]).map((i) => (
            <button type="button" key={i} aria-pressed={i === shown} onClick={() => preview(i)}>
              {i === 4 ? "Telur" : ageNames[i]}
            </button>
          ))}
        </div>
      </div>
      <div className="pet-buy">
        <span role="status">{message}</span>
        {confirm && (
          <GameButton className="game-button-soft" disabled={busy} onClick={() => ask(false)}>
            Batal
          </GameButton>
        )}
        <GameButton
          disabled={disabled}
          onClick={() => void act()}
          aria-label={
            !owned && !stray
              ? (confirm ? "Konfirmasi " : "Beli ") + item.name + " " + rupiah(item.price)
              : undefined
          }
        >
          {busy ? (
            "Sebentar…"
          ) : stray ? (
            active ? (
              "Mengerti"
            ) : (
              "Temui Oyen"
            )
          ) : !owned ? (
            confirm ? (
              "Konfirmasi"
            ) : (
              <PurchaseAmount amount={item.price} />
            )
          ) : !active ? (
            "Ajak bersama"
          ) : egg ? (
            "Tetaskan"
          ) : (
            <>
              <Heart size={17} /> Rawat
            </>
          )}
        </GameButton>
      </div>
    </GameModal>
  );
}
