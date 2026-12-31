import { useGame } from "@/state/game-store";
import { deliveryGuide, useDeliveryWaypoint } from "@/game/delivery/guide";
import { MapPoiIcon } from "@/ui/minimap/MapPoiIcon";
import { House, BusFront, Sprout, Store } from "lucide-react";
import { STALL } from "@/game/kebun/model";
import { useDriveGuide } from "../navigation/drive-guide";
import { MapPlayers } from "@/ui/minimap/MapPlayers";
import { useMapGuide } from "@/ui/minimap/map-guide";
import { gangPlan } from "@/ui/minimap/gang-plan";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { useGang, leaveGang } from "./store";
import { GANG_HALTE_LOCAL, gangName, housePose } from "./model";
import "./gang.css";
export function GangMap({
  size,
  height,
  compact = false,
  overview = false,
  highlight,
  onHighlight,
}: {
  size?: number;
  height?: number;
  compact?: boolean;
  highlight?: number | null;
  onHighlight?: (value: number | null) => void;
  overview?: boolean;
}) {
  const data = useGang((s) => s.data);
  const inside = useGang((s) => s.inside);
  const route = useDriveGuide((s) => (s.gang ? s.points : null));
  const tracking = useGame((s) => s.waypoint === "delivery-target" && !s.guidanceMuted);
  useDeliveryWaypoint(tracking);
  const guide = useMapGuide();
  const [x, , z] = useGame((s) => s.playerPos);
  if (!data) return null;
  const { px, py, project } = gangPlan(data);
  const stop = tracking && inside === data.gang ? deliveryGuide() : null;
  const pin = stop && project(stop.position[0], stop.position[2]);
  // On foot the arrows point straight at the goal; the small map draws that line itself.
  const way =
    !compact && inside === data.gang && guide && !route?.length
      ? [project(x, z), project(guide[0], guide[2])]
      : null;
  const [halteX, , halteZ] = GANG_HALTE_LOCAL;
  return (
    <div
      className={`gang-map ${compact ? "is-compact" : ""} ${overview ? "is-overview" : ""}`}
      style={{ width: size, height }}
      aria-label={gangName(data)}
      data-kampung-map
    >
      {!compact && !overview && (
        <header>
          <strong>{gangName(data)}</strong>
          {data.home.gang === data.gang && (
            <GameButton onClick={() => useGang.setState({ customize: true })}>
              {data.text["customize"]}
            </GameButton>
          )}
          <GameButton onClick={() => leaveGang()}>{data.text["leave"]}</GameButton>
        </header>
      )}
      <div className="gang-map-plan">
        {!compact && (
          <svg
            className="kampung-land"
            viewBox="0 0 900 540"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <g id="kampung-tree">
                <ellipse cy="6" rx="13" ry="12" fill="#153e3d" />
                <circle r="12" fill="#28624e" />
                <circle cx="-2" cy="-3" r="9" fill="#408665" />
                <circle cx="-4" cy="-5" r="5" fill="#539d71" />
              </g>
              <pattern id="kampung-grid" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M0 30V0H30" fill="none" stroke="#fffcf0" strokeOpacity=".18" />
              </pattern>
            </defs>
            <rect width="900" height="540" fill="url(#kampung-grid)" />
            {[0, 1].map((side) => (
              <g key={side} transform={side ? "translate(900 0) scale(-1 1)" : ""}>
                <path d="M0 0H254Q146 49 95 166T104 421Q160 478 265 540H0Z" fill="#91b979" />
                <path
                  d="M32 -20Q140 80 44 206T79 580"
                  stroke="#f4efdd"
                  strokeOpacity=".22"
                  strokeWidth="22"
                  fill="none"
                />
                {Array.from({ length: 25 }, (_, i) => (
                  <use key={i} href="#kampung-tree" x={12 + ((i * 43) % 75)} y={12 + i * 22} />
                ))}
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <use key={i} href="#kampung-tree" x={355} y={i * 90 - 43} />
                ))}
              </g>
            ))}
          </svg>
        )}
        <div className="gang-map-road" />
        {inside === data.gang && route && route.length >= 2 && (
          <svg
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none",
            }}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <polyline
              fill="none"
              stroke="#168478"
              strokeWidth={4}
              vectorEffect="non-scaling-stroke"
              points={route
                .map((p) =>
                  [px(p.x - data.layout.origin[0]), py(p.z - data.layout.origin[2])].join(","),
                )
                .join(" ")}
            />
          </svg>
        )}
        {way && (
          <svg
            className="world-map-way"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
          >
            <polyline points={way.join(" ")} />
            <polyline points={way.join(" ")} />
          </svg>
        )}
        {data.houses.map((house) => {
          const p = housePose(house.number, data.layout);
          const selected = highlight === house.number;
          const Lot = onHighlight ? "button" : "div";
          return (
            <Lot
              key={house.number}
              data-side={p.x < 0 ? "west" : "east"}
              data-selected={selected}
              {...(onHighlight
                ? {
                    type: "button" as const,
                    "aria-pressed": selected,
                    onClick: () => onHighlight(selected ? null : house.number),
                  }
                : {})}
              className={`gang-map-house ${house.mine ? "is-mine" : ""} ${house.warung?.open ? "is-open" : ""}`}
              style={{ left: `${px(p.x)}%`, top: `${py(p.z)}%` }}
              title={house.ownerName ?? data.text["empty"]}
            >
              {!compact && !overview && (
                <svg className="gang-house-roof" viewBox="0 0 86 62" aria-hidden="true">
                  <rect y="7" x="4" width="81" height="54" rx="6" fill="#624638" opacity=".24" />
                  <path d="M2 3H80V55H2Z" fill={house.mine ? "#27bdaa" : "#c56851"} />
                  <path d="M2 3H80L59 27H23Z" fill={house.mine ? "#76efce" : "#f3ad7b"} />
                  <path d="M2 55L23 27H59L80 55Z" fill={house.mine ? "#16887f" : "#9e4a43"} />
                  <path
                    d="M2 3L23 27H59L80 3M2 55L23 27M59 27L80 55"
                    fill="none"
                    stroke="#ffefd3"
                    opacity=".6"
                    strokeWidth="2"
                  />
                  {house.warung?.open && (
                    <path d="M27 53H62" stroke="#fff" strokeWidth="10" strokeDasharray="5 5" />
                  )}
                </svg>
              )}
              {overview ? (
                <span className="world-map-disc" aria-label={house.warung ? "Warung" : "Rumah"}>
                  {house.warung ? <MapPoiIcon kind="store" /> : <House />}
                </span>
              ) : (
                <strong>{house.number}</strong>
              )}
              {!compact && (
                <span>
                  {house.ownerName ?? data.text["empty"]}
                  <small>
                    {house.warung?.open && <Store size={12} />}
                    {house.warung?.name}
                  </small>
                </span>
              )}
            </Lot>
          );
        })}
        {pin && (
          <span
            className="gang-delivery-pin"
            style={{ left: `${pin[0]}%`, top: `${pin[1]}%` }}
            role="img"
            aria-label={stop.hint}
          />
        )}
        {!overview && inside === data.gang && (
          <MapPlayers
            area={data.gang}
            project={(x, z) => {
              const [u, v] = project(x, z);
              return { x: `${u}%`, y: `${v}%` };
            }}
          />
        )}
        {!overview && (
          <span
            className="gang-map-halte"
            style={{ left: `${px(halteX)}%`, top: `${py(halteZ)}%` }}
            title="Halte Kampung"
            aria-label="Halte Kampung"
          >
            {compact ? "H" : <BusFront size={16} />}
          </span>
        )}
        <span className="gang-map-exit">{data.text["gate"]}</span>
        {!overview && (
          <span
            className="gang-map-halte gang-map-benih"
            style={{ left: `${px(STALL[0])}%`, top: `${py(STALL[2])}%` }}
            title="Toko Benih & Panen"
            aria-label="Toko Benih & Panen"
          >
            <Sprout size={compact ? 12 : 16} />
          </span>
        )}
      </div>
    </div>
  );
}
