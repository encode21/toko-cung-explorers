import { useId } from "react";
import { awningStripe, FLOOR_TILES, WALL_COLOR, type WarungDecorItem } from "@/game/warung/decor";
import { LEVEL_LOOK } from "@/game/warung/model";

/** Wall section with a recessed shop window. The cut edge gives pale paints a readable silhouette. */
function WallSample({ id, color }: { id: string; color: string }) {
  const mortar = `wall-mortar-${useId()}`;
  return (
    <>
      <defs>
        <pattern id={mortar} patternUnits="userSpaceOnUse" width="22" height="16">
          <path d="M0 0h22M0 8h22M6 0v8m11 0v8" fill="none" stroke="#e4bda0" strokeWidth="1.35" />
        </pattern>
      </defs>
      <path d="m15 26 19-10 71 16-19 10Z" fill={color} />
      <path d="m15 26 19-10 71 16-19 10Z" fill="white" opacity=".33" />
      <path d="m86 42 19-10v48L86 90Z" fill={color} />
      <path d="m86 42 19-10v48L86 90Z" fill="#503e37" opacity=".28" />
      <g transform="matrix(1 .225 0 1 15 26)">
        <rect width="71" height="48" fill={color} />
        {id === "wall-bata" && <rect width="71" height="48" fill={`url(#${mortar})`} />}
        <path d="M0 0h71" fill="none" stroke="#fff9ec" opacity=".65" strokeWidth="1.4" />
        <path d="M0 41h71v7H0z" fill="#685d4d" opacity=".22" />
        <rect x="34" y="9" width="27" height="24" rx="1" fill="#6d5746" />
        <path d="M36 11h23v19H36z" fill="#658188" />
        <path d="m37 21 6-9h7l-12 16h-1zm11 8 10-14v6l-6 8z" fill="#b1ccca" opacity=".53" />
        <path d="M47.5 11v20" stroke="#e7d6b8" strokeWidth="2" />
        <path d="M31 31h32l-3 3H28z" fill="#f5e4c8" />
        <path d="M28 34h32v2H28z" fill="#ab947b" />
      </g>
    </>
  );
}

/** Twelve fabric panels follow the pitch and valance of the live canopy. */
function AwningSample({
  id,
  levelColor,
  level,
}: {
  id: string;
  levelColor: string;
  level: number;
}) {
  return (
    <>
      <g transform="matrix(1 .21 0 1 31 16)">
        <path d="M0 0h72v50H0z" fill="#e4cfaa" />
        <path d="M72 0l4-2v49l-4 3z" fill="#baa58a" />
        <path d="M7 22h56v24H7z" fill="#5f746e" />
        <path d="M28 21v26m15-26v26" stroke="#cfb797" strokeWidth="3" />
        <path d="M4 46h62v4H4z" fill="#b89168" />
        <path d="M4 21h63v11L4 40z" fill="#40382f" opacity=".24" />
        <path d="M0 6h72" stroke="#695d4d" strokeWidth="2.5" />
      </g>
      <path d="m103 37.12-19.14 25.08v5.5L103 46Z" fill="#766d59" />
      <g transform="matrix(1 .21 -.58 .76 31 22)">
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={i * 6} width="6.12" height="33" fill={awningStripe(id, levelColor, i)} />
        ))}
        <path d="M0 1h72" stroke="white" opacity=".47" strokeWidth="2.2" />
        <path d="M0 31h72" stroke="white" opacity=".35" strokeWidth="1.6" />
      </g>
      <g transform="matrix(1 .21 0 1 11.86 47.08)">
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            transform={`translate(${i * 6})`}
            d={level <= 2 ? "M0 0h6.1v4.5q-3 3.6-6.1 0Z" : "M0 0h6.1v5.5H0Z"}
            fill={awningStripe(id, levelColor, i)}
          />
        ))}
        <path d="M0 0h72v4H0z" fill="#493827" opacity=".13" />
      </g>
    </>
  );
}

/** A sample slab shows the paving surface and its edge at the same scale for all finishes. */
function FloorSample({ id }: { id: string }) {
  const material = `${id}-surface-${useId()}`;
  const [a, b] = FLOOR_TILES[id] ?? FLOOR_TILES["floor-kotak"]!;
  const wood = id === "floor-kayu";
  return (
    <>
      <defs>
        <pattern
          id={material}
          patternUnits="userSpaceOnUse"
          width={wood ? 46 : 24}
          height={wood ? 20 : 24}
        >
          {wood ? (
            <>
              <rect width="46" height="20" fill={a} />
              <rect y="10" width="46" height="10" fill={b} />
              <path d="M0 0h46M0 10h46M11 0v10m23 0v10" stroke="#825d40" strokeWidth="1.3" />
              <path
                d="M17 5q6-1.8 11 0t9 0M6 16q5-2 10-.5t11 .2"
                stroke="#996d46"
                strokeWidth="1.05"
                fill="none"
              />
            </>
          ) : (
            <>
              <rect width="24" height="24" fill={a} />
              <path d="M0 0h12v12H0zm12 12h12v12H12z" fill={b} />
              <path
                d="M0 0h24M0 12h24M0 0v24m12-24v24"
                stroke="#8d8578"
                strokeWidth=".9"
                opacity=".73"
              />
              {id === "floor-teraso" && (
                <g fill="#958d81">
                  <path d="m2 4 3-1 .5 2-3 .7zm14 4 2.8-1.4 1.4 2-3.3.7zm-9 8 1-2 2 1.7-1 1.5zm10 5 1-2 3 1.3-2 1.3z" />
                  <path d="m8 7 1.8-.9 1.1 2-2.3.4zm6 9 2.4-.6-.6 1.6-2 .7z" fill="#b7957d" />
                </g>
              )}
            </>
          )}
        </pattern>
      </defs>
      <path d="m12 53 48 22.4 48-32v7l-48 32L12 60Z" fill={wood ? "#8a6246" : "#aaa090"} />
      <path d="m60 75.4 48-32v7l-48 32z" fill="#54483d" opacity=".27" />
      <g transform="matrix(.75 .35 -.75 .5 60 21)">
        <rect width="64" height="64" fill={`url(#${material})`} />
        <path d="M0 64h64V0" stroke="#fff4e0" strokeWidth="1.25" opacity=".7" fill="none" />
      </g>
    </>
  );
}

export function DecorMaterialArt({
  item,
  level,
  baseWall,
}: {
  item: WarungDecorItem;
  level: number;
  baseWall?: string | undefined;
}) {
  const look = LEVEL_LOOK[Math.min(Math.max(level, 1), LEVEL_LOOK.length) - 1]!;
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true" focusable="false">
      {item.slot === "wall" ? (
        <WallSample id={item.id} color={WALL_COLOR[item.id] ?? baseWall ?? look.wall} />
      ) : item.slot === "awning" ? (
        <AwningSample id={item.id} levelColor={look.awning} level={level} />
      ) : (
        <FloorSample id={item.id} />
      )}
    </svg>
  );
}
