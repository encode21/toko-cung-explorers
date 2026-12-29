import { useState } from "react";
import { Check, Flag, Mountain, Navigation, Ship } from "lucide-react";
import { MapPoiIcon } from "./MapPoiIcon";
import { RegionMap } from "./RegionMap";
import { useMountain } from "@/game/mountain/store";
import {
  MOUNTAIN_BOUNDS as bounds,
  MOUNTAIN_CHECKPOINTS as stops,
  MOUNTAIN_NAME,
  YACHT_DOCKS,
  MOUNTAIN_HELIPAD,
  MOUNTAIN_SUMMIT,
  MOUNTAIN_TRAIL,
  mountainRespawn,
} from "@/game/mountain/model";
import { MAP_PALETTE } from "./map-palette";

const project = (p: readonly number[]) => ({
  x: 50 + ((p[0]! - bounds.minX) / (bounds.maxX - bounds.minX)) * 660,
  y: 35 + ((p[2]! - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * 430,
});
const dock = project(YACHT_DOCKS.mountain.boarding);
const base = project(MOUNTAIN_HELIPAD.position),
  peak = project(MOUNTAIN_SUMMIT.position);
const trail = MOUNTAIN_TRAIL.map(project);
const points = trail.map((p) => p.x + "," + p.y);
const checkpoints = stops.map((cp) => {
  const pt = project(cp.position);
  const end = trail.findIndex((p, i) => {
    const prev = trail[i - 1];
    return (
      prev &&
      Math.abs(
        Math.hypot(pt.x - prev.x, pt.y - prev.y) +
          Math.hypot(pt.x - p.x, pt.y - p.y) -
          Math.hypot(p.x - prev.x, p.y - prev.y),
      ) < 0.1
    );
  });
  return {
    ...cp,
    ...pt,
    path: points
      .slice(0, end)
      .concat(pt.x + "," + pt.y)
      .join(" "),
  };
});

// Illustrated contour lines and forest are decorative. Route, markers and progress
// share the same projection of the physical hiking trail.
const terrain = (
  <g aria-hidden="true">
    <defs>
      <pattern id="trail-grid" width="38" height="38" patternUnits="userSpaceOnUse">
        <path d="M38 0H0V38" fill="none" stroke="#d0fff5" opacity=".07" />
      </pattern>
      <g id="trail-pine">
        <ellipse rx="7" ry="3" fill="#0a2a32" opacity=".5" />
        <path d="M0 -21L-6 -9H-3L-8 -1H8L3 -9H6Z" fill="#123e3e" />
        <path d="M0 -21L-6 -9H-3L-8 -1H0Z" fill="#43866c" />
      </g>
      <g id="trail-ridge">
        <path d="M-20 0L0-26L19 0Z" fill="#163d43" />
        <path d="M0 -26L19 0L6-3Z" fill="#2f5854" />
        <path d="M-9 -14L0 -26L9 -14L2 -17L-2 -13L-5 -17Z" fill="#b6dfd3" />
      </g>
      <path
        id="trail-contour"
        d="M-395 36Q-367-90-208-108T30-157Q154-196 280-90T363 32Q325 94 235 80T98 106Q-31 175-126 122T-277 101Q-420 120-395 36Z"
      />
    </defs>
    <rect x="-500" y="-300" width="1760" height="1050" fill={MAP_PALETTE.water} />
    <path
      d="M-400 -300H1200V457Q742 360 628 413T438 446Q315 467 225 441T-25 437H-400Z"
      fill={MAP_PALETTE.ground}
      stroke={MAP_PALETTE.sand}
      strokeWidth="6"
    />
    {Array.from({ length: 15 }, (_, i) => (
      <use
        key={i}
        href="#trail-contour"
        transform={`translate(364 ${215 - i * 7}) scale(${1.46 - i * 0.09} ${1.38 - i * 0.086})`}
        fill={i % 3 === 0 ? ["#a5c97e", "#99c17b", "#8fba77", "#83b173", "#78a66d"][i / 3] : "none"}
        stroke="#fffdf3"
        strokeOpacity=".19"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
    ))}
    <rect x="-500" y="-300" width="1760" height="1050" fill="url(#trail-grid)" />
    {[
      [62, 250],
      [68, 109],
      [289, 253],
      [509, 173],
      [675, 274],
      [607, 378],
      [428, 399],
      [120, 418],
      [323, 194],
      [602, 94],
      [185, 68],
      [344, 344],
      [679, 157],
      [474, 340],
    ].map(([x, y], i) => (
      <g transform={`translate(${x} ${y})`} key={i}>
        <use href="#trail-pine" x="-11" y="5" />
        <use href="#trail-pine" x="11" y="3" />
        <use href="#trail-pine" y="10" transform="scale(1.2)" />
      </g>
    ))}
    {[
      [221, 106],
      [247, 101],
      [266, 109],
      [640, 330],
      [662, 324],
      [107, 211],
    ].map(([x, y], i) => (
      <use key={i} href="#trail-ridge" x={x} y={y} />
    ))}
    <g transform="translate(699 52)" fill="#345d49">
      <text textAnchor="middle" y="-14" fontWeight="800" fontSize="12">
        U
      </text>
      <path d="M0 -9L-7 10 0 6 7 10Z" />
    </g>
  </g>
);

export function MountainMap({ current }: { current: string }) {
  const checkpoint = useMountain((s) => s.checkpoint);
  const completed = useMountain((s) => s.completed);
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected ?? (completed ? stops.length + 1 : checkpoint + 1);
  const path = completed ? points.join(" ") : checkpoints[checkpoint - 1]?.path;
  return (
    <RegionMap
      className="mountain-map-detail"
      area={current === "mountain" ? "mountain" : null}
      viewBox={[0, 0, 760, 490]}
      label={`Jalur dari helipad basecamp melewati ${stops.length} checkpoint menuju puncak ${MOUNTAIN_NAME}`}
      project={(x, z) => {
        const p = project([x, 0, z]);
        return [p.x, p.y];
      }}
      title={
        <>
          <span>
            <Mountain size={16} />
            Pegunungan
          </span>
          <h3>{MOUNTAIN_NAME}</h3>
          <p>{completed ? "Puncak tercapai" : `${checkpoint} dari ${stops.length} pos dilewati`}</p>
          <progress max={stops.length} value={checkpoint} aria-label="Kemajuan pendakian" />
        </>
      }
      searchLabel="Cari pos atau puncak"
      places={[
        ...checkpoints.map((cp) => ({
          name: cp.name,
          spawn: mountainRespawn(cp.id),
          x: cp.x,
          y: cp.y,
          icon: checkpoint >= cp.id ? <Check /> : cp.id,
          suffix: <small>{cp.position[1]} m</small>,
          active: active === cp.id,
          select: () => setSelected(cp.id),
        })),
        {
          name: "Puncak",
          spawn: [
            MOUNTAIN_SUMMIT.position[0],
            MOUNTAIN_SUMMIT.position[1] + 0.87,
            MOUNTAIN_SUMMIT.position[2],
          ],
          ...peak,
          icon: <Flag />,
          suffix: <small>{MOUNTAIN_SUMMIT.position[1]} m</small>,
          active: active === stops.length + 1,
          select: () => setSelected(stops.length + 1),
        },
        {
          name: "Basecamp",
          spawn: MOUNTAIN_HELIPAD.spawn,
          ...base,
          icon: <MapPoiIcon kind="helipad" />,
          active: selected === -1,
          select: () => setSelected(-1),
        },
        {
          name: "Dermaga",
          spawn: YACHT_DOCKS.mountain.spawn,
          ...dock,
          icon: <Ship />,
          active: selected === -2,
          select: () => setSelected(-2),
        },
      ]}
      footer={
        <div className="region-foot">
          <span>
            <Navigation size={15} />
            Ikuti pos secara berurutan.
          </span>
          Ke Jakarta gratis lewat helipad atau dermaga di pantai.
        </div>
      }
    >
      {terrain}
      <g strokeLinejoin="round" strokeLinecap="round" fill="none">
        <polyline points={points.join(" ")} stroke="#647f51" strokeWidth="10" />
        <polyline points={points.join(" ")} stroke={MAP_PALETTE.walk} strokeWidth="5" />
        {path && <polyline points={path} stroke="#117d78" strokeWidth="5" />}
      </g>
    </RegionMap>
  );
}
