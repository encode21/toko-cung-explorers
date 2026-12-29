import { useState } from "react";
import {
  Check,
  ChevronRight,
  Grid2x2,
  Info,
  Heart,
  Egg,
  Cat,
  Dog,
  PawPrint,
  Bird,
  Footprints,
  Cpu,
  Flame,
  Star,
  Sparkles,
} from "lucide-react";
import { catCoat, catCoats, isCat } from "@/game/pets/catCoats";
import { dogCoats, isBreed } from "@/game/pets/dogCoats";
import { PetDetails } from "./PetDetails";
import { PetPreview } from "./PetPreview";
import { CatPortrait } from "./CatPortrait";
import { DogPortrait } from "./DogPortrait";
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
  kucing: Cat,
  oyen: Cat,
  persia: Cat,
  nila: Cat,
  shiba: Dog,
  husky: Dog,
  panda: PawPrint,
  gorila: PawPrint,
  naga: Flame,
  pegasus: Star,
  feniks: Bird,
  naga_merah: Flame,
  raptor: Footprints,
  kirana: Sparkles,
  naga_mecha: Cpu,
  doberman: Dog,
  samoyed: Dog,
  poodle: Dog,
};
const palette = {
  kucing: "#9dd9b5",
  oyen: "#ffdb9f",
  persia: "#fbd6df",
  nila: "#aedeea",
  shiba: "#ffd6b0",
  husky: "#bee0f9",
  panda: "#b2eacb",
  gorila: "#e6c9fd",
  naga: "#88e3ed",
  pegasus: "#dfcfff",
  feniks: "#ffde89",
  naga_merah: "#ffbc98",
  raptor: "#abe4c7",
  kirana: "#a1ebde",
  naga_mecha: "#9cccfb",
  doberman: "#cec4ee",
  samoyed: "#a4e3ec",
  poodle: "#ffb6c1",
};

// Keep the shared cat silhouette at catalog size, including Nila's white paws.
// Add the white tail tip, forehead markings and the little C pendant.
function NilaPortrait() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <CatPortrait coat={catCoat("nila")} />
      <path d="M58 6Q58 10 57 13" stroke="#fffdf7" strokeWidth="6" strokeLinecap="round" />
      <path fill="#b6a8ea" d="M8 21L7 7Q12 10 16 17ZM29 17L41 9L39 23Z" />
      <path fill="#ffda78" d="M15 14L20 19L26 13Q24 19 20 23Q16 20 15 14" />
      <path fill="#49eedc" d="M9 18Q15 18 16 23Q11 23 9 18M26 23Q27 18 32 17Q30 22 26 23" />
      <circle cx="26" cy="48" r="4.2" fill="#0c93a0" stroke="#ffd374" strokeWidth="1.5" />
      <path d="M27 46A2.2 2.2 0 1 0 27 50" stroke="#fff7ac" strokeWidth="1.3" fill="none" />
    </svg>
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
  const [choice, choose] = useState(0);
  const [list, showList] = useState(false);
  const [details, showDetails] = useState(false);
  const [confirm, ask] = useState(false);
  const [hatched, setHatched] = useState<PetKind | null>(null);
  const item = pet.catalog[kind],
    balance = pet.kas.cash ?? pet.kas.savings;
  const active = pet.kind === kind,
    stray = kind === "oyen" && !item.owned;
  const coats = kind === "kucing" ? catCoats : isBreed(kind) ? dogCoats[kind] : undefined;
  const owned = item.owned,
    egg = item.egg || (!owned && (item.hatches || coats || item.rarity === "Legendary"));
  const coat = owned ? (item.coat ?? 0) : choice;
  const shade = coats?.[coat]?.name ?? "";
  const colors = shop && !owned && !list && coats;
  const actual = egg ? 4 : stageFor(item.bond),
    shown = stage ?? (coats && !owned ? 3 : actual);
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
                ? "Beli " +
                  (shade ? item.name + " " + shade : item.name) +
                  " dari " +
                  (pet.kas.cash == null ? "tabungan" : "kas warung") +
                  "?"
                : kind === "kucing"
                  ? "Pilih satu corak untuk Telur Kucing."
                  : egg
                    ? shade
                      ? "Pilih warna bulu untuk telurmu."
                      : "Telur ini menetas menjadi " + item.name + "."
                    : "Mulai dari bayi. Rawat setiap hari agar tumbuh.");
  async function act() {
    if (stray && active) return closePet();
    if (active && owned && !egg) return openPet("care");
    if (!owned && !stray && !confirm) return ask(true);
    const command = owned || stray ? (active ? "hatch" : "select") : "buy";
    if (await petCommand(command, kind, coats ? coat : undefined)) {
      ask(false);
      preview(null);
      if (command === "hatch") setHatched(kind);
      if (stray) closePet();
    }
  }
  if (details)
    return <PetDetails kind={kind} pet={pet} coat={coat} onClose={() => showDetails(false)} />;
  return (
    <GameModal
      wide
      title={shop ? "Cung Pet House" : "Petku"}
      className={shop ? "game-light pet-book pet-shop" : "game-light pet-book"}
      bodyClassName="pet-catalog"
      onClose={() => {
        if (!busy) closePet();
      }}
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
      <section
        className="pet-show"
        style={{
          background:
            kind === "feniks" && shown !== 4
              ? "radial-gradient(ellipse at 50% 46%, #a8c6eb, #eff6ff 76%)"
              : "radial-gradient(ellipse at 50% 40%, #fffcf6, " + palette[kind] + " 132%)",
        }}
      >
        <div className="pet-show-title">
          <strong>
            {item.nickname ?? item.name}
            {shade && <small>{shade}</small>}
          </strong>
          <button
            type="button"
            onClick={() => showDetails(true)}
            disabled={busy}
            aria-label="Info Pet"
          >
            <Info size={18} /> Info Pet
          </button>
        </div>
        <PetPreview
          kind={kind}
          stage={shown}
          bond={item.bond}
          coat={coat}
          rotate={isCat(kind) || isBreed(kind) || kind === "naga_mecha" || kind === "kirana"}
          hatched={hatched === kind}
        />
        <div className="pet-ages" aria-label="Pratinjau pertumbuhan">
          {(egg ? [4, 0, 1, 2, 3] : [0, 1, 2, 3]).map((i) => (
            <button key={i} type="button" aria-pressed={shown === i} onClick={() => preview(i)}>
              {i === 4 ? "Telur" : ageNames[i]}
            </button>
          ))}
        </div>
      </section>
      {colors ? (
        <section className="pet-coats">
          <div>
            <strong>Telur {item.name}</strong>
            <button
              type="button"
              aria-label="Semua pet"
              disabled={busy}
              onClick={() => {
                showList(true);
                ask(false);
              }}
            >
              <Grid2x2 size={17} /> Semua pet
            </button>
          </div>
          <div className="pet-swatches" data-kind={kind} aria-label="Warna bulu">
            {colors.map((c, i) => (
              <button
                key={i}
                type="button"
                disabled={busy}
                title={c.name}
                aria-label={c.name}
                aria-pressed={i === coat}
                onClick={() => {
                  choose(i);
                  ask(false);
                  preview(shown === 4 ? 3 : shown);
                  usePets.setState({ error: null });
                }}
              >
                <span>
                  {isBreed(kind) ? (
                    <DogPortrait kind={kind} index={i} />
                  ) : (
                    <CatPortrait coat={catCoat("kucing", i)} />
                  )}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="pet-index" aria-label="Daftar pet">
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
                    if (k !== kind) choose(0);
                    showList(false);
                    pick(k);
                    setHatched(null);
                    ask(false);
                    preview(null);
                    usePets.setState({ error: null });
                  }}
                >
                  <span style={{ background: palette[k] }}>
                    {k === "nila" && !info.egg ? (
                      <NilaPortrait />
                    ) : isCat(k) && !info.egg ? (
                      <CatPortrait coat={catCoat(k, info.coat)} />
                    ) : isBreed(k) && !info.egg ? (
                      <DogPortrait kind={k} index={info.coat ?? 0} />
                    ) : (
                      <Icon size={21} />
                    )}
                  </span>
                  <div>
                    <strong>
                      {k === "kucing" &&
                      info.owned &&
                      (!info.nickname || info.nickname === info.name)
                        ? catCoat(k, info.coat).name
                        : (info.nickname ?? info.name)}
                    </strong>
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
      )}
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
            <PurchaseAmount amount={item.price} />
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
