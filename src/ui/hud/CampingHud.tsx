import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState } from "react";
import { Check, RotateCw, Tent } from "lucide-react";
import { syncWallet } from "@/game/bromo/actions";
import { tentOptions } from "@/game/bromo/camping";
import { useBromoTrip } from "@/game/bromo/trip";
import { mobilityCommand, mobilityNow, useMobility } from "@/game/mobility/store";
import { useGame } from "@/state/game-store";
import { GameButton } from "../game-ui/GamePanel";
import "./camping.css";

const cancel = () => useBromoTrip.setState({ campDraft: null });

export function CampingButton({ compact }: { compact: boolean }) {
  const camping = useMobility((s) => s.camping);
  const busy = useMobility((s) => s.busy);

  const sitting = useGame((s) => s.sitting);
  const flying = useMobility((s) => s.flying);
  if (!camping || sitting || flying) return null;
  const own = camping.list.find((c) => c.mine);
  const label = own ? "Bongkar Kemah" : "Camping";
  return (
    <GameButton
      disabled={busy || !!own?.closingAt}
      aria-label={label}
      title={label}
      onClick={() => {
        if (own) void mobilityCommand("camp", { camp: { op: "pack", id: own.id } });
        else useBromoTrip.setState({ campDraft: { color: camping.free, turn: 2 } });
      }}
    >
      <Tent size={17} /> {own && !compact ? "Bongkar" : label}
    </GameButton>
  );
}

function ClosingNotice({ until }: { until: number }) {
  const [now, setNow] = useState(mobilityNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(mobilityNow()), 200);
    return () => clearInterval(timer);
  }, []);
  const left = Math.ceil((until - now) / 1000);
  return left > 0 ? (
    <div className="camp-notice" role="status">
      Kemah dibongkar dalam {left} detik
    </div>
  ) : null;
}

export function CampingHud() {
  const draft = useBromoTrip((s) => s.campDraft);
  const camping = useMobility((s) => s.camping);
  const busy = useMobility((s) => s.busy);
  const [x, , z] = useGame((s) => s.playerPos);
  const sitting = useGame((s) => s.sitting);
  const flying = useMobility((s) => s.flying);
  useEffect(() => cancel, []);
  useEffect(() => {
    if (sitting || flying || !camping) cancel();
  }, [sitting, flying, camping]);
  if (!camping) return null;
  const closing = camping.list.find(
    (c) => c.closingAt && (c.mine || Math.hypot(x - c.x, z - c.z) <= 10),
  );
  if (!draft) return closing?.closingAt ? <ClosingNotice until={closing.closingAt} /> : null;
  const options = tentOptions(camping);
  const selected = options.find((c) => c.paint === draft.color);
  async function place() {
    if (!draft?.site || draft.error || !selected || busy) return;
    await mobilityCommand("camp", { camp: { op: "pitch", ...draft.site, amount: selected.price } });
    const { camping: result, error } = useMobility.getState();
    if (error || !result?.list.some((c) => c.mine)) return;
    if (result.wallet) syncWallet(result.wallet);
    cancel();
    useGame.getState().setToast("Kemah siap. Dekati kursi atau tenda untuk beristirahat.");
  }
  return (
    <section className="camp-editor" data-hud-control aria-label="Pasang kemah">
      <div className="camp-heading">
        <Tent size={18} aria-hidden /> Tenda {selected?.name}
        <strong>
          {selected?.price ? "Rp50.000" : draft.color === camping.free ? "Gratis" : "Disewa"}
        </strong>
      </div>
      <div className="camp-colors" role="group" aria-label="Warna tenda">
        {options.map(({ paint, name, price }) => (
          <GameButton
            key={paint}
            aria-label={
              name + (price ? " Rp50.000" : paint === camping.free ? " gratis" : " disewa")
            }
            aria-pressed={draft.color === paint}
            disabled={busy}
            onClick={() => useBromoTrip.setState({ campDraft: { ...draft, color: paint } })}
          >
            <span style={{ backgroundColor: paint }}>
              {paint === draft.color && <Check size={17} strokeWidth={3} />}
            </span>
          </GameButton>
        ))}
      </div>
      <p role="status" data-invalid={!!draft.error}>
        {draft.error ||
          (selected?.price
            ? "Sewa sampai pulang ke Jakarta."
            : "Geser kamera untuk memilih lokasi.")}
      </p>
      <div className="camp-buttons">
        <GameButton disabled={busy} onClick={cancel}>
          Batal
        </GameButton>
        <GameButton
          disabled={busy}
          onClick={() =>
            useBromoTrip.setState({ campDraft: { ...draft, turn: (draft.turn + 3) % 24 } })
          }
        >
          <RotateCw size={16} aria-hidden /> Putar
        </GameButton>
        <GameButton
          disabled={busy || !!draft.error || !selected || draft.site?.color !== draft.color}
          aria-label={selected?.price ? "Sewa & pasang" : undefined}
          onClick={() => void place()}
        >
          {selected?.price ? <PurchaseAmount amount={selected.price} /> : "Pasang"}
        </GameButton>
      </div>
    </section>
  );
}
