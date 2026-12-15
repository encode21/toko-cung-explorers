import type { FishLook } from "../../src/game/fishing/fish-look.ts";

// Shared flank projection. The body spans x = 0..200, with the lateral line near y = 0.
export function profile(l: FishLook, t: number) {
  const arch = Math.sin(Math.PI * Math.pow(t, l.upturned ? 1.05 : 1.32));
  return 0.24 * (1 - t) + 0.9 * Math.pow(arch, l.upturned ? 0.38 : 0.67);
}
export const jawLift = (l: FishLook, t: number) =>
  l.upturned ? 0.44 * Math.pow(t, 9) : -0.06 * Math.pow(t, 8);

const cache = new Map<FishLook, string>();
/** The same scale pattern, lateral line, markings and operculum wrap both sides of the mesh. */
export function skin(l: FishLook) {
  const cached = cache.get(l);
  if (cached) return cached;
  const h = 200 * l.aspect;
  const scale = 200 / (l.scales ?? 27);
  const eyeY = -h * (l.upturned ? 0.34 : 0.22);
  const marks = l.bars
    ? Array.from({ length: l.bars.count }, (_, i) => {
        const x = 25 + (i * 121) / l.bars!.count;
        return `<path d="M${x} -50 q-5 35 8 ${57 + (i % 3) * 6} q-1 -20 3 -69" fill="${l.bars!.color}" opacity="${l.bars!.strength}"/>`;
      }).join("")
    : l.patches
      ? `<path fill="${l.patches}" d="M7 -45H50Q60 -23 44 -15C30 2 14 11 7 -5Z M73 -42Q106 -21 88 -1C64 23 45 -17 66 -22Z M99 -43H143Q129 -26 147 -11C130 10 135 24 110 14S117 -16 99 -43 M151 -45H184L169 -12Q141 -3 151 -45"/>`
      : l.scales
        ? ""
        : '<path d="M0 -2Q70 -7 145 -4L158 -1Q58 -2 0 4" fill="#18373e" opacity=".77"/>';
  const mouth = l.upturned ? -h * 0.43 : h * 0.06;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="256" viewBox="0 -50 200 100">
    <defs>
      <linearGradient id="skin" gradientUnits="userSpaceOnUse" x1="0" y1="${-h}" x2="0" y2="${h}">
        <stop stop-color="${l.back}"/><stop offset=".24" stop-color="${l.back}"/>
        <stop offset=".49" stop-color="${l.flank}"/><stop offset=".8" stop-color="${l.belly}"/>
        <stop offset="1" stop-color="${l.fin}"/>
      </linearGradient>
      <pattern id="scales" patternUnits="userSpaceOnUse" width="16" height="14" patternTransform="scale(${scale / 16})">
        <path d="M7 0Q-3 7 7 14M15 -7Q5 0 15 7Q5 14 15 21" fill="none" stroke="#152224" stroke-opacity=".42" stroke-width="1.5"/>
        <path d="M7 1Q0 7 7 12M15 8Q8 14 15 19M15 -6Q8 0 15 5" fill="none" stroke="${l.glow ?? "#fff9d4"}" stroke-opacity=".65" stroke-width="1.4"/>
      </pattern>
    </defs>
    <path fill="url(#skin)" d="M0 -50H200V50H0Z"/>
    ${marks}
    <path fill="url(#scales)" d="M0 -50H161Q128 8 166 50H0Z" opacity="${l.scales ? 0.93 : 0.58}"/>
    <path d="M0 0Q73 4 147 -6" stroke="${l.glow ?? "#fffbe6"}" stroke-width="1.4" opacity=".65" fill="none"/>
    <path d="M154 ${-h * 0.64} Q127 0 162 ${h * 0.61} Q149 4 156 ${-h * 0.2}" fill="#243334" opacity=".52"/>
    <path d="M154 ${-h * 0.49} Q135 0 163 ${h * 0.53}" stroke="#fcf6ca" stroke-width="2" opacity=".75" fill="none"/>
    <path d="M178 3 Q190 ${mouth + 2} 201 ${mouth}" stroke="#402c24" stroke-width="1.8" fill="none"/>
    <circle cx="188" cy="${mouth - 5}" r=".95" fill="#312322"/>
    <g transform="translate(173 ${eyeY})">
      <circle r="6.3" fill="#2f2520"/><circle r="5.4" fill="${l.glow ?? "#eeb965"}"/>
      <circle cx=".65" r="3.95" fill="#10171b"/><circle cx="2" cy="-2" r="1.45" fill="white"/>
    </g>
  </svg>`;
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  cache.set(l, url);
  return url;
}

type Point = [number, number];
export type Ray = [Point, Point];
export type Fin = "dorsal" | "anal" | "tail" | "pectoral";
export function outline(l: FishLook, t: number, side: number): Point {
  return [
    200 * t,
    -200 * l.aspect * (jawLift(l, t) + profile(l, t) * side * (side < 0 ? 0.82 : 1)),
  ];
}

/** Fan of alternating light/dark rays. Points are shared by the icon and the 3D fin strips. */
export function rays(l: FishLook, fin: Fin): Ray[] {
  return Array.from({ length: 25 }, (_, i): Ray => {
    const f = i / 24;
    if (fin === "tail") {
      const v = 2 * f - 1;
      const span = l.aspect < 0.15 ? 31 : 40;
      return [
        [2, v * l.aspect * 39],
        [
          -200 * l.tailLen * (1 - l.fork * (1 - v * v) - (l.fork < 0 ? v ** 8 * 0.18 : 0)),
          v * span * (l.patches ? 1.16 : 1),
        ],
      ];
    }
    if (fin === "pectoral") {
      const y = 35 * l.aspect;
      return [
        [147 + f * 4, y + 5 * f],
        [101 + f * 19, y + 6 + 20 * f + 3 * Math.sin(f * Math.PI)],
      ];
    }
    const [a, b, h] = l[fin];
    const [x, y] = outline(l, a + f * (b - a), fin === "dorsal" ? 1 : -1);
    const spines = l.bars && fin === "dorsal" && i % 2 ? 0.76 : 1;
    const depth = h * 200 * (0.22 + 0.86 * Math.sin((f + 0.23) * 2.55)) * spines;
    return [
      [x, y * 0.84],
      [x - (1 - f) * 22, y + (fin === "dorsal" ? -depth : depth)],
    ];
  });
}
