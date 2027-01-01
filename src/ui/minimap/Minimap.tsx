import { inSeribu, SX } from "@/game/seribu/model";
import { drawSeribu } from "./seribu-layout";
import { drawTouringRoads, tourPoint } from "./touring-roads";
import { nearest, restAreas, tourRegion } from "@/game/touring/model";
import { useCommunity } from "@/game/social/community";
import { inMandalika, MX, MZ, PIER_X } from "@/game/mandalika/model";
import { access, circuit, coastline } from "@/game/mandalika/track";
import { useBromoTrip } from "@/game/bromo/trip";
import { inBromo, landmarks, routes } from "@/game/bromo/model";
import { useMobility } from "@/game/mobility/store";
import { pursuingCar } from "@/game/traffic/police";
import { inAirport } from "@/game/airport/model";
import { drawAirport } from "./airport-layout";
import { drawRoute } from "./draw-route";
import { drawJakartaMap } from "./jakarta-map";
import { FISHING_DECKS } from "@/game/fishing/pier-layout";
import { useGang, useGangMap } from "@/game/gang/store";
import { useIncidents } from "@/game/incidents/store";
import {
  MOUNTAIN_CHECKPOINTS,
  MOUNTAIN_HELIPAD,
  MOUNTAIN_SUMMIT,
  MOUNTAIN_TRAIL,
  isMountainPosition,
} from "@/game/mountain/model";
import { useMountain } from "@/game/mountain/store";
import { PET_DESTINATION } from "@/game/pets/layout";
import { MALL_STOP } from "@/game/mall/layout";
import { HALLS } from "@/game/entertainment/layout";
import { CITY_LAKE, EXPANSION_DESTINATIONS } from "@/game/world/expansion-plan";
import { CIVIC_TERRACES } from "@/game/world/civic-layout";
import { CITY_BEACH_BOUNDS } from "@/game/swimming/model";
import { useClub } from "@/game/club/store";
import { CLUB_UPPER_Y, VENUE_FLOOR, VENUE_DESTINATIONS } from "@/game/club/venue-layout";
import { useLayoutEffect, useRef } from "react";
import { CASHIER_POS, SHELVES, STORE, WAREHOUSE } from "@/game/world/layout";
import { PLACES } from "@/game/world/places";
import {
  BUILDING_LOTS,
  CROSSWALKS,
  DRIVEWAYS,
  GREEN,
  PARKING,
  PEDESTRIAN,
  ROADS,
  SIDEWALKS,
  type Bounds,
} from "@/game/world/outdoor-layout";
import { remoteStates } from "@/net/useWorldChannel";
import { useGame } from "@/state/game-store";
import { GangMinimap } from "./GangMinimap";
import { mapPalette } from "./map-palette";

/**
 * Palette shared by HUD minimap and full map (canvas cannot read CSS tokens).
 * Compact mode only simplifies geometry — colors stay identical to the full map.
 */
const MAP_STOPS = [
  ...SHELVES,
  ...VENUE_DESTINATIONS,
  PET_DESTINATION,
  MALL_STOP,
  ...HALLS,
  ...EXPANSION_DESTINATIONS,
];
const STORE_CENTER = {
  x: (STORE.minX + STORE.maxX) / 2,
  z: (STORE.minZ + STORE.maxZ) / 2,
};
const WAREHOUSE_CENTER = {
  x: (WAREHOUSE.minX + WAREHOUSE.maxX) / 2,
  z: (WAREHOUSE.minZ + WAREHOUSE.maxZ) / 2,
};

type LandmarkKind = "store" | "warehouse" | "partner" | "cashier";
type LabelBox = { x: number; y: number; width: number; height: number };
type MapLabel = { x: number; y: number; text: string; color: string };

/** Screen-sized symbols remain legible while the world geometry keeps its meter scale. */
function landmark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  kind: LandmarkKind,
) {
  ctx.save();
  ctx.fillStyle = "#fffdf3";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = "#42533b29";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.stroke();
  ctx.translate(x, y);
  ctx.scale(radius / 11, radius / 11);
  ctx.lineWidth = 1.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  if (kind === "warehouse") {
    ctx.moveTo(-6, -2);
    ctx.lineTo(0, -6);
    ctx.lineTo(6, -2);
    ctx.lineTo(6, 5);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.rect(-3, 0, 6, 5);
    ctx.moveTo(-3, 2.5);
    ctx.lineTo(3, 2.5);
  } else if (kind === "cashier") {
    ctx.rect(-5, -1, 10, 6);
    ctx.rect(-3, -6, 6, 4);
    ctx.moveTo(-2, 2);
    ctx.lineTo(2, 2);
  } else {
    ctx.rect(-5, -1, 10, 6);
    ctx.moveTo(-6, -1);
    ctx.lineTo(-4.5, -5);
    ctx.lineTo(4.5, -5);
    ctx.lineTo(6, -1);
    ctx.closePath();
    if (kind === "store") {
      ctx.moveTo(-2, -5);
      ctx.lineTo(-2, -1);
      ctx.moveTo(2, -5);
      ctx.lineTo(2, -1);
    }
    ctx.rect(-1.5, 1, 3, 4);
  }
  ctx.stroke();
  ctx.restore();
}

function drawLabels(
  ctx: CanvasRenderingContext2D,
  items: MapLabel[],
  width: number,
  height: number,
) {
  const occupied: LabelBox[] = items.map(({ x, y }) => ({
    x: x - 13,
    y: y - 13,
    width: 26,
    height: 26,
  }));
  ctx.save();
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  const overlaps = (a: LabelBox, b: LabelBox) =>
    a.x < b.x + b.width + 4 &&
    a.x + a.width + 4 > b.x &&
    a.y < b.y + b.height + 4 &&
    a.y + a.height + 4 > b.y;
  for (const item of items) {
    const words = item.text.split(" ");
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > 148) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    const labelWidth = Math.max(...lines.map((text) => ctx.measureText(text).width)) + 16;
    const labelHeight = lines.length * 14 + 8;
    const candidates = [
      { x: item.x - labelWidth / 2, y: item.y + 17 },
      { x: item.x - labelWidth / 2, y: item.y - 17 - labelHeight },
      ...[0, -28, 28, -56, 56, -84, 84].flatMap((dy) => [
        { x: item.x + 19, y: item.y - labelHeight / 2 + dy },
        { x: item.x - labelWidth - 19, y: item.y - labelHeight / 2 + dy },
      ]),
    ];
    const box = candidates
      .map((position) => ({ ...position, width: labelWidth, height: labelHeight }))
      .find(
        (candidate) =>
          candidate.x >= 8 &&
          candidate.y >= 8 &&
          candidate.x + candidate.width <= width - 8 &&
          candidate.y + candidate.height <= height - 8 &&
          !occupied.some((other) => overlaps(candidate, other)),
      );
    if (!box) continue;
    occupied.push(box);
    ctx.strokeStyle = `${item.color}80`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(item.x, item.y);
    ctx.lineTo(
      Math.max(box.x, Math.min(box.x + box.width, item.x)),
      Math.max(box.y, Math.min(box.y + box.height, item.y)),
    );
    ctx.stroke();
    ctx.fillStyle = "#fffdf2ed";
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, 4);
    ctx.fill();
    ctx.fillStyle = "#435446";
    lines.forEach((text, i) => ctx.fillText(text, box.x + 8, box.y + 11 + i * 14));
  }
  ctx.restore();
}

interface Props {
  /** Lebar canvas dalam px CSS. */
  size: number;
  /** Tinggi canvas; default tetap persegi untuk minimap HUD. */
  height?: number;
  /** Rentang dunia (meter) pada sisi canvas yang lebih pendek. */
  range: number;
  /** Ikuti posisi pemain atau tampilkan seluruh area. */
  follow?: boolean;
  round?: boolean;
  detailed?: boolean;
  labels?: boolean;
  terrainOnly?: boolean;
  centerX?: number;
  centerZ?: number;
  /** Tampilkan Kota secara eksplisit meski pemain sedang berada di Kampung. */
  forceCity?: boolean;
  navigation?: boolean;
}

/** Minimap 2D dengan POI: rak, kasir, gudang, mitra, pemain lain. */
export function Minimap(props: Props) {
  return useGangMap() && !props.forceCity ? (
    <GangMinimap
      navigation={!!props.navigation}
      size={props.size}
      height={props.height}
      range={props.range}
      follow={props.follow}
      round={props.round}
      centerX={props.centerX}
      centerZ={props.centerZ}
    />
  ) : (
    <CityMinimap {...props} />
  );
}
function CityMinimap({
  size,
  height = size,
  range,
  follow = true,
  round = false,
  detailed = false,
  labels = false,
  terrainOnly = false,
  navigation = false,
  centerX = 0,
  centerZ,
}: Props) {
  const MAP = mapPalette(navigation);
  const canvas = useRef<HTMLCanvasElement>(null);

  const cache = useRef<HTMLCanvasElement | null>(null);
  useLayoutEffect(() => {
    let raf = 0;
    let last = -Infinity;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || size <= 0 || height <= 0 || range <= 0) return;
    const widthPx = Math.round(size * dpr),
      heightPx = Math.round(height * dpr);
    if (c.width !== widthPx) c.width = widthPx;
    if (c.height !== heightPx) c.height = heightPx;
    // A fixed overview reuses its terrain and labels; only live markers redraw at 15fps.
    const terrain =
      detailed && !follow ? (cache.current ??= document.createElement("canvas")) : null;
    if (terrain) {
      if (terrain.width !== widthPx) terrain.width = widthPx;
      if (terrain.height !== heightPx) terrain.height = heightPx;
    }
    const terrainContext = terrain?.getContext("2d");
    let terrainReady = false;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 66) return; // ~15 fps cukup untuk peta
      last = t;
      const { playerPos, playerYaw, waypoint } = useGame.getState();
      const venue = useClub.getState().inside && !useClub.getState().outdoor;
      const cx = follow ? playerPos[0] : centerX;
      const cz = follow ? playerPos[2] : (centerZ ?? (venue ? 0 : 8));
      const k = Math.min(size, height) / (venue && !terrainOnly ? Math.min(range, 32) : range);
      const X = (x: number) => (x - cx) * k + size / 2;
      const Y = (z: number) => (z - cz) * k + height / 2;
      const mountain = !venue && isMountainPosition(cx, cz);
      const rect = (minX: number, minZ: number, maxX: number, maxZ: number) =>
        [X(minX), Y(minZ), (maxX - minX) * k, (maxZ - minZ) * k] as const;

      const coast = (target: CanvasRenderingContext2D) => {
        target.fillStyle = MAP.water;
        target.fillRect(0, 0, size, height);
        const beach = CITY_BEACH_BOUNDS;
        target.fillStyle = MAP.sand;
        target.fillRect(...rect(beach.minX, beach.minZ, beach.maxX, beach.maxZ));
        drawJakartaMap(target, cx, cz, size, height, k, { detailed, navigation });
        target.fillStyle = MAP.pedestrian;
        for (const { bounds: terrace } of CIVIC_TERRACES)
          target.fillRect(...rect(terrace.minX, terrace.minZ, terrace.maxX, terrace.maxZ));
        target.fillStyle = "#b8875b";
        for (const d of FISHING_DECKS)
          target.fillRect(
            ...rect(d.x - d.width / 2, d.z - d.depth / 2, d.x + d.width / 2, d.z + d.depth / 2),
          );
        target.fillStyle = MAP.water;
        for (const lake of [CITY_LAKE]) {
          target.beginPath();
          target.ellipse(X(lake.x), Y(lake.z), lake.rx * k, lake.rz * k, 0, 0, Math.PI * 2);
          target.fill();
        }
      };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bromo = inBromo(cx, cz);
      const [tx, tz] = tourPoint(cx, cz);
      const touring = tourRegion(tx, tz);
      const seribu = inSeribu(cx, cz);
      const mandalika = inMandalika(cx, cz);
      const airport = inAirport(cx, cz);
      if (seribu) {
        ctx.fillStyle = "#89dcd4";
        ctx.fillRect(0, 0, size, height);
        ctx.save();
        ctx.translate(X(SX), Y(0));
        ctx.scale(k, k);
        drawSeribu(ctx);
        ctx.restore();
      } else if (airport) {
        ctx.save();
        ctx.translate(X(0), Y(0));
        ctx.scale(k, k);
        drawAirport(ctx);
        ctx.restore();
      } else if (mandalika) {
        ctx.fillStyle = MAP.water;
        ctx.fillRect(0, 0, size, height);
        ctx.fillStyle = "#a5c77c";
        for (const ring of coastline) {
          ctx.beginPath();
          for (const [x, z] of ring) ctx.lineTo(X(MX + x!), Y(MZ + z!));
          ctx.fill();
        }
        ctx.fillStyle = MAP.sand;
        ctx.fillRect(...rect(MX - 275, MZ - 72, MX + 275, MZ - 8));
        ctx.fillRect(...rect(MX + PIER_X - 4, MZ + 140, MX + PIER_X + 4, MZ + 201));
        ctx.beginPath();
        for (const { x, z } of access) ctx.lineTo(X(MX + x), Y(MZ + z));
        ctx.strokeStyle = MAP.sand;
        ctx.lineWidth = 12 * k;
        ctx.stroke();
        ctx.beginPath();
        for (const { x, z } of circuit) ctx.lineTo(X(MX + x), Y(MZ + z));
        ctx.strokeStyle = "#fff5df";
        ctx.lineWidth = 21 * k;
        ctx.stroke();
        ctx.strokeStyle = "#425067";
        ctx.lineWidth = 15 * k;
        ctx.stroke();
        ctx.fillStyle = "#ea3043";
        ctx.fillRect(...rect(MX + 88, MZ - 9, MX + 92, MZ + 9));
      } else if (touring) {
        const party = useCommunity.getState().inbox.touring;
        ctx.fillStyle = "#9db992";
        ctx.fillRect(0, 0, size, height);
        ctx.save();
        ctx.translate(X(cx - tx), Y(cz - tz));
        ctx.scale(k, k);
        drawTouringRoads(ctx, k, nearest(tx, tz)?.segment.route, party?.branch);
        ctx.restore();
        for (const stop of restAreas) {
          ctx.fillStyle = stop.id === party?.meeting ? "#dc513c" : "#153746";
          ctx.fillRect(X(stop.spawn[0] + cx - tx) - 4, Y(stop.spawn[2] + cz - tz) - 4, 8, 8);
        }
      } else if (bromo) {
        ctx.fillStyle = cz < -2500 ? "#c3ab8e" : "#94b477";
        ctx.fillRect(0, 0, size, height);
        for (const [id, path] of Object.entries(routes)) {
          ctx.beginPath();
          let active = false;
          for (const [x, z] of path) {
            if (Math.abs(x - cx) > range + 20 || Math.abs(z - cz) > range + 20) {
              active = false;
              continue;
            }
            if (active) ctx.lineTo(X(x), Y(z));
            else ctx.moveTo(X(x), Y(z));
            active = true;
          }
          ctx.strokeStyle = id === "walk" ? "#8f6751" : id === "sand" ? "#fff1bf" : "#fffaf2";
          ctx.lineWidth = Math.max(3, (id === "walk" ? 3 : 11) * k);
          ctx.stroke();
        }
        ctx.fillStyle = "#74472a";
        for (const [, x, z] of landmarks) ctx.fillRect(X(x) - 3, Y(z) - 3, 6, 6);
        ctx.fillStyle = "#e76218";
        for (const v of useMobility.getState().vehicles ?? [])
          if (v.id === useBromoTrip.getState().vehicleId)
            ctx.fillRect(X(v.pose.x) - 4, Y(v.pose.z) - 4, 8, 8);
      } else if (mountain) {
        ctx.fillStyle = "#93ae76";
        ctx.fillRect(0, 0, size, height);
        // Topographic contours and paths use the same coordinates as the 3D trail.
        for (let ring = 0; ring < 5; ring++) {
          ctx.beginPath();
          ctx.ellipse(X(360), Y(-14), (60 - ring * 9) * k, (86 - ring * 12) * k, 0, 0, Math.PI * 2);
          ctx.strokeStyle = "#6b905e";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.beginPath();
        for (const [i, p] of MOUNTAIN_TRAIL.entries()) {
          if (i === 0) ctx.moveTo(X(p[0]), Y(p[2]));
          else ctx.lineTo(X(p[0]), Y(p[2]));
        }
        ctx.lineWidth = Math.max(3, 4.8 * k);
        ctx.strokeStyle = "#f6e3b1";
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.stroke();
        const cp = useMountain.getState().checkpoint;
        for (const stop of [
          { id: 0, position: MOUNTAIN_HELIPAD.position },
          ...MOUNTAIN_CHECKPOINTS,
          { id: 5, position: MOUNTAIN_SUMMIT.position },
        ]) {
          const x = X(stop.position[0]),
            y = Y(stop.position[2]);
          ctx.beginPath();
          ctx.arc(x, y, detailed ? 8 : 4, 0, Math.PI * 2);
          ctx.fillStyle = stop.id > 0 && stop.id <= cp ? "#416c49" : "#fff6dd";
          ctx.fill();
          ctx.strokeStyle = "#53724c";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          if (detailed) {
            ctx.font = "800 10px sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = stop.id > 0 && stop.id <= cp ? "#fff9ec" : "#4d5a3c";
            ctx.fillText(stop.id === 0 ? "H" : stop.id === 5 ? "P" : String(stop.id), x, y + 3.5);
          }
        }
      } else if (venue) {
        ctx.fillStyle = "#151b2d";
        ctx.fillRect(0, 0, size, height);
        const upstairs = playerPos[1] > VENUE_FLOOR + CLUB_UPPER_Y - 0.45;
        ctx.fillStyle = "#4c4966";
        ctx.fillRect(...rect(-15.75, -17.7, 15.75, 20.15));
        ctx.fillStyle = upstairs ? "#262843" : "#363652";
        ctx.fillRect(...rect(-10.8, -11, 10.8, 11));
        ctx.fillStyle = upstairs ? "#51426b" : "#915ba1";
        ctx.fillRect(...rect(-5, -1.92, 5, 5.28));
        ctx.fillStyle = "#795f91";
        ctx.fillRect(...rect(-4.3, -9.5, 4.3, -4.3));
        ctx.fillStyle = "#6be5ef";
        for (const side of [-1, 1]) {
          for (let step = 0; step < 4; step++) {
            const z = -16 + step * 1.25;
            ctx.fillRect(...rect(side * 13.2 - 1.65, z, side * 13.2 + 1.65, z + 0.6));
            if (!upstairs) {
              const x = side * (8 + step * 0.8);
              ctx.fillRect(...rect(x - 0.21, 8.25, x + 0.21, 10.65));
            }
          }
        }
        ctx.fillStyle = "#fff1cf";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("DJ", X(0), Y(-6.6));
        ctx.fillText(upstairs ? "BALKON" : "EXIT", X(0), Y(9.5));
        ctx.fillStyle = "#ffc68a";
        ctx.fillText("BAR", X(upstairs ? 0 : 3.5), Y(17));
      } else if (detailed) {
        const background = terrainContext ?? ctx;
        if (!terrainReady || !terrainContext) {
          background.setTransform(dpr, 0, 0, dpr, 0, 0);
          coast(background);
          const fillZones = (zones: readonly Bounds[], color: string) => {
            background.fillStyle = color;
            for (const zone of zones)
              background.fillRect(...rect(zone.minX, zone.minZ, zone.maxX, zone.maxZ));
          };
          fillZones(GREEN, MAP.green);
          fillZones(SIDEWALKS, MAP.walk);
          fillZones(ROADS, MAP.road);
          fillZones(DRIVEWAYS, MAP.driveway);
          fillZones(PARKING, MAP.parking);
          fillZones(PEDESTRIAN, MAP.pedestrian);
          fillZones(CROSSWALKS, MAP.crosswalk);
          if (terrainOnly && k >= 1.5) {
            background.save();
            background.fillStyle = MAP.roadLabel;
            background.textAlign = "center";
            background.textBaseline = "middle";
            background.font = "600 11px sans-serif";
            background.fillText("Jl. Utama", X(-48), Y(20), 28 * k);
            background.translate(X(-30), Y(47));
            background.rotate(-Math.PI / 2);
            background.fillText("Jl. Kampung", 0, 0, 36 * k);
            background.restore();
          }

          for (const lot of BUILDING_LOTS) {
            if (lot.id === "toko-cung") continue;
            background.save();
            background.translate(X(lot.x), Y(lot.z));
            background.rotate(lot.rotation);
            const w = lot.width * k;
            const h = lot.depth * k;
            background.fillStyle = "#879b7133";
            background.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
            background.fillStyle = MAP.store;
            background.strokeStyle = MAP.storeLine;
            background.lineWidth = 1;
            background.fillRect(-w / 2, -h / 2, w, h);
            background.strokeRect(-w / 2, -h / 2, w, h);
            background.strokeStyle = "#a0bed61f";
            background.beginPath();
            background.moveTo(-w / 2 + 2, 0);
            background.lineTo(w / 2 - 2, 0);
            background.stroke();
            background.restore();
          }
          fillZones([WAREHOUSE], MAP.warehouse);
          fillZones([STORE], MAP.store);
          background.lineWidth = 1.5;
          background.strokeStyle = MAP.storeLine;
          for (const bounds of [STORE, WAREHOUSE])
            background.strokeRect(...rect(bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ));

          const mapLabels: MapLabel[] = [
            {
              x: X(STORE_CENTER.x),
              y: Y(STORE_CENTER.z),
              text: "Toko Cung",
              color: MAP.storeMarker,
            },
            {
              x: X(WAREHOUSE_CENTER.x),
              y: Y(WAREHOUSE_CENTER.z),
              text: "Gudang",
              color: MAP.warehouseMarker,
            },
            ...PLACES.map((place) => ({
              x: X(place.c[0]),
              y: Y(place.c[1]),
              text: place.name,
              color: MAP.place,
            })),
          ];
          if (!terrainOnly) {
            const gang = useGang.getState().data;
            if (gang) {
              landmark(
                background,
                X(gang.layout.gate.x),
                Y(gang.layout.gate.z),
                11,
                MAP.place,
                "partner",
              );
              mapLabels.push({
                x: X(gang.layout.gate.x),
                y: Y(gang.layout.gate.z),
                text: gang.text["gate"]!,
                color: MAP.place,
              });
            }
            if (labels) drawLabels(background, mapLabels, size, height);
            for (const place of PLACES)
              landmark(background, X(place.c[0]), Y(place.c[1]), 11, MAP.place, "partner");
            landmark(
              background,
              X(WAREHOUSE_CENTER.x),
              Y(WAREHOUSE_CENTER.z),
              11,
              MAP.warehouseMarker,
              "warehouse",
            );
            landmark(
              background,
              X(STORE_CENTER.x),
              Y(STORE_CENTER.z),
              11,
              MAP.storeMarker,
              "store",
            );
            landmark(background, X(CASHIER_POS[0]), Y(CASHIER_POS[2]), 7, MAP.cashier, "cashier");
          }
          terrainReady = true;
        }
        if (terrain && terrainContext) ctx.drawImage(terrain, 0, 0, size, height);
      } else {
        coast(ctx);

        ctx.fillStyle = MAP.road;
        for (const road of ROADS) ctx.fillRect(...rect(road.minX, road.minZ, road.maxX, road.maxZ));
        ctx.fillStyle = MAP.walk;
        for (const walk of SIDEWALKS)
          ctx.fillRect(...rect(walk.minX, walk.minZ, walk.maxX, walk.maxZ));
        ctx.fillStyle = MAP.parking;
        for (const parking of PARKING)
          ctx.fillRect(...rect(parking.minX, parking.minZ, parking.maxX, parking.maxZ));
        ctx.fillStyle = MAP.crosswalk;
        for (const cross of CROSSWALKS)
          ctx.fillRect(...rect(cross.minX, cross.minZ, cross.maxX, cross.maxZ));

        ctx.fillStyle = MAP.warehouse;
        ctx.fillRect(...rect(WAREHOUSE.minX, WAREHOUSE.minZ, WAREHOUSE.maxX, WAREHOUSE.maxZ));
        ctx.fillStyle = MAP.store;
        ctx.fillRect(...rect(STORE.minX, STORE.minZ, STORE.maxX, STORE.maxZ));
        ctx.strokeStyle = MAP.storeLine;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(...rect(STORE.minX, STORE.minZ, STORE.maxX, STORE.maxZ));

        for (const p of PLACES) {
          ctx.fillStyle = MAP.place;
          ctx.fillRect(X(p.c[0]) - 3 * k, Y(p.c[1]) - 3 * k, 6 * k, 6 * k);
        }
      }
      if (
        !airport &&
        !seribu &&
        !mandalika &&
        !bromo &&
        !touring &&
        !venue &&
        !mountain &&
        (navigation || terrainOnly)
      )
        drawRoute(ctx, X, Y);
      const patrol = (navigation || terrainOnly) && pursuingCar();
      if (patrol && !venue && !mountain) {
        ctx.save();
        ctx.translate(X(patrol.x), Y(patrol.z));
        ctx.fillStyle = "#1865da";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(5, -4);
        ctx.quadraticCurveTo(5, 3, 0, 6);
        ctx.quadraticCurveTo(-5, 3, -5, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.fillRect(-3, -1, 6, 2);
        ctx.restore();
      }
      if (terrainOnly) return;
      const incident = useIncidents.getState().visible;
      if (incident && !venue && !mountain) {
        ctx.save();
        ctx.fillStyle = "#dc513c";
        ctx.strokeStyle = "#fffdf3";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(X(incident.at[0]), Y(incident.at[2]), 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fffdf3";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", X(incident.at[0]), Y(incident.at[2]) + 4);
        ctx.restore();
      }
      for (const s of venue || mountain ? [] : MAP_STOPS) {
        const selected = waypoint === s.id;
        const x = X(s.position[0]);
        const y = Y(s.position[2]);
        if (x < -10 || y < -10 || x > size + 10 || y > height + 10) continue;
        ctx.fillStyle = selected ? MAP.waypoint : MAP.shelf;
        ctx.beginPath();
        ctx.arc(x, y, selected ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
        if (detailed) {
          ctx.strokeStyle = "#fffdf4";
          ctx.lineWidth = 1;
          ctx.stroke();
          if (selected) {
            ctx.strokeStyle = MAP.waypoint;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x, y, 9, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      if (!detailed && !venue && !mountain) {
        ctx.fillStyle = MAP.cashier;
        ctx.beginPath();
        ctx.arc(X(CASHIER_POS[0]), Y(CASHIER_POS[2]), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = MAP.remote;
      for (const r of remoteStates.values()) {
        if (r.y < -5 !== venue || isMountainPosition(r.x, r.z) !== mountain) continue;
        ctx.beginPath();
        ctx.arc(X(r.x), Y(r.z), detailed ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
        if (detailed) {
          ctx.strokeStyle = "#fffdf3";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Pemain: panah arah
      ctx.save();
      ctx.translate(X(playerPos[0]), Y(playerPos[2]));
      if (detailed) {
        ctx.fillStyle = "#4e88b12b";
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffffaa";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.scale(1.3, 1.3);
      }
      ctx.rotate(-playerYaw + Math.PI);
      ctx.fillStyle = MAP.player;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    };
    // Paint the new projection in the same frame as its DOM pins. Never expose a cleared canvas.
    if (detailed && !follow) draw(performance.now());
    else raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [
    size,
    height,
    range,
    follow,
    detailed,
    labels,
    terrainOnly,
    centerX,
    centerZ,
    MAP,
    navigation,
  ]);

  return (
    <canvas
      ref={canvas}
      style={{ width: size, height, display: detailed ? "block" : undefined }}
      className={detailed ? undefined : round ? "rounded-full" : "rounded-xl"}
      aria-label="Peta lokasi pemain"
    />
  );
}
