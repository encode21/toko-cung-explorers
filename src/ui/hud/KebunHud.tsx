import { useState } from "react";
import { LoaderCircle, Minus, Navigation, Plus, ShoppingBasket, Sprout } from "lucide-react";
import { formatGrowTime, type KebunSnapshot } from "@/game/kebun/model";
import {
  closeKebun,
  equipSeed,
  guideToShop,
  loadKebun,
  transactKebun,
  useKebun,
} from "@/game/kebun/store";
import { rupiah } from "@/game/warung/model";
import { GameButton, GameIconButton, GameModal } from "@/ui/game-ui/GamePanel";
import { KasMoneyIcon } from "@/ui/game-ui/KasMoneyIcon";
import { KebunArt } from "./KebunArt";
import "./warung-kas-balance.css";
import "./pasar.css";
import "./kebun.css";

export function KebunHud() {
  const panel = useKebun((s) => s.panel);
  const data = useKebun((s) => s.data);
  const busy = useKebun((s) => s.busy);
  const error = useKebun((s) => s.error);
  if (panel === null) return null;

  const shop = panel === "shop";
  const balance = data ? (data.kas.cash ?? data.kas.savings) : 0;
  const account = data?.kas.cash == null ? "Tabungan" : "Kas warung";
  return (
    <GameModal
      title={shop ? "Toko Benih & Panen" : "Pilih benih"}
      subtitle={
        shop
          ? "Kampung · Jual beli pakai " + account.toLowerCase()
          : "Dekati petak kosong untuk menanam benih yang kamu pilih."
      }
      headerAccessory={
        shop &&
        data && (
          <div className="warung-kas-balance" aria-label={account + " " + rupiah(balance)}>
            <KasMoneyIcon className="warung-kas-icon" />
            <span>{rupiah(balance)}</span>
          </div>
        )
      }
      className="game-light pasar-modal kebun-modal"
      bodyClassName="pasar-modal-body"
      onClose={closeKebun}
    >
      {!data?.catalog.length ? (
        <div className="kebun-empty" role="status">
          {busy ? (
            <>
              <LoaderCircle className="pasar-action-spinner" aria-hidden /> Memuat kebun…
            </>
          ) : (
            <>
              {error || "Data kebun belum tersedia."}
              <GameButton onClick={() => void loadKebun()}>Coba lagi</GameButton>
            </>
          )}
        </div>
      ) : (
        <Catalog
          key={panel}
          panel={panel}
          data={data}
          balance={balance}
          busy={busy}
          error={error}
        />
      )}
    </GameModal>
  );
}

type Mode = "buy" | "sell" | "plant";

function Catalog({
  panel,
  data,
  balance,
  busy,
  error,
}: {
  panel: "shop" | number;
  data: KebunSnapshot;
  balance: number;
  busy: boolean;
  error: string | null;
}) {
  const [mode, setMode] = useState<Mode>(panel === "shop" ? "buy" : "plant");
  const [selected, setSelected] = useState<string>();
  const [amount, setAmount] = useState(1);
  const [feedback, setFeedback] = useState("");
  const sale = mode === "sell";
  const plant = mode === "plant";
  const stock = sale ? data.produce : data.seeds;
  const crop =
    data.catalog.find((item) => item.id === selected) ??
    data.catalog.find((item) => stock[item.id]) ??
    data.catalog[0]!;
  const owned = stock[crop.id] ?? 0;
  const price = sale ? crop.sellPrice : crop.seedPrice;
  const max = Math.max(0, Math.min(99, sale ? owned : Math.floor(balance / price)));
  const qty = Math.min(amount, max || 1);
  const guide = plant && !owned;
  const label = sale ? "Jual" : "Beli";
  const name = sale ? crop.name : "Benih " + crop.name;
  const unavailable = sale ? "Belum ada hasil panen" : "Saldo kurang";

  const select = (next: Mode, id?: string) => {
    setMode(next);
    setSelected(id);
    setAmount(1);
    setFeedback("");
  };
  const submit = async () => {
    if (guide) return guideToShop();
    if (mode === "plant") return equipSeed(crop.id);
    if (!max) return;
    setFeedback("");
    if (await transactKebun({ action: mode, crop: crop.id, qty })) {
      setAmount(1);
      setSelected(crop.id);
      setFeedback(
        qty +
          " " +
          name.toLowerCase() +
          (sale ? " terjual" : " dibeli") +
          " · " +
          rupiah(price * qty),
      );
    }
  };

  return (
    <div className="pasar-catalog" data-kebun>
      <section className="pasar-catalog-list" aria-label="Pilihan tanaman">
        {plant ? (
          <header className="pasar-list-heading">
            <h3>Stok benih</h3>
          </header>
        ) : (
          <div className="kebun-tabs" role="group" aria-label="Jenis transaksi">
            <GameButton aria-pressed={!sale} disabled={busy} onClick={() => select("buy")}>
              Beli benih
            </GameButton>
            <GameButton aria-pressed={sale} disabled={busy} onClick={() => select("sell")}>
              Jual panen
            </GameButton>
          </div>
        )}
        <div className="pasar-list-scroll">
          <div className="pasar-list-group">
            {data.catalog.map((item) => (
              <button
                type="button"
                key={item.id}
                disabled={busy}
                className="pasar-list-item"
                aria-pressed={item.id === crop.id}
                onClick={() => select(mode, item.id)}
              >
                <KebunArt id={item.id} seed={!sale} />
                <span>
                  <strong>{item.name}</strong>
                  <small>
                    {plant
                      ? (stock[item.id] ?? 0) + " benih"
                      : rupiah(sale ? item.sellPrice : item.seedPrice) +
                        " · Stok " +
                        (stock[item.id] ?? 0)}
                  </small>
                </span>
                <i aria-hidden />
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="pasar-detail">
        <div className="pasar-detail-scroll">
          <header className="pasar-detail-heading">
            <div>
              <h3>{name}</h3>
              <p>
                {guide
                  ? "Benih habis. Toko Benih & Panen ada di seberang halte Kampung."
                  : sale
                    ? owned +
                      " " +
                      crop.name.toLowerCase() +
                      " di keranjang · " +
                      rupiah(price) +
                      " per buah"
                    : "Panen " +
                      crop.yield +
                      " " +
                      crop.name.toLowerCase() +
                      " dalam " +
                      formatGrowTime(crop.growSeconds) +
                      " setelah ditanam."}
              </p>
            </div>
          </header>

          <div className="pasar-art-stage">
            <KebunArt id={crop.id} seed={!sale} hero />
          </div>
          {error ? (
            <p className="kebun-error" role="alert">
              {error}
            </p>
          ) : (
            feedback && (
              <p className="kebun-success" role="status">
                {feedback}
              </p>
            )
          )}
          {!plant && max > 0 && (
            <div className="kebun-quantity" role="group" aria-label="Jumlah">
              <GameIconButton
                label="Kurangi jumlah"
                disabled={busy || qty <= 1}
                onClick={() => setAmount(qty - 1)}
              >
                <Minus aria-hidden />
              </GameIconButton>
              <output>{qty}</output>
              <GameIconButton
                label="Tambah jumlah"
                disabled={busy || qty >= max}
                onClick={() => setAmount(qty + 1)}
              >
                <Plus aria-hidden />
              </GameIconButton>
              <GameButton
                className="game-button-soft"
                disabled={busy || qty === max}
                onClick={() => setAmount(max)}
              >
                Maks.
              </GameButton>
            </div>
          )}
          <GameButton
            className="pasar-primary-action"
            onClick={() => void submit()}
            disabled={busy || (!plant && !max)}
          >
            {busy ? (
              <>
                <LoaderCircle className="pasar-action-spinner" aria-hidden />
                Memproses…
              </>
            ) : guide ? (
              <>
                <Navigation aria-hidden size={18} /> Arah ke toko
              </>
            ) : plant ? (
              <>
                <Sprout aria-hidden size={21} /> Pakai benih
              </>
            ) : !max ? (
              unavailable
            ) : (
              <>
                {sale ? (
                  <ShoppingBasket className="pasar-button-sale-icon" aria-hidden />
                ) : (
                  <KasMoneyIcon className="pasar-button-money-icon" />
                )}
                {label} <strong>{rupiah(qty * price)}</strong>
              </>
            )}
          </GameButton>
        </div>
      </section>
    </div>
  );
}
