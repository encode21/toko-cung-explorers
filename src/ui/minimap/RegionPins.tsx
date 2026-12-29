import type { ReactNode } from "react";

export type RegionPlace = {
  name: string;
  x: number;
  y: number;
  icon: ReactNode;
  active: boolean;
  spawn: readonly [number, number, number];
  select: () => void;
  detail?: string;
  keywords?: string;
  suffix?: ReactNode;
  // Street lots already have their own illustrated, interactive card on the plan.
  card?: boolean;
  captionSide?: "left" | "right";
};

type Rect = { x: number; y: number; w: number; h: number };
const overlaps = (a: Rect, b: Rect) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

// Keep tap targets separate at low zoom. A short leader joins displaced icons to the route.
function layout(points: RegionPlace[], viewport: Rect, compact: boolean, self: Rect | null) {
  const used: Rect[] = self ? [self] : [];
  const size = compact ? 32 : 42;
  const pins = points
    .filter((p) => !p.card)
    .map((p) => {
      const target = { x: p.x, y: p.y, w: size, h: size };
      let rect = target;
      for (let ring = 1; ring <= 3 && used.some((b) => overlaps(b, rect)); ring++) {
        const step = (size + 2) * ring;
        for (const [dx, dy] of [
          [-step, 0],
          [step, 0],
          [0, -step],
          [0, step],
          [-step, -step],
          [step, -step],
          [-step, step],
          [step, step],
        ] as const) {
          rect = { ...target, x: p.x + dx, y: p.y + dy };
          if (!used.some((b) => overlaps(b, rect))) break;
        }
      }
      used.push(rect);
      return { p, rect };
    });
  // Place captions after all icons, so labels never cover a different location.
  const labels = new Map<RegionPlace, Rect>();
  for (const { p, rect } of [...pins].sort((a, b) => Number(b.p.active) - Number(a.p.active))) {
    const w = Math.min(144, p.name.length * (compact ? 6.4 : 7.3) + 10);
    const h = p.name.length > 18 ? 32 : 18;
    const dx = (size + w) / 2 + 1,
      dy = (size + h) / 2 + 1;
    for (const [x, y] of [
      [rect.x, rect.y + dy],
      [rect.x, rect.y - dy],
      [rect.x - dx, rect.y],
      [rect.x + dx, rect.y],
      [rect.x - w / 3, rect.y - dy],
      [rect.x + w / 3, rect.y - dy],
      [rect.x - w / 3, rect.y + dy],
      [rect.x + w / 3, rect.y + dy],
      ...(p.active
        ? ([
            [rect.x, rect.y - dy - size],
            [rect.x, rect.y + dy + size],
          ] as const)
        : []),
    ] as const) {
      const box = { x, y, w, h };
      if (
        Math.abs(x - viewport.x) * 2 + w > viewport.w ||
        Math.abs(y - viewport.y) * 2 + h > viewport.h ||
        used.some((b) => overlaps(b, box))
      )
        continue;
      used.push(box);
      labels.set(p, box);
      break;
    }
  }
  return { pins, labels };
}

export function RegionPins({
  places,
  viewport,
  compact,
  choose,
  self,
}: {
  self: Rect | null;
  places: RegionPlace[];
  viewport: Rect;
  compact: boolean;
  choose: (place: RegionPlace) => void;
}) {
  const { pins, labels } = layout(places, viewport, compact, self);
  return pins.map(({ p, rect }) => {
    const label = labels.get(p);
    const dx = p.x - rect.x,
      dy = p.y - rect.y;
    return (
      <button
        key={p.name}
        type="button"
        className="world-map-pin region-pin"
        style={{ left: rect.x, top: rect.y }}
        aria-label={`Lihat ${p.name}`}
        title={p.name}
        aria-pressed={p.active}
        data-active={p.active}
        onClick={() => choose(p)}
      >
        {(dx !== 0 || dy !== 0) && (
          <i
            className="region-pin-line"
            style={{ width: Math.hypot(dx, dy), transform: `rotate(${Math.atan2(dy, dx)}rad)` }}
          />
        )}
        <span className="world-map-disc">{p.icon}</span>
        <span
          className="world-map-pin-label"
          data-side={p.captionSide}
          data-hidden={(!p.captionSide && !label) || undefined}
          style={
            label && !p.captionSide
              ? {
                  left: `calc(50% + ${label.x - rect.x}px)`,
                  top: `calc(50% + ${label.y - rect.y}px)`,
                }
              : undefined
          }
        >
          {p.name}
        </span>
      </button>
    );
  });
}
