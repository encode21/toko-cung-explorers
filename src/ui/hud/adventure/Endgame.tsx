import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Check,
  Compass,
  Images,
  Landmark,
  Medal,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { useProfile } from "@/identity/profile-store";
import { worldRequest } from "@/services/world/client";
import { useHud, type HudSheet } from "@/state/hud-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import type { Book } from "./Passport";
import "./adventure.css";

type Sheet = Exclude<HudSheet, null>;
type Goal = { label: string; progress: number; target: number; done: boolean };
/** Mirrors WorldEndgame::state in the backend; every rule and number comes from there. */
type EndgameState = {
  fields: {
    id: string;
    label: string;
    hint: string;
    sheet: Sheet;
    goals: Goal[];
    done: boolean;
  }[];
  peaks: number;
  finalPeaks: number;
  finalLevel: number;
  finalReady: boolean;
  reputation: { title: string; level: number; points: number; next: [number, string] | null };
  mastery: {
    id: string;
    label: string;
    unit: string;
    tiers: number[];
    badge: string;
    sheet: Sheet;
    count: number;
    tier: number;
  }[];
  discovery: { id: string; label: string; hint: string; count: number; target: number }[];
  legacy: {
    code: string;
    name: string;
    hint: string;
    badge: string;
    count: number;
    target: number;
  }[];
};
type Data = Book & { endgame: EndgameState };

const TABS = [
  ["fields", "Usaha", Building2],
  ["reputation", "Reputasi", Trophy],
  ["mastery", "Mastery", Medal],
  ["discovery", "Jelajah", Compass],
  ["legacy", "Legacy", Landmark],
] as const satisfies readonly (readonly [string, string, LucideIcon])[];
const TIERS = ["Belum ada medali", "Perunggu", "Perak", "Emas"];
const number = (n: number) => n.toLocaleString("id-ID");

function Meter({ label, count, target }: { label: string; count: number; target: number }) {
  return (
    <div className="adventure-meter">
      <div className="adventure-line">
        <span>{label}</span>
        <strong>
          {number(Math.min(count, target))} / {number(target)}
        </strong>
      </div>
      <progress aria-label={label} value={Math.min(count, target)} max={target} />
    </div>
  );
}

/** The five endgame systems of the design brief. */
export function Endgame() {
  const setSheet = useHud((s) => s.setSheet);
  const account = useProfile((s) => s.profile?.id);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("fields");
  const [data, setData] = useState<Data>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = useCallback(
    async (request: { action: "endgame" } | { action: "equip"; code: string }) => {
      setBusy(true);
      setError("");
      try {
        const next = await worldRequest<Book & { endgame?: EndgameState }>("adventure", request);
        if (useProfile.getState().profile?.id !== account) return;
        // Taking a badge off returns the book without the endgame part.
        setData((old) => {
          const endgame = next.endgame ?? old?.endgame;
          return endgame && { ...next, endgame };
        });
        if (request.action === "equip") void useProfile.getState().load();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Perjalanan belum bisa dimuat.");
      } finally {
        setBusy(false);
      }
    },
    [account],
  );
  useEffect(() => {
    void send({ action: "endgame" });
  }, [send]);
  const equip = (code: string, badge: string) => (
    <GameButton
      className="adventure-action"
      disabled={busy}
      onClick={() => void send({ action: "equip", code: data?.equipped === badge ? "none" : code })}
    >
      {data?.equipped === badge ? (
        <>
          <Check size={16} /> Lepas
        </>
      ) : (
        "Pamerkan"
      )}
    </GameButton>
  );
  const e = data?.endgame;
  const rep = e?.reputation;
  return (
    <GameModal
      title="Perjalanan Juragan"
      className="game-light adventure adventure-endgame"
      onClose={() => setSheet(null)}
      bodyClassName="game-scroll-flush"
    >
      <nav className="adventure-tabs" aria-label="Sistem endgame">
        {TABS.map(([id, name, Icon]) => (
          <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            <Icon aria-hidden />
            {name}
          </button>
        ))}
      </nav>
      <div className="adventure-body">
        {error && (
          <div role="alert" className="adventure-error">
            {error}{" "}
            <GameButton disabled={busy} onClick={() => void send({ action: "endgame" })}>
              Muat ulang
            </GameButton>
          </div>
        )}
        {!e && !error && <p role="status">Membuka catatan perjalanan…</p>}
        {e && tab === "fields" && (
          <>
            <div className="adventure-level-hero">
              <div className="adventure-medal">
                {Math.min(e.peaks, e.finalPeaks)}/{e.finalPeaks}
              </div>
              <div>
                <h3>
                  {e.finalReady
                    ? "Pesta kampung menunggumu"
                    : `Capai ${e.finalPeaks} puncak dan level ${e.finalLevel}`}
                </h3>
                <p>
                  {e.finalReady
                    ? "Buka Buku Mbah untuk merayakan gelar Juragan Mampang."
                    : `Puncak ${Math.min(e.peaks, e.finalPeaks)}/${e.finalPeaks} · Level ${Math.min(data.level, e.finalLevel)}/${e.finalLevel}. Pilih bidang yang kamu suka.`}
                </p>
              </div>
              {e.finalReady && (
                <GameButton className="adventure-action" onClick={() => setSheet("kulakan-book")}>
                  Buku Mbah
                </GameButton>
              )}
            </div>
            <div className="adventure-cards">
              {e.fields.map((f) => (
                <section key={f.id} className="adventure-card" data-done={f.done}>
                  <h3>
                    {f.label} {f.done && <Check size={18} aria-label="Puncak tercapai" />}
                  </h3>
                  <p>{f.hint}</p>
                  {f.goals.map((g) => (
                    <Meter key={g.label} label={g.label} count={g.progress} target={g.target} />
                  ))}
                  {!f.done && (
                    <GameButton onClick={() => setSheet(f.sheet)}>
                      {f.sheet === "map" ? "Buka peta" : "Lanjutkan"}
                    </GameButton>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
        {rep && tab === "reputation" && (
          <>
            <div className="adventure-level-hero">
              <div className="adventure-medal">
                <span>LV</span>
                {rep.level}
              </div>
              <div>
                <h3>{rep.title}</h3>
                <progress
                  aria-label="Progres reputasi"
                  value={rep.points}
                  max={rep.next?.[0] ?? Math.max(rep.points, 1)}
                />
                <p>
                  {number(rep.points)} reputasi ·{" "}
                  {rep.next
                    ? `${number(rep.next[0] - rep.points)} lagi menuju ${rep.next[1]}`
                    : "Gelar tertinggi"}
                </p>
              </div>
              {equip("end-reputation", rep.title)}
            </div>
            <p className="adventure-caption">
              Reputasi naik dari melayani pembeli, antar penumpang dan pesanan, melaut, panen, acara
              warga, dan puncak usaha. Saldo Kas tidak dihitung.
            </p>
          </>
        )}
        {e && tab === "mastery" && (
          <div className="adventure-cards">
            {e.mastery.map((m) => (
              <section key={m.id} className="adventure-card" data-done={m.tier === m.tiers.length}>
                <h3>{m.label}</h3>
                <p>{TIERS[m.tier]}</p>
                <Meter
                  label={m.unit}
                  count={m.count}
                  target={m.tiers[Math.min(m.tier, m.tiers.length - 1)] ?? 0}
                />
                {m.tier === m.tiers.length ? (
                  equip(`end-${m.id}`, m.badge)
                ) : (
                  <GameButton onClick={() => setSheet(m.sheet)}>
                    {m.sheet === "map" ? "Buka peta" : "Lanjutkan"}
                  </GameButton>
                )}
              </section>
            ))}
          </div>
        )}
        {e && tab === "discovery" && (
          <>
            <div className="adventure-cards">
              {e.discovery.map((d) => (
                <section key={d.id} className="adventure-card" data-done={d.count >= d.target}>
                  <h3>{d.label}</h3>
                  <p>{d.hint}</p>
                  <Meter label="Ditemukan" count={d.count} target={d.target} />
                </section>
              ))}
            </div>
            <GameButton className="adventure-action" onClick={() => setSheet("passport")}>
              Buka Paspor
            </GameButton>
          </>
        )}
        {e && tab === "legacy" && (
          <>
            {e.legacy.map((l) => (
              <div key={l.code} className="adventure-row" data-ready={l.count >= l.target}>
                <div>
                  <strong>{l.name}</strong>
                  <small>{l.hint}</small>
                </div>
                {l.count >= l.target ? (
                  equip(`end-legacy-${l.code}`, l.badge)
                ) : (
                  <strong>
                    {l.count} / {l.target}
                  </strong>
                )}
              </div>
            ))}
            <GameButton className="adventure-action" onClick={() => setSheet("album")}>
              <Images size={18} /> Album perjalanan
            </GameButton>
          </>
        )}
      </div>
    </GameModal>
  );
}
