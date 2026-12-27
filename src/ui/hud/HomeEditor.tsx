import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LocateFixed, Check, House, Minus, Plus, Undo2, X } from "lucide-react";
import { useGame } from "@/state/game-store";
import { usePulang } from "@/game/prolog/pulang/steps";
import { useHome } from "@/game/home/store";
import { inUse, roomLabels } from "@/game/home/finishes";
import { homeRoom } from "@/game/home/model";
import { atRoomDoor, homeCart, homeItem } from "@/game/home/design";
import {
  applyShopFinish,
  beginDesign,
  changeFloor,
  commitPiece,
  designChanged,
  finishDesign,
  loadHomeDesign,
  movePiece,
  openCatalog,
  placementWarning,
  selectPlacement,
  stopDesign,
  nudgePiece,
  nextTable,
  undoDesign,
  useHomeDesign,
} from "@/game/home/design-store";
import { focusItem, focusRoom, zoomTo, useEditView } from "@/game/home/edit-view";
import { RoomInput, RoomJoystick } from "./HomeRoomInput";
import { GameButton, GameIconButton, GameModal, useGamePanelLock } from "@/ui/game-ui/GamePanel";
import { HomeAquariumPicker } from "./HomeAquariumPicker";
import { HomeStandPicker } from "./HomeStandPicker";
import { HomeCatalog, Product, Tier } from "./HomeCatalog";
import { HomeCartButton, HomeOrder } from "./HomeCart";
import { DecorPreview } from "./DecorPreview";
import "./home-editor.css";

export function HomeEditShortcut() {
  const leaving = useHome((s) => s.leaving);
  const sleeping = usePulang((s) => !!s.sleepMotion || s.fading);
  const sitting = useGame((s) => s.sitting);
  if (leaving || sleeping || sitting) return null;
  return (
    <button
      type="button"
      data-home-edit
      data-hud-control
      className="home-game-shortcut house-shortcut"
      onClick={beginDesign}
      aria-label="Atur rumah"
    >
      <svg viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="33" r="30" fill="#187b90" />
        <circle cx="32" cy="30" r="29" fill="#36cbe0" stroke="#f6ffe8" strokeWidth="2" />
        <path
          d="M13 28 32 12 51 28V47H13Z"
          fill="#fff4d6"
          stroke="#784c39"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M10 28 32 10 54 28"
          fill="none"
          stroke="#814534"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10 27 32 9 54 27"
          fill="none"
          stroke="#ff8750"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M20 47V31H31V47" fill="#ffb438" stroke="#965039" strokeWidth="2" />
        <g transform="rotate(17 44 40)" stroke="#804735" strokeWidth="2" strokeLinejoin="round">
          <path d="M51 29h4v9H44v7" fill="none" strokeWidth="3" />
          <rect x="33" y="24" width="20" height="10" rx="3" fill="#ffbd25" />
          <rect x="41" y="41" width="6" height="14" rx="3" fill="#f97555" />
        </g>
      </svg>
      <span>Atur rumah</span>
    </button>
  );
}

function SelectionTip() {
  const s = useHomeDesign();
  const { moving, previewFloor, previewWall, panel } = s;
  const item = homeItem(moving?.itemId ?? previewFloor ?? previewWall ?? "");
  if (!item) return null;
  const unavailable = !!s.shopSelection && (moving || !s.owned[item.id]) && !s.prices[item.id];
  const warning = unavailable ? "Harga belum tersedia." : placementWarning(s);
  return (
    <div className="house-item-tip" data-invalid={!!warning} role="status">
      <div className="house-sample" data-tier={item.tier}>
        <Product item={item} />
      </div>
      <div>
        <strong>{item.label}</strong>
        <span>
          {warning ||
            (moving?.wall
              ? "Dinding · Tinggi " + (moving.height ?? 0).toLocaleString("id-ID") + " m"
              : moving?.tableId
                ? "Meja · Seret untuk menggeser"
                : moving
                  ? atRoomDoor(moving, s.level)
                    ? "Lantai · Pas di kusen kamar"
                    : "Lantai · Seret untuk menggeser"
                  : roomLabels[s.finishRoom])}
        </span>
        {panel === "shop" && !warning && (
          <div className="house-item-details">
            <Tier item={item} />
            {item.seats && <b>{item.seats.length} orang</b>}
            {item.description && <p>{item.description}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function EditControls() {
  const s = useHomeDesign();
  const { moving, busy } = s;
  const finish = s.previewWall ?? s.previewFloor;
  const used = inUse(s, finish);
  const warning = placementWarning(s);
  const zoom = useEditView((v) => v.zoom);
  if (s.busy || !s.ready || s.conflict || s.error)
    return (
      <div className="house-notice" role={s.error ? "alert" : "status"}>
        {busy ? (
          s.ready ? (
            "Menyimpan…"
          ) : (
            "Memuat rumah…"
          )
        ) : (
          <>
            <span>{s.error || "Muat ulang data rumah untuk melanjutkan."}</span>
            <GameButton
              className="house-primary"
              onClick={() => {
                if (s.conflict || !s.ready) void loadHomeDesign();
                else void finishDesign();
              }}
            >
              {s.conflict ? "Muat ulang" : "Coba lagi"}
            </GameButton>
          </>
        )}
      </div>
    );
  return (
    <>
      {!s.panel && !moving && (
        <div className="house-actions">
          <button onClick={() => openCatalog("inventory")}>
            <svg viewBox="0 0 64 58" aria-hidden>
              <path d="M7 19 31 9 57 19 32 31Z" fill="#a76b32" stroke="#7b4630" strokeWidth="2.5" />
              <path d="M7 19 32 30V55L7 43Z" fill="#ffd675" stroke="#8c5034" strokeWidth="2.5" />
              <path d="M57 19 32 30V55L57 43Z" fill="#e29842" stroke="#8c5034" strokeWidth="2.5" />
              <path d="M42 33 49 30" stroke="#88492d" strokeLinecap="round" strokeWidth="4" />
              <path
                d="M26 2H38V13H46L32 26 18 13H26Z"
                fill="#a3da43"
                stroke="#547632"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            <span>Inventori</span>
          </button>
          <button onClick={() => openCatalog("shop")}>
            <DecorPreview itemId="bench" />
            <span>Toko Perabot</span>
          </button>
        </div>
      )}
      {!finish && (
        <>
          <RoomJoystick />
          <div className="house-scale">
            <GameIconButton
              label="Pusatkan kamera"
              onClick={() =>
                moving
                  ? focusItem(moving)
                  : focusRoom(s.level, s.floor, useGame.getState().playerPos)
              }
            >
              <LocateFixed />
            </GameIconButton>
            <div className="house-zoom">
              <GameIconButton
                label="Perbesar"
                disabled={zoom >= 2.5}
                onClick={() => zoomTo(zoom + 0.25)}
              >
                <Plus />
              </GameIconButton>
              <GameIconButton
                label="Perkecil"
                disabled={zoom <= 0.65}
                onClick={() => zoomTo(zoom - 0.25)}
              >
                <Minus />
              </GameIconButton>
            </div>
            {!moving && (
              <GameIconButton label="Urungkan" disabled={!s.history.length} onClick={undoDesign}>
                <Undo2 />
              </GameIconButton>
            )}
          </div>
        </>
      )}
      {moving || finish ? (
        <div className="house-move">
          <div className="house-move-buttons">
            <GameIconButton
              label="Batal"
              className="house-cancel"
              onClick={() => (s.panel === "shop" ? openCatalog("shop") : selectPlacement(null))}
            >
              <X />
            </GameIconButton>
            {moving && homeItem(moving.itemId)?.stand && (
              <HomeStandPicker key={moving.id} moving={moving} />
            )}
            {moving && homeItem(moving.itemId)?.aquarium && (
              <HomeAquariumPicker key={moving.id} moving={moving} />
            )}
            {moving?.tableId && (
              <button
                className="house-next-wall"
                onClick={() => {
                  nextTable();
                  focusItem(useHomeDesign.getState().moving!);
                }}
              >
                Pindah
                <br />
                meja
              </button>
            )}
            <GameButton
              className="house-primary"
              disabled={
                !!warning ||
                used ||
                (!!moving?.pending && !s.prices[moving.itemId]) ||
                (!!finish && !s.owned[finish] && !s.prices[finish])
              }
              onClick={finish ? applyShopFinish : commitPiece}
            >
              <Check size={20} />
              {used ? "Dipakai" : finish ? "Pakai" : "Pasang"}
            </GameButton>
          </div>
        </div>
      ) : (
        <div className="house-hint house-info">
          <strong>{s.placements.length} perabot</strong>
          <span>Usap untuk memutar kamera · Ketuk barang untuk mengatur</span>
        </div>
      )}
    </>
  );
}

function Editor() {
  useGamePanelLock();
  const s = useHomeDesign();
  const room = homeRoom(s.level);
  const warning = placementWarning(s);
  const [discard, setDiscard] = useState(false);
  const [review, setReview] = useState<"buy" | "finish" | null>(null);
  const cart = homeCart(s);
  const showCart =
    s.ready &&
    !!cart.count &&
    (!s.moving || !!s.shopSelection) &&
    (s.panel === "shop" || (!s.panel && !s.moving)) &&
    !s.busy &&
    !s.conflict;
  const selected = s.panel !== "inventory" && !!(s.moving || s.previewWall || s.previewFloor);
  function done() {
    if (!s.ready) return stopDesign();
    if (s.moving && !commitPiece()) return;
    if (homeCart(useHomeDesign.getState()).count) setReview("finish");
    else void finishDesign();
  }
  const exit = () => (designChanged(useHomeDesign.getState()) ? setDiscard(true) : stopDesign());
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const state = useHomeDesign.getState();
      if (document.querySelector(".game-modal") || state.busy) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (state.panel) openCatalog(null);
        else if (state.moving) selectPlacement(null);
        else exit();
        return;
      }
      if (
        state.panel === "inventory" ||
        !state.moving ||
        (event.target as HTMLElement).closest?.("select")
      )
        return;
      const { x, z } = state.moving;
      const step = event.shiftKey ? 0.5 : 0.1;
      switch (event.key) {
        case "ArrowLeft":
          nudgePiece(-step, 0);
          break;
        case "ArrowRight":
          nudgePiece(step, 0);
          break;
        case "ArrowUp":
          nudgePiece(0, -step);
          break;
        case "ArrowDown":
          nudgePiece(0, step);
          break;
        case "r":
        case "R":
          movePiece(x, z, -1);
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-home-edit]")?.focus());
    };
  }, []);
  useLayoutEffect(() => {
    document
      .querySelector<HTMLElement>(
        s.panel ? ".house-catalog .appearance-back" : ".house-workspace [data-game-close]",
      )
      ?.focus();
  }, [s.panel]);
  return (
    <main
      className="house-workspace"
      data-ui-panel
      data-hud-control
      data-game-panel
      data-catalog={!!s.panel}
      aria-label="Atur rumah"
    >
      <section className="house-stage">
        <RoomInput />
        <div className="house-toolbar" data-cart={showCart}>
          <div className="house-location">
            {selected ? (
              <SelectionTip />
            ) : (
              <div className="house-title">
                <House aria-hidden />
                <div>
                  <strong>Rumah Lv. {s.level}</strong>
                  <small>
                    {room.w} × {room.d} m · Plafon {room.h.toLocaleString("id-ID")} m
                  </small>
                </div>
              </div>
            )}
            {!s.panel && room.loft && (
              <div className="house-storeys" aria-label="Pilih lantai">
                {([0, 1] as const).map((f) => (
                  <button
                    key={f}
                    disabled={s.busy || s.conflict}
                    aria-pressed={s.floor === f}
                    onClick={() => changeFloor(f)}
                  >
                    Lt. {f + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
          {showCart && <HomeCartButton cart={cart} onClick={() => setReview("buy")} />}
          {!s.panel && (
            <div className="house-done">
              <GameButton
                disabled={(s.busy && s.ready) || !!warning || (s.conflict && designChanged(s))}
                onClick={done}
              >
                <Check size={20} />
                Selesai
              </GameButton>
              <GameIconButton
                label="Keluar tanpa menyimpan"
                data-game-close
                disabled={s.busy && s.ready}
                onClick={exit}
              >
                <X />
              </GameIconButton>
            </div>
          )}
        </div>
        {!s.panel || selected || s.conflict ? (
          <EditControls />
        ) : (
          <div className="house-hint house-info">
            {s.panel === "shop" ? "Pilih barang atau ketuk perabot di ruangan" : "Pratinjau"} ·
            Lantai {s.floor + 1}
          </div>
        )}
      </section>
      {s.panel && <HomeCatalog />}
      {review && !!cart.count && (
        <HomeOrder cart={cart} finish={review === "finish"} close={() => setReview(null)} />
      )}
      {discard && (
        <GameModal
          title="Batalkan perubahan?"
          className="game-light house-dialog"
          onClose={() => setDiscard(false)}
          footer={
            <>
              <GameButton onClick={() => setDiscard(false)}>Lanjut atur</GameButton>
              <GameButton className="house-primary" onClick={stopDesign}>
                Buang perubahan
              </GameButton>
            </>
          }
        >
          Tata letak kembali ke simpanan terakhir. Keranjang dikosongkan tanpa memotong saldo.
        </GameModal>
      )}
    </main>
  );
}

export function HomeEditor() {
  const editing = useHomeDesign((s) => s.editing);
  const home = useHome((s) => s.inside);
  useEffect(() => {
    if (!home && editing) stopDesign();
  }, [home, editing]);
  if (!home || !editing || typeof document === "undefined") return null;
  const target =
    document.querySelector("[data-game-ui-root]") ?? document.querySelector(".world-viewport");
  return target ? createPortal(<Editor />, target) : null;
}
