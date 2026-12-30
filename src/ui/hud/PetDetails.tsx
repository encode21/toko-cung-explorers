import { useEffect, useRef, useState } from "react";
import {
  Bath,
  ChevronLeft,
  ChevronRight,
  Check,
  Hand,
  Heart,
  Info,
  LockKeyhole,
  Moon,
  Pencil,
  Volleyball,
  Utensils,
  X,
} from "lucide-react";
import { bark } from "@/game/pets/bark";
import { catCoat, isCat, type CatCoat } from "@/game/pets/catCoats";
import { dogCoat, isBreed } from "@/game/pets/dogCoats";
import {
  ADULT_BOND,
  ageNames,
  daysToAdult,
  levelFor,
  stageFor,
  hasReward,
  type PetKind,
  type PetData,
} from "@/game/pets/model";
import { tricks, tricksFor, type TrickPlay } from "@/game/pets/tricks";
import { petTravelLabel, mountType, usePetRide } from "@/game/pets/ride";
import { rideActivePet } from "@/game/pets/actions";
import {
  closePet,
  openPet,
  feedPet,
  strokePet,
  namePet,
  petCommand,
  performTrick,
  petScene,
  setPetOut,
  usePets,
  walkedMetres,
  WALK_METRES,
} from "@/game/pets/store";

import { rupiah } from "@/game/warung/model";
import { GameButton, GameIconButton, GameModal } from "@/ui/game-ui/GamePanel";
import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { PetRideIcon } from "./PetRideIcon";
import { PetPreview } from "./PetPreview";
import "./pet.css";

const bios: Partial<Record<PetKind, string>> = {
  oyen: "Si belang oranye yang dulu suka mampir ke depan rumahmu.",
  persia: "Bulunya lebat sampai ke ekor. Coba lihat mata birunya!",
  naga: "Naga air ini berjalan dengan dua kaki saat kecil. Lihat sayapnya mengembang saat lepas landas!",
  celestial:
    "Saat kecil, ia berjalan dengan dua kaki belakang. Saat dewasa, ia bisa membawamu terbang!",
  nila: "Kucing biru dengan liontin C. Coba lihat ujung ekornya saat ia melayang!",
  kirana: "Si penjaga bertanduk emas. Coba cari bintang kecil di punggungnya!",
  doberman: "Langkahnya gesit dan tatapannya waspada. Teman setia untuk menjelajah kota.",
  samoyed: "Si bulu tebal yang suka berlari. Lihat senyumnya saat dia menyambutmu!",
  poodle: "Cerdas dan penuh gaya. Si keriting ini paling suka menunjukkan trik barunya.",
};
function catBio(coat: CatCoat) {
  switch (coat.pattern) {
    case "solid":
      return coat.eye !== coat.otherEye
        ? "Sebelah matanya biru, sebelah lagi kuning keemasan."
        : "Bulu polosnya membuat kedua matanya tampak bersinar.";
    case "siam":
      return "Wajah, telinga, kaki, dan ekornya seperti dicelup cokelat.";
    case "tuxedo":
      return "Dada dan kaus kaki putihnya serasi dengan jas hitamnya.";
    case "calico":
      return "Tiga warna bulu berpadu dari telinga sampai ujung ekor.";
    default:
      return "Coba hitung belang di punggung dan ekornya!";
  }
}

function PetName({ name, busy }: { name: string; busy: boolean }) {
  const [draft, edit] = useState<string | null>(null);
  // Catalog names can be longer than the server's nickname limit.
  const nicknameLimit = 14;
  if (draft === null)
    return (
      <GameIconButton
        label="Ganti nama"
        className="game-button-soft"
        onClick={() => edit(name.length > nicknameLimit ? "" : name)}
      >
        <Pencil />
      </GameIconButton>
    );
  return (
    <form
      className="pet-rename"
      onSubmit={(e) => {
        e.preventDefault();
        void namePet(draft.trim()).then((ok) => ok && edit(null));
      }}
    >
      <input
        aria-label="Nama pet"
        value={draft}
        placeholder={name}
        maxLength={nicknameLimit}
        autoFocus
        onChange={(e) => edit(e.target.value)}
      />
      <GameIconButton label="Simpan" type="submit" disabled={busy || !draft.trim()}>
        <Check />
      </GameIconButton>
      <GameIconButton
        className="game-button-soft"
        label="Batal"
        disabled={busy}
        onClick={() => edit(null)}
      >
        <X />
      </GameIconButton>
    </form>
  );
}

function Care({ pet, busy, mounted }: { pet: PetData; busy: boolean; mounted: boolean }) {
  const out = usePets((s) => s.out);
  const travelLabel = petTravelLabel(pet);
  const stock = pet.foodStock ?? 0;
  const balance = pet.kas.cash ?? pet.kas.savings;
  const next = pet.levels.find((l) => !l.reached);
  const mount = pet.bond < ADULT_BOND ? mountType(pet.kind) : null;
  const travel = mount === "carry" ? "digendong" : "ditunggangi";
  const days = daysToAdult(pet);
  const goal = mount ? ADULT_BOND : next?.bond;
  const goals = mount
    ? [
        ...pet.levels,
        { reward: "ride", label: "Bisa " + travel, bond: ADULT_BOND, reached: false },
      ].sort((a, b) => a.bond - b.bond)
    : pet.levels;
  const [expanded, expand] = useState(false);
  return (
    <>
      <button
        type="button"
        className="pet-bond"
        aria-expanded={expanded}
        onClick={() => expand(!expanded)}
      >
        <span>
          <Heart size={16} fill="currentColor" /> Ikatan {pet.bond} <Info size={15} />
        </span>
        <small>
          {mount
            ? days
              ? `Bisa ${travel} paling cepat ${days} hari lagi`
              : `Bisa ${travel} hari ini`
            : next
              ? next.label + " · " + next.bond
              : "Sahabat sejati"}
        </small>
        <progress value={pet.bond} max={Math.max(1, goal ?? pet.bond)} aria-label="Ikatan" />
      </button>
      {expanded ? (
        <ul className="pet-rewards">
          {goals.map((l) => (
            <li key={l.reward}>
              {l.reached ? <Check aria-label="Terbuka" /> : <LockKeyhole aria-label="Terkunci" />}
              {l.label}
              <strong>{l.bond}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <section className="pet-care">
          <GameButton
            disabled={busy || pet.fedToday || (!stock && balance < pet.foodPrice)}
            aria-label={
              pet.fedToday
                ? "Sudah makan hari ini"
                : stock
                  ? "Kasih makan dari stok " + stock + " porsi"
                  : "Kasih makan " + rupiah(pet.foodPrice)
            }
            onClick={() => void feedPet()}
          >
            {pet.fedToday ? <Check /> : <Utensils />} Makan
            {!pet.fedToday &&
              (stock ? <small>×{stock}</small> : <PurchaseAmount amount={pet.foodPrice} />)}
          </GameButton>
          <GameButton disabled={busy || pet.strokedToday} onClick={() => void strokePet()}>
            {pet.strokedToday ? <Check /> : <Hand />} Elus
          </GameButton>
          {pet.catalog?.oyen &&
            (
              [
                ["play", "Main", pet.playedToday, Volleyball],
                ["bath", "Mandikan", pet.bathedToday, Bath],
                ["rest", "Istirahat", pet.restedToday, Moon],
              ] as const
            ).map(([action, label, done, Icon]) => (
              <GameButton
                key={action}
                disabled={busy || done}
                onClick={() => void petCommand(action, pet.kind)}
              >
                {done ? <Check /> : <Icon />}
                {label}
              </GameButton>
            ))}
          <GameButton
            className="game-button-soft"
            aria-pressed={out}
            disabled={mounted || busy}
            onClick={() => setPetOut(!out)}
          >
            {(pet.walkedToday || out) && <Check />} Ajak jalan
            {pet.walkedToday === false && (
              <small>
                {Math.floor(walkedMetres(pet.kind))}/{WALK_METRES} m
              </small>
            )}
          </GameButton>
        </section>
      )}
      <div className="pet-info-actions">
        {pet.catalog?.oyen && (
          <GameButton
            className="game-button-soft"
            disabled={busy}
            onClick={() => openPet("collection")}
          >
            Petku
          </GameButton>
        )}
        {travelLabel && !mounted ? (
          <GameButton disabled={busy} onClick={rideActivePet}>
            <PetRideIcon action="mount" />
            {travelLabel}
          </GameButton>
        ) : (
          <GameButton onClick={closePet}>Ok</GameButton>
        )}
      </div>
    </>
  );
}

type Props = {
  pet: PetData;
  kind: PetKind;
  coat?: number | undefined;
  care?: boolean;
  initialTricks?: boolean;
  onClose: () => void;
};
export function PetDetails({
  pet,
  kind,
  coat = 0,
  care = false,
  initialTricks = false,
  onClose,
}: Props) {
  const { busy, error } = usePets();
  const mounted = usePetRide((s) => s.look !== null);
  const item = pet.catalog?.[kind];
  const name = care ? pet.name : (item?.nickname ?? item?.name ?? pet.name);
  const bond = care ? pet.bond : (item?.bond ?? 0);
  const actual = stageFor(bond);
  const [age, showAge] = useState<number | null>(null);
  const stage = age ?? (care ? actual : 3);
  const stopSound = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopSound.current?.(), []);
  const [showTricks, toggle] = useState(initialTricks);
  const [play, showTrick] = useState<TrickPlay | null>(null);
  const locked = care && play?.id === "roll" && !hasReward(pet, "trick");
  const canPerform = care && !mounted && !!play && !locked && !!petScene.position;
  const cat = kind === "kucing" ? catCoat(kind, coat) : undefined;
  const title = cat
    ? name === item?.name
      ? cat.name
      : name + " · " + cat.name
    : isBreed(kind)
      ? name + " · " + dogCoat(kind, coat).name
      : name;
  const [more, setMore] = useState(false);
  const mount = mountType(kind);
  const commands = tricksFor(kind);
  const visible = isCat(kind) ? (more ? commands.slice(5) : commands.slice(0, 5)) : commands;
  return (
    <GameModal
      wide
      title={title}
      className="game-light pet-details"
      bodyClassName="pet-details-body"
      onClose={onClose}
      headerAccessory={
        <nav aria-label="Detail pet">
          {(["Info Pet", "Trik"] as const).map((tab, i) => (
            <button
              key={tab}
              type="button"
              aria-pressed={showTricks === !!i}
              onClick={() => {
                toggle(!!i);
                setMore(false);
                stopSound.current?.();
                showTrick(null);
              }}
            >
              {i ? <Heart /> : <Info />}
              {tab}
            </button>
          ))}
        </nav>
      }
    >
      <section className="pet-portrait">
        <div className="pet-caption">
          {care ? (
            <>
              <span>
                Lv. {levelFor(bond)} · {ageNames[actual]}
              </span>
              <PetName name={name} busy={busy} />
            </>
          ) : (
            <span>{cat ? catBio(cat) : (bios[kind] ?? item?.name)}</span>
          )}
        </div>
        <PetPreview kind={kind} stage={stage} bond={bond} coat={coat} trick={play} />
        {!showTricks ? (
          <div className="pet-ages" aria-label="Pratinjau pertumbuhan">
            {ageNames.map((age, i) => (
              <button type="button" key={i} aria-pressed={stage === i} onClick={() => showAge(i)}>
                {age}
              </button>
            ))}
          </div>
        ) : (
          <div className="pet-trick-message" role="status">
            {locked
              ? "Berguling terbuka di ikatan " + pet.levels.find((l) => l.reward === "trick")?.bond
              : play
                ? tricks[play.id][0]
                : ""}
          </div>
        )}
      </section>
      <section className="pet-info">
        {showTricks ? (
          <>
            <div className="pet-tricks" data-kind={kind}>
              {visible.map((id) => (
                <GameButton
                  key={id}
                  aria-pressed={play?.id === id}
                  onClick={() => {
                    const started = performance.now();
                    stopSound.current?.();
                    if (id === "bark") stopSound.current = bark(kind, stage, started);
                    showTrick({ id, started });
                  }}
                >
                  {tricks[id][0]}
                </GameButton>
              ))}
              {isCat(kind) && (
                <GameButton
                  className="pet-tricks-page"
                  onClick={() => {
                    setMore(!more);
                    showTrick(null);
                  }}
                >
                  {more ? (
                    <>
                      <ChevronLeft /> Kembali
                    </>
                  ) : (
                    <>
                      Lainnya <ChevronRight />
                    </>
                  )}
                </GameButton>
              )}
            </div>
            <GameButton
              className="pet-accept"
              disabled={busy}
              onClick={() => (canPerform ? performTrick(play.id) : onClose())}
            >
              {canPerform ? "Peragakan" : "Ok"}
            </GameButton>
          </>
        ) : care ? (
          <Care pet={pet} mounted={mounted} busy={busy} />
        ) : (
          <>
            <div className="pet-traits">
              <h3>{item?.name}</h3>
              <p>
                Kelangkaan <strong>{item?.rarity}</strong>
              </p>
              {mount === "carry" ? (
                <>
                  <p>
                    Aksi khusus <strong>Digendong</strong>
                  </p>
                  <p>
                    Terbuka di <strong>Lv. 30</strong>
                  </p>
                </>
              ) : mount ? (
                <>
                  <p>
                    Jenis tunggangan <strong>{mount === "air" ? "Terbang" : "Darat"}</strong>
                  </p>
                  <p>
                    Bisa ditunggangi <strong>Lv. 30</strong>
                  </p>
                </>
              ) : (
                <p>
                  Peran <strong>Pendamping</strong>
                </p>
              )}
              <p>
                Jumlah trik <strong>{tricksFor(kind).length}</strong>
              </p>
            </div>
            <GameButton className="pet-accept" onClick={onClose}>
              Ok
            </GameButton>
          </>
        )}
      </section>
      {error && care && (
        <button
          type="button"
          className="pet-error"
          role="alert"
          onClick={() => usePets.setState({ error: null })}
        >
          {error} <X size={16} />
        </button>
      )}
    </GameModal>
  );
}
