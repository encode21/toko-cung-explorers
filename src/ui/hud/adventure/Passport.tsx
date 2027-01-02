import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Binoculars,
  Cat,
  Check,
  Eclipse,
  Fish,
  Flag,
  Gift,
  Goal,
  Heart,
  Images,
  Landmark,
  Leaf,
  LockKeyhole,
  Medal,
  Mountain,
  MountainSnow,
  PawPrint,
  Plane,
  Sailboat,
  ShoppingBasket,
  Snowflake,
  Sunrise,
  Swords,
  TreePalm,
  Trophy,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { pollWarung } from "@/game/warung/store";
import { rupiah } from "@/game/warung/model";
import { worldRequest } from "@/services/world/client";
import { useBossStamps } from "@/game/arena/blade";
import { rememberStamps } from "@/game/adventure/place-stamps";
import { useHud } from "@/state/hud-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { BladeButton } from "../arena/BladeButton";
import "./adventure.css";

const icons: Record<string, LucideIcon> = {
  monas: Landmark,
  summit: MountainSnow,
  penanjakan: Mountain,
  sunrise: Sunrise,
  lap: Flag,
  beach: TreePalm,
  gbk: Goal,
  ragunan: PawPrint,
  oyen: Cat,
  pasar: ShoppingBasket,
  airport: Plane,
  fish: Fish,
  angler: Trophy,
  pancing: Medal,
  drag: Zap,
  meet: Heart,
  "tour-mas": Mountain,
  "tour-tea": Leaf,
  "tour-lake": Sailboat,
  "tour-pass": Binoculars,
  "tour-bay": Waves,
  "tour-malang": Landmark,
  touring: Flag,
  kaldera4: Swords,
  kaldera5: Snowflake,
  kaldera6: Eclipse,
};
type Stamp = {
  code: string;
  name: string;
  hint: string;
  badge: string;
  count: number;
  target: number;
};
type Level = {
  code: string;
  level: number;
  xp: number;
  title: string;
  kas: number;
  claimed: boolean;
};
export type Book = {
  level: number;
  xp: number;
  equipped: string | null;
  stamps: Stamp[];
  levels: Level[];
  savings: boolean;
};
type Action =
  { action: "read" } | { action: "level"; level: number } | { action: "equip"; code: string };
const number = (n: number) => n.toLocaleString("id-ID");

export function Passport({ levels }: { levels: boolean }) {
  const setSheet = useHud((s) => s.setSheet);
  const [data, setData] = useState<Book>();
  const [selected, select] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const account = useProfile((s) => s.profile?.id);
  const [receipt, setReceipt] = useState<number | null>(null);
  const send = useCallback(
    async (request: Action) => {
      setBusy(true);
      setError("");
      try {
        const book = await worldRequest<Book>("adventure", request);
        if (useProfile.getState().profile?.id !== account) return;
        setData(book);
        rememberStamps(book.stamps);
        if (request.action === "level") {
          setReceipt(request.level);
          void pollWarung(false);
        }
        if (request.action === "equip") void useProfile.getState().load();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Paspor belum bisa dimuat.");
      } finally {
        setBusy(false);
      }
    },
    [account],
  );
  useEffect(() => {
    void send({ action: "read" });
  }, [send]);
  const bosses = useBossStamps();
  const stamps = data && [...data.stamps, ...bosses];
  const stamp = stamps?.[selected];
  const total = stamps?.filter((s) => s.count >= s.target).length;
  const next = data?.levels.find((l) => l.level > data.level);
  const available = data?.levels.filter((l) => l.level <= data.level && !l.claimed).length;
  const equip = (code: string, label: string) => (
    <GameButton
      className="adventure-action"
      disabled={busy}
      onClick={() => void send({ action: "equip", code: data?.equipped === label ? "none" : code })}
    >
      {data?.equipped === label ? (
        <>
          <Check size={16} /> Lepas
        </>
      ) : (
        "Pamerkan"
      )}
    </GameButton>
  );
  return (
    <GameModal
      title={levels ? "Hadiah level" : "Paspor Petualangan"}
      className={"game-light adventure " + (levels ? "adventure-levels" : "adventure-passport")}
      headerAccessory={
        <div className="adventure-header-actions">
          {!levels && (
            <GameButton onClick={() => setSheet("album")}>
              <Images size={18} /> Album
            </GameButton>
          )}
          <GameButton onClick={() => setSheet(levels ? "passport" : "levels")}>
            {levels ? (
              <>
                <Award size={18} /> Paspor
              </>
            ) : (
              <>
                <Gift size={18} /> Hadiah {available ? `(${available})` : ""}
              </>
            )}
          </GameButton>
        </div>
      }
      onClose={() => setSheet(null)}
      bodyClassName="adventure-body"
    >
      {error && (
        <div role="alert" className="adventure-error">
          {error}{" "}
          <GameButton disabled={busy} onClick={() => void send({ action: "read" })}>
            Muat ulang
          </GameButton>
        </div>
      )}
      {!data && !error && <p role="status">Membuka paspor…</p>}
      {stamps && stamp && !levels && (
        <div className="adventure-spread">
          <div className="adventure-stamps">
            {stamps.map((s, i) => {
              // The server ships first and may already offer a stamp this build doesn't know.
              const Icon = icons[s.code] ?? Award,
                earned = s.count >= s.target;
              return (
                <button
                  key={s.code}
                  type="button"
                  aria-pressed={selected === i}
                  data-earned={earned}
                  onClick={() => select(i)}
                >
                  <span className="adventure-seal">
                    <Icon aria-hidden />
                    {earned && <Check aria-label="Terkumpul" />}
                  </span>
                  {s.name}
                </button>
              );
            })}
          </div>
          <section className="adventure-stamp-info">
            <strong className="adventure-tag">
              {total} / {stamps.length} stempel
            </strong>
            <h3>{stamp.name}</h3>
            <p>{stamp.hint}</p>
            <progress
              aria-label={stamp.name}
              value={Math.min(stamp.count, stamp.target)}
              max={stamp.target}
            />
            <div className="adventure-line">
              <span>{stamp.count >= stamp.target ? "Terkumpul" : "Progres"}</span>
              <strong>
                {Math.min(stamp.count, stamp.target)} / {stamp.target}
              </strong>
            </div>
            <div className="adventure-prize">
              <Award size={24} />
              <strong>{stamp.badge}</strong>
            </div>
            {stamp.count >= stamp.target ? (
              bosses.some((b) => b.code === stamp.code) ? (
                <BladeButton className="adventure-action" />
              ) : (
                equip(stamp.code, stamp.badge)
              )
            ) : (
              <GameButton
                className="adventure-action"
                onClick={() =>
                  setSheet(["lap", "drag", "meet"].includes(stamp.code) ? "racing" : "map")
                }
              >
                {["lap", "drag", "meet"].includes(stamp.code) ? "Mandalika Racing" : "Buka peta"}
              </GameButton>
            )}
          </section>
        </div>
      )}
      {levels && data && (
        <>
          <div className="adventure-level-hero">
            <div className="adventure-medal">
              <span>LV</span>
              {data.level}
            </div>
            <div>
              <h3>
                {next
                  ? `${number(Math.max(0, next.xp - data.xp))} XP ke level ${next.level}`
                  : "Level tertinggi"}
              </h3>
              <progress
                aria-label="Progres XP"
                value={data.xp}
                max={next?.xp ?? Math.max(data.xp, 1)}
              />
              <p>
                {number(data.xp)} XP ·{" "}
                {next ? `Berikutnya ${next.title} +${rupiah(next.kas)}` : "Semua level tercapai"}
              </p>
            </div>
          </div>
          <p className="adventure-caption" role="status">
            {receipt ? `Hadiah level ${receipt} diterima di ` : "Hadiah masuk ke "}
            {data.savings ? "Tabungan" : "Kas usaha"}. Pamerkan lencana di atas avatar.
          </p>
          <div className="adventure-level-list">
            {[...data.levels]
              .sort(
                (a, b) =>
                  Number(a.level > data.level || a.claimed) -
                  Number(b.level > data.level || b.claimed),
              )
              .map((l) => (
                <div
                  key={l.level}
                  className="adventure-row"
                  data-ready={l.level <= data.level && !l.claimed}
                >
                  <span className="adventure-number">{l.level}</span>
                  <div>
                    <strong>{l.title}</strong>
                    <small>{number(l.xp)} XP</small>
                  </div>
                  <strong className="adventure-money">
                    {l.claimed ? (
                      <>
                        <Check size={17} />
                        Diklaim
                      </>
                    ) : (
                      <>
                        <KasMoneyIcon />
                        {rupiah(l.kas)}
                      </>
                    )}
                  </strong>
                  {l.claimed ? (
                    equip(l.code, `Lv. ${l.level} · ${l.title}`)
                  ) : (
                    <GameButton
                      disabled={busy || l.level > data.level}
                      onClick={() => void send({ action: "level", level: l.level })}
                    >
                      {l.level > data.level ? (
                        <>
                          <LockKeyhole size={15} /> Terkunci
                        </>
                      ) : (
                        "Klaim"
                      )}
                    </GameButton>
                  )}
                </div>
              ))}
          </div>
        </>
      )}
    </GameModal>
  );
}
