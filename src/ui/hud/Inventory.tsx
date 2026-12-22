import { useEffect, useState } from "react";
import { Apple, Fish, FishingHook } from "lucide-react";
import type { JobsResponse } from "@/game/easyjobs/store";
import type { FishingInventory } from "@/game/fishing/model";
import { useFishing } from "@/game/fishing/store";
import type { KebunSnapshot } from "@/game/kebun/model";
import { useProfile } from "@/identity/profile-store";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest, WorldApiError } from "@/services/world/client";
import { useHud } from "@/state/hud-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { FishInventory, RodInventory } from "./FishInventory";
import { KebunArt } from "./KebunArt";
import { PasarItemArt } from "./PasarItemArt";
import "./inventory.css";

const tabs = [
  { label: "Alat Pancing", Icon: FishingHook },
  { label: "Ikan", Icon: Fish },
  { label: "Farm", Icon: Apple },
] as const;
type Tab = (typeof tabs)[number]["label"];
type Basket = JobsResponse["jobs"]["basket"];

export function Inventory({ onCloseAutoFocus }: { onCloseAutoFocus: (event: Event) => void }) {
  const account = useProfile((s) => s.profile?.id);
  const room = useChannels((s) => s.lease?.channel);
  const [tab, setTab] = useState<Tab>("Ikan");
  const [data, setData] = useState<FishingInventory | null>(null);
  const [fishError, setFishError] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    setData(null);
    setFishError(false);
    if (!account || !room) return;
    void worldRequest<FishingInventory>("fishing", { action: "inventory", room, connectionId })
      .then((snapshot) => {
        if (!current) return;
        const { inventory, ...summary } = snapshot;
        if (!Array.isArray(inventory)) throw new Error("Tas belum tersedia.");
        setData(snapshot);
        useFishing.setState((s) => ({
          data: s.data ? { ...s.data, collection: snapshot.collection } : summary,
        }));
      })
      .catch(() => {
        if (current) setFishError(true);
      });
    return () => {
      current = false;
    };
  }, [account, room, attempt]);
  return (
    <GameModal
      title="Inventory"
      wide
      className="game-light inventory-panel"
      onClose={() => useHud.getState().setSheet(null)}
      onCloseAutoFocus={onCloseAutoFocus}
      headerAccessory={
        <div className="inventory-tabs" role="group" aria-label="Kategori inventory">
          {tabs.map(({ label, Icon }) => (
            <button
              key={label}
              type="button"
              aria-pressed={tab === label}
              onClick={() => setTab(label)}
            >
              <Icon aria-hidden size={22} />
              {label}
            </button>
          ))}
        </div>
      }
    >
      {!account || !room ? (
        <p role="status">Masuk ke channel dunia untuk membuka tas.</p>
      ) : tab === "Farm" ? (
        <FarmInventory key={account} />
      ) : fishError ? null : !data ? (
        <p role="status">Memuat isi tas…</p>
      ) : tab === "Alat Pancing" ? (
        <RodInventory data={data} />
      ) : (
        <FishInventory
          data={data}
          room={room}
          onFavorite={(id, favorite) => {
            setData(
              (previous) =>
                previous && {
                  ...previous,
                  inventory: previous.inventory.map((item) =>
                    item.id === id ? { ...item, favorite } : item,
                  ),
                },
            );
          }}
        />
      )}
      {tab !== "Farm" && fishError && (
        <div className="inventory-error" role="alert">
          Sebagian isi tas belum termuat.
          <GameButton onClick={() => retry(attempt + 1)}>Coba lagi</GameButton>
        </div>
      )}
    </GameModal>
  );
}

const farmFilters = ["Semua", "Sayuran & Buah", "Benih"] as const;
function FarmInventory() {
  const [basket, setBasket] = useState<Basket>();
  const [filter, setFilter] = useState<(typeof farmFilters)[number]>("Semua");
  const [garden, setGarden] = useState<KebunSnapshot | null>(null);
  const [noHome, setNoHome] = useState(false);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    setError("");
    // Fruit picked in town is stored separately from the garden.
    void worldRequest<JobsResponse>("jobs", { action: "read" })
      .then((result) => {
        if (current) setBasket(result.jobs.basket);
      })
      .catch(() => {
        if (current) setError("Buah petikan belum termuat.");
      });
    void worldRequest<KebunSnapshot>("kebun", { action: "state" })
      .then((snapshot) => {
        if (current) setGarden(snapshot);
      })
      .catch((e) => {
        if (!current) return;
        // Picked fruit is available even before the player has a home in Kampung.
        if (e instanceof WorldApiError && e.status === 409) {
          setNoHome(true);
          return;
        }
        setError(e instanceof Error ? e.message : "Kebun belum termuat.");
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  const harvest = (garden?.catalog ?? []).map((c) => ({
    ...c,
    qty: garden?.produce[c.id] ?? 0,
    seed: false,
    picked: false,
  }));
  const seeds = (garden?.catalog ?? []).map((c) => ({
    ...c,
    qty: garden?.seeds[c.id] ?? 0,
    seed: true,
    picked: false,
  }));
  const picked = ["mangga", "rambutan"].map((id) => ({
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    qty: basket?.[id] ?? 0,
    seed: false,
    picked: true,
  }));
  const items = [...harvest, ...picked, ...seeds].filter(
    (item) => item.qty > 0 && (filter === "Semua" || item.seed === (filter === "Benih")),
  );
  return (
    <>
      <div className="inventory-filters" role="group" aria-label="Jenis barang Farm">
        {farmFilters.map((label) => (
          <button
            type="button"
            key={label}
            aria-pressed={filter === label}
            onClick={() => setFilter(label)}
          >
            {label}
          </button>
        ))}
      </div>
      {error && (
        <div role="alert" className="inventory-error">
          {error}
          <GameButton onClick={() => retry(attempt + 1)}>Coba lagi</GameButton>
        </div>
      )}
      {!garden && !error && !noHome && <p role="status">Memuat kebun…</p>}
      {noHome && !items.length && (
        <p>Buka rumah di Kampung untuk menyimpan benih dan hasil kebun.</p>
      )}
      {garden && basket && !items.length && (
        <p>
          Belum ada{" "}
          {filter === "Benih" ? "benih" : filter === "Semua" ? "barang kebun" : "sayuran atau buah"}{" "}
          di tas.
        </p>
      )}
      <div key={filter} className="inventory-grid">
        {items.map(({ id, name, seed, picked, qty }) => (
          <article key={(seed ? "seed" : "crop") + id}>
            <strong>
              {seed ? "Benih " : ""}
              {name}
            </strong>
            {picked ? <PasarItemArt id={id} /> : <KebunArt id={id} seed={seed} />}
            <small>×{qty.toLocaleString("id-ID")}</small>
          </article>
        ))}
      </div>
    </>
  );
}
