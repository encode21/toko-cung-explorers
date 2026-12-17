import type { MapIconKind } from "@/game/navigation/map-destinations";

/** Solid pictograms shared by map pins, the location list and the detail card. */
export function MapPoiIcon({ kind }: { kind: MapIconKind | "player" | "direction" }) {
  const paths = {
    store:
      "M4 3h24l3 9c0 3-4 5-7 2-2 3-6 3-8 0-2 3-6 3-8 0-3 3-7 1-7-2zm0 14h9v11H4zm15 0h9v11h-9z",
    warehouse: "M2 13 16 3l14 10v3h-3v13h-5V16H10v13H5V16H2zm10 6h8v3h-8zm0 5h8v5h-8z",
    truck:
      "M2 6h18v15H2zm20 5h5l4 6v6h-9zm2 3v4h4l-2-4zM9 23a4 4 0 1 1-8 0 4 4 0 0 1 8 0m20 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
    music: "M13 5 29 2v21a5 5 0 1 1-4-5V9l-8 2v15a5 5 0 1 1-4-5z",
    basket: "M8 12 13 3l3 2-4 7h8l-4-7 3-2 5 9h6l-4 16H6L2 12zm2 5 1 7h3l-1-7zm9 0-1 7h3l1-7z",
    cashier:
      "M8 2h16v11H8zm3 3v4h10V5zM5 15h22l3 13H2zm7 8v2h8v-2zm-3-6v3h3v-3zm6 0v3h3v-3zm6 0v3h3v-3z",
    helipad:
      "M16 2a14 14 0 1 1 0 28 14 14 0 0 1 0-28m0 4a10 10 0 1 0 0 20 10 10 0 0 0 0-20M9 9h4v5h6V9h4v14h-4v-5h-6v5H9z",
    market:
      "M4 3h24l3 9v3c-1 2-3 3-5 3s-4-1-5-3c-1 2-3 3-5 3s-4-1-5-3c-1 2-3 3-5 3s-4-1-5-3v-3zm1 17h22v10H5zm4 3v7h5v-7zm9 0v3h6v-3z",
    workshop: "M29 8a9 9 0 0 1-11 11L8 29a4 4 0 0 1-6-6l11-10A9 9 0 0 1 24 2l-6 6 6 6z",
    basketball:
      "M15 2a14 14 0 0 0-8 3q4 4 4 10h4zM7 27a14 14 0 0 0 8 3V17h-4q0 6-4 10M5.5 6.5Q9 10 9 15H2a14 14 0 0 1 3.5-8.5M2 17h7q0 5-3.5 8.5A14 14 0 0 1 2 17M17 2a14 14 0 0 1 8 3q-4 4-4 10h-4zM25 27a14 14 0 0 1-8 3V17h4q0 6 4 10M26.5 6.5Q23 10 23 15h7a14 14 0 0 0-3.5-8.5M30 17h-7q0 5 3.5 8.5A14 14 0 0 0 30 17",
    racket:
      "M3 26l8-8C5 9 18-2 26 4S25 23 15 21L7 30z M15 16c5 5 14-5 9-9S9 11 15 16 M28 23a4 4 0 1 0 0 8 4 4 0 1 0 0-8",
    stadium:
      "M1 12a15 7 0 1 1 30 0 15 7 0 1 1-30 0m5 0a10 3 0 1 0 20 0 10 3 0 1 0-20 0M2 18q14 8 28 0l-3 8q-11 6-22 0z",
    mosque:
      "M2 12 5 4l3 8v2H7v15H3V14H2zm8 6c-1-6 6-7 9-14 3 7 10 8 9 14zm0 2h19v9h-7v-4a3 3 0 0 0-6 0v4h-6z",
    cathedral:
      "M2 13 5 1l3 12v16H2zm22 0 3-12 3 12v16h-6zM15 5h2v2h3v2h-3v3l6 5v12h-5v-5a2 2 0 0 0-4 0v5H9V17l6-5V9h-3V7h3zm1 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4",
    monas: "M16 1q6 7-1 7-4-2 1-7M11 9h10v3h-3l1 12h7l3 5H3l3-5h7l1-12h-3z",
    gate: "M1 6h30v5h-2v18h-6V18a7 7 0 0 0-14 0v11H3V11H1zM5 2h22v3H5z",
    bus: "M5 6Q5 2 16 2T27 6V25H25V29H21V25H11V29H7V25H5ZM9 7V16H23V7ZM8 19V22H12V19ZM20 19V22H24V19Z",
    mrt: "M5 7q0-5 11-5t11 5v14q0 4-5 4l5 5h-5l-3-4h-6l-3 4H5l5-5q-5 0-5-4zm4 0v8h14V7zm0 13a2 2 0 1 0 4 0 2 2 0 1 0-4 0m10 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
    plaza: "M15 2h3v5h8l-3 4h-5v2l11 6v3H3v-3l12-6zM7 24h4v6H7zm7 0h4v6h-4zm7 0h4v6h-4z",
    park: "M10 2c5 0 9 4 9 9 0 4-2 7-6 8v4h5v3h-5v4H9v-4H4v-3h5v-4c-4-1-7-4-7-8 0-5 3-9 8-9m12 13h8v4h-8zm1 6h6v3h-6z",
    parking:
      "M6 7h20l4 10v10h-4v-3H6v3H2V17zm3 3-2 7h18l-2-7zM9 19a2 2 0 1 1 0 4 2 2 0 0 1 0-4m14 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4",
    fishing:
      "M3 16c5-6 11-9 18-6l7-5v7l4 4-4 4v7l-7-5c-7 3-13 0-18-6m11-3a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
    beach:
      "M3 16C5 8 11 3 19 3c6 0 10 4 11 10l-11 3v10h5v3H9v-3h6V16zM3 27c4-3 8-3 12 0 4-3 8-3 14 0v3H3z",
    quest: "M12 3h8l-1 17h-6zm8 23a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
    player: "M23 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M5 30v-5a11 11 0 0 1 22 0v5z",
    direction: "M29 3 19 29l-5-11-11-5z",
  };
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path d={paths[kind]} fillRule="evenodd" />
    </svg>
  );
}
