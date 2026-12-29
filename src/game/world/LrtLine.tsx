/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { CulledOutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { LRT, LRT_LENGTH, LRT_STOPS, lrtCentre, lrtShallow, lrtTrack } from "./lrt";
import { LRT_PIERS, lrtLegs } from "./lrt-layout";
import { fixedCityBounds } from "./visual-matrices";
import { useCityBody } from "./CityColliders";

const concrete = "#c4beb1",
  parapet = "#dedad0",
  steel = "#707377";
const solid: OutdoorPart[] = [],
  trim: OutdoorPart[] = [];

const inStation = (s: number) =>
  LRT_STOPS.some((stop) => {
    const d = Math.abs(s - stop.s);
    return Math.min(d, LRT_LENGTH - d) < LRT.halfLength;
  });
const shallow = (s: number) => {
  const { x, z } = lrtCentre(s);
  return lrtShallow(x, z);
};
/** Longest chord that stays within 4 cm of the curved track. */
function chord(direction: 0 | 1, s: number) {
  const a = lrtTrack(direction, s);
  for (const step of [24, 12, 6, 3]) {
    const b = lrtTrack(direction, s + step);
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const bows = [0.25, 0.5, 0.75].some((t) => {
      const m = lrtTrack(direction, s + step * t);
      const off = Math.abs((m.x - a.x) * (b.z - a.z) - (m.z - a.z) * (b.x - a.x)) / len;
      return off > 0.04;
    });
    if (!bows && inStation(s) === inStation(s + step) && shallow(s) === shallow(s + step))
      return step;
  }
  return 1.5;
}
for (const direction of [0, 1] as const)
  for (let s = 0; s < LRT_LENGTH;) {
    const step = Math.min(chord(direction, s), LRT_LENGTH - s);
    const a = lrtTrack(direction, s),
      b = lrtTrack(direction, s + step);
    const dx = b.x - a.x,
      dz = b.z - a.z,
      run = Math.hypot(dx, dz);
    const ry = Math.atan2(dx, dz);
    const part = (off: number, y: number, w: number, h: number, color: string): OutdoorPart => ({
      p: [(a.x + b.x) / 2 + Math.cos(ry) * off, a.y + y, (a.z + b.z) / 2 - Math.sin(ry) * off],
      // Overlap chords so the outside of a bend has no open seam.
      s: [w, h, run + (step < 12 ? 0.12 : 0.02)],
      ry,
      color,
    });
    for (const off of [-0.72, 0.72]) trim.push(part(off, -0.225, 0.14, 0.45, steel));
    if (!inStation(s + step / 2)) {
      const outer = direction ? -1 : 1;
      if (shallow(s + step / 2)) {
        solid.push(part(0, -0.7, 3.6, 0.5, concrete));
        trim.push(part(outer * 1.78, 0, 0.28, 1.9, parapet));
      } else {
        solid.push(part(0, -1, 3.6, 1.1, concrete));
        trim.push(part(outer * 1.72, 0.1, 0.16, 1.1, parapet));
      }
    }
    s += step;
  }
for (const p of LRT_PIERS) {
  solid.push({
    p: [p.x, p.y - 2.15, p.z],
    s: [2 * p.half, 1.2, 2],
    ry: p.yaw,
    color: concrete,
  });
  for (const leg of lrtLegs(p))
    solid.push({
      p: [leg.x, (p.y - 2.7) / 2, leg.z],
      s: p.legs.length > 1 ? [1.1, p.y - 2.7, 1.5] : [1.35, p.y - 2.7, 2.1],
      ry: p.yaw,
      color: concrete,
    });
}

/** Twin viaduct of the whole loop. Trains and stations are separate. */
export function LrtLine() {
  const pierBody = useCityBody();
  return (
    <group name="LrtLine">
      <CulledOutdoorBatch items={solid} shadows={false} castShadow />
      <CulledOutdoorBatch items={trim} shadows={false} />
      <RigidBody {...fixedCityBounds} ref={pierBody} name="LrtPiers">
        {LRT_PIERS.flatMap((p, i) =>
          lrtLegs(p).map((leg, n) => (
            <CuboidCollider
              key={i + ":" + n}
              args={p.legs.length > 1 ? [0.55, 4.7, 0.75] : [0.675, 4.7, 1.05]}
              position={[leg.x, 4.7, leg.z]}
              rotation={[0, p.yaw, 0]}
            />
          )),
        )}
      </RigidBody>
    </group>
  );
}
