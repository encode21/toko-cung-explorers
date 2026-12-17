import { useState } from "react";
import { Check, Flag, Mountain, Navigation } from "lucide-react";
import { useGame } from "@/state/game-store";
import { useMountain } from "@/game/mountain/store";
import {
  MOUNTAIN_BOUNDS as bounds,
  MOUNTAIN_CHECKPOINTS as stops,
  MOUNTAIN_NAME,
  YACHT_DOCKS,
  MOUNTAIN_HELIPAD,
  MOUNTAIN_SUMMIT,
  MOUNTAIN_TRAIL,
} from "@/game/mountain/model";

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
    <rect x="-500" y="-300" width="1760" height="1050" fill="#123745" />
    <path
      d="M-400 -300H1200V457Q742 360 628 413T438 446Q315 467 225 441T-25 437H-400Z"
      fill="#42765c"
      stroke="#76a486"
      strokeWidth="6"
    />
    {Array.from({ length: 15 }, (_, i) => (
      <use
        key={i}
        href="#trail-contour"
        transform={`translate(364 ${215 - i * 7}) scale(${1.46 - i * 0.09} ${1.38 - i * 0.086})`}
        fill={i % 3 === 0 ? ["#325f50", "#2b584f", "#25524c", "#214b48", "#1d4544"][i / 3] : "none"}
        stroke="#a6dba1"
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
    <g transform="translate(699 52)" fill="#d2ece6">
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
  const position = useGame((s) => s.playerPos);
  const me = project(position);
  const [selected, setSelected] = useState<number | null>(null);
  const active = selected ?? (completed ? 11 : checkpoint + 1);
  const path = completed ? points.join(" ") : checkpoints[checkpoint - 1]?.path;
  return (
    <div className="mountain-map-detail">
      <aside className="region-info mountain-map-info">
        <div className="region-title">
          <span>
            <Mountain size={16} />
            Pegunungan
          </span>
          <h3>{MOUNTAIN_NAME}</h3>
          <p>{completed ? "Puncak tercapai" : `${checkpoint} dari ${stops.length} pos dilewati`}</p>
          <progress max={stops.length} value={checkpoint} aria-label="Kemajuan pendakian" />
        </div>
        <div className="region-index" aria-label="Jalur pendakian">
          {checkpoints.map((cp) => (
            <button
              key={cp.id}
              type="button"
              aria-pressed={active === cp.id}
              data-reached={checkpoint >= cp.id}
              onClick={() => setSelected(selected === cp.id ? null : cp.id)}
            >
              <b>{checkpoint >= cp.id ? <Check size={15} /> : cp.id}</b>
              <span>{cp.name}</span>
              <small>{cp.position[1]} m</small>
            </button>
          ))}
          <button
            type="button"
            aria-pressed={active === 11}
            onClick={() => setSelected(selected === 11 ? null : 11)}
          >
            <b>
              <Flag size={14} />
            </b>
            <span>Puncak</span>
            <small>{MOUNTAIN_SUMMIT.position[1]} m</small>
          </button>
        </div>
        <div className="region-foot">
          <span>
            <Navigation size={15} />
            Ikuti pos secara berurutan.
          </span>
          Ke Jakarta gratis lewat helipad atau dermaga di pantai.
        </div>
      </aside>
      <div className="mountain-map-stage">
        <svg
          viewBox="0 20 760 455"
          className="mountain-map-route"
          role="img"
          aria-label={`Jalur dari helipad basecamp melewati ${stops.length} checkpoint menuju puncak ${MOUNTAIN_NAME}`}
        >
          {terrain}
          <g strokeLinejoin="round" strokeLinecap="round" fill="none">
            <polyline points={points.join(" ")} stroke="#132e34" strokeWidth="10" />
            <polyline points={points.join(" ")} stroke="#ffe2a0" strokeWidth="5" />
            {path && <polyline points={path} stroke="#5df5ce" strokeWidth="5" />}
          </g>
          <g fontSize="13" fontWeight="800" fill="#f6fff9">
            {checkpoints.map((cp) => {
              const left = [1, 5, 7, 9].includes(cp.id);
              const label = cp.id === 3 || cp.id === 4;
              const focus = active === cp.id;
              return (
                <g key={cp.id} transform={`translate(${cp.x} ${cp.y})`}>
                  {focus && <circle r="19" fill="#ffc267" stroke="#ffe4a6" fillOpacity=".26" />}
                  <circle
                    r="12"
                    fill={focus ? "#ffc267" : checkpoint >= cp.id ? "#58e6c2" : "#14343c"}
                    stroke={focus ? "#ffe4a6" : "#cdf9e8"}
                    strokeWidth="2"
                  />
                  <text
                    textAnchor="middle"
                    dy="4.5"
                    fill={focus || checkpoint >= cp.id ? "#132e34" : "#fff"}
                  >
                    {cp.id}
                  </text>
                  <text
                    x={label ? 0 : left ? -23 : 23}
                    y={cp.id === 3 ? -20 : label ? 29 : 4}
                    textAnchor={label ? "middle" : left ? "end" : "start"}
                    stroke="#143b39"
                    strokeWidth="4"
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    fill={focus ? "#ffcf7e" : "white"}
                  >
                    {cp.name}
                  </text>
                </g>
              );
            })}
            <g transform={`translate(${peak.x} ${peak.y})`}>
              <circle
                r="14"
                fill={active === 11 ? "#ffc267" : "#102f35"}
                stroke="#fff1ca"
                strokeWidth="2"
              />
              <path d="M-4 7V-7H6V1H-4" stroke="white" strokeWidth="1.6" fill="#f84d47" />
              <text x="23" y="5" fontSize="16">
                Puncak
              </text>
            </g>
            <g transform={`translate(${dock.x} ${dock.y})`}>
              <circle r="13" stroke="#d0ffef" strokeWidth="2" fill="#2165a2" />
              <path d="M-8 -1H8L4 5H-5ZM-4 -1V-6H3V-1" fill="white" />
              <text x="21" y="5" fontSize="15">
                Dermaga
              </text>
            </g>
            <g transform={`translate(${base.x} ${base.y})`}>
              <circle r="14" stroke="#d0ffef" strokeWidth="2" fill="#193a42" />
              <text y="5" textAnchor="middle" fontSize="15">
                H
              </text>
              <text x="23" y="5" fontSize="15">
                Basecamp
              </text>
            </g>
          </g>
          {current === "mountain" && (
            <g transform={`translate(${me.x} ${me.y})`} aria-label="Posisimu">
              <circle r="14" fill="#3eb4ff" opacity=".45" />
              <circle r="7" fill="#268ff3" stroke="#fff" strokeWidth="3" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
