import { strike, type Match } from "@/game/venues/sports";
import { HudMenuArtwork } from "./HudMenuArtwork";

export function BasketballControls({
  shot,
  seconds,
  turn,
}: {
  shot: NonNullable<Match["basket"]>;
  seconds: number;
  turn: boolean;
}) {
  const ready = turn && !shot.flight;
  const feedback =
    shot.result === "in"
      ? "Masuk! +1"
      : shot.result === "miss"
        ? "Meleset"
        : shot.result === "timeout"
          ? "Waktu habis"
          : null;
  return (
    <>
      <div className="basket-aim" data-result={shot.result}>
        <div>
          <strong>{turn ? "Giliran kamu" : "Giliran lawan"}</strong>
          <span>{feedback ?? (shot.flight ? "Meluncur…" : seconds + " dtk")}</span>
        </div>
        <div className="basket-track" aria-hidden>
          <i style={{ width: shot.target * 100 + "%" }} />
          <b style={{ left: (shot.aim + 1) * 50 + "%" }} />
        </div>
      </div>
      <div className="visit-actions" role="group" aria-label="Aksi pertandingan">
        <button
          type="button"
          aria-keyshortcuts="Space"
          disabled={!ready}
          onPointerDown={() => strike("hit")}
          onClick={(e) => {
            if (!e.detail) strike("hit");
          }}
        >
          <HudMenuArtwork kind="basketball" />
          Lempar <kbd aria-hidden>Spasi</kbd>
        </button>
      </div>
    </>
  );
}
