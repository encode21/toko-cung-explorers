/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import * as T from "three";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { BoulevardTrees, useShrub } from "../world/BoulevardTrees";
import { grassGeometry } from "../world/natural-grass-geometry";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { post, type Post } from "./guardrail";
import { malangVillage, routes, terrain } from "./model";
import { fronds } from "./fronds";

const poleShape = new T.BoxGeometry();
const palmTrunk = new T.CylinderGeometry(0.12, 0.23, 1, 7);
const canopy = ["#b9a477", "#787653", "#ba9756", "#7a806e", "#90835f"];
const thicket = ["#536044", "#85854c", "#484b32", "#747555"];

export function powerLine(parts: OutdoorPart[], p: Post, last?: Post) {
  const { x, y, z, yaw, nx, nz } = p;
  parts.push(
    { p: [x, y + 3.9, z], s: [0.2, 8.2, 0.2], ry: yaw, color: "#968f7c" },
    { p: [x, y + 7.6, z], s: [1.65, 0.1, 0.1], ry: yaw, color: "#645442" },
  );
  for (const d of [-0.65, 0.65]) {
    const u = x + d * nx,
      v = z + d * nz;
    parts.push({ p: [u, y + 7.72, v], s: [0.11, 0.2, 0.11], color: "#434136" });
    if (!last) continue;
    const a = last.x + d * last.nx,
      b = last.z + d * last.nz;
    const dx = (u - a) / 6,
      dz = (v - b) / 6;
    const height = (t: number) => last.y + 7.82 + (y - last.y) * t - 3.4 * t * (1 - t);
    for (let k = 0; k < 6; k++) {
      const h = height(k / 6),
        dy = height((k + 1) / 6) - h;
      parts.push({
        p: [a + dx * (k + 0.5), h + dy * 0.5, b + dz * (k + 0.5)],
        s: [Math.hypot(dx, dy, dz), 0.034, 0.034],
        ry: -Math.atan2(dz, dx),
        rz: Math.atan2(dy, Math.hypot(dx, dz)),
        color: "#252324",
      });
    }
  }
}

function layout(junction: boolean) {
  const trees: OutdoorPart[] = [],
    bushes: OutdoorPart[] = [],
    ferns: OutdoorPart[] = [];
  const grass: OutdoorPart[] = [];
  const trunks: OutdoorPart[] = [],
    palms: OutdoorPart[] = [],
    poles: OutdoorPart[] = [];
  let seed = 739,
    previous: Post | undefined;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const road = routes.malang;
  road.forEach(([x, z], i) => {
    // Leave the toll plaza, airport footpath and Jemplang signs open.
    if (z > 2200 || z < -1695 || z >= 1590 !== junction || Math.abs(z - 2180) < 23) return;
    const [a, b] = road[i + 1]!;
    const yaw = Math.atan2(a - x, b - z);
    if (i % 5 === 0) {
      const pole = post(x, z, yaw, -7.35);
      powerLine(poles, pole, previous);
      previous = pole;
    }
    const village = malangVillage(z);
    for (const side of [-1, 1]) {
      // Sample along this segment, then outward from its edge. Keep the first
      // layer low enough for the guardrail and its reflectors to stay visible.
      const root = (offset: number, t = rng()): OutdoorPart["p"] => {
        const u = x + (a - x) * t + side * offset * Math.cos(yaw);
        const v = z + (b - z) * t - side * offset * Math.sin(yaw);
        return [u, terrain(u, v), v];
      };
      const count = village ? 2 : 8;
      for (let j = 0; j < count; j++) {
        const t = (j + rng()) / count;
        const s = 0.58 + rng() ** 2 * 1.55;
        grass.push({
          p: root(5 + rng() * 0.8, t),
          s: [0.65, 0.19 + rng() * 0.28, 0.65],
          ry: rng() * 6.28,
          color: "#878052",
        });
        ferns.push({
          p: root(4.85 + s * 0.85 + rng() * 1.65, t),
          s: [s, s, s],
          ry: rng() * 6.28,
          color: thicket[j % thicket.length]!,
        });
      }
      if (village) continue;
      for (let j = 0; j < 6; j++) {
        const h = 1.15 + rng() * (j < 3 ? 1.8 : 5.5);
        const p = root(j < 3 ? 7.5 + rng() * 2 : 10 + rng() * 8);
        p[1] += h * 0.34;
        bushes.push({
          p,
          s: [h * 1.45, h, h * 1.2],
          ry: rng() * 6.28,
          color: thicket[j % thicket.length]!,
        });
      }
      for (const distance of [8 + rng() * 8, 17 + rng() * 18]) {
        const p = root(distance);
        if (malangVillage(p[2])) continue;
        const w = 0.85 + rng() * 1.36;
        p[1] -= 0.1;
        trees.push({
          p,
          s: [w, 1.1 + rng() * 2.15, w * 0.93],
          ry: rng() * 6.28,
          rz: (rng() - 0.5) * 0.43,
          color: canopy[Math.floor(rng() * canopy.length)]!,
        });
      }
      if (rng() < 0.22 && z > -650) {
        const [u, y, v] = root(8.5 + rng() * 6);
        const h = 6 + rng() * 8,
          w = 3.2 + rng() * 1.4;
        trunks.push({ p: [u, y + h / 2 - 0.1, v], s: [1, h + 0.2, 1], color: "#79654b" });
        palms.push({ p: [u, y + h, v], s: [w, w * 0.75, w], ry: i, color: "#727445" });
      }
    }
  });
  return { trees, bushes, ferns, trunks, palms, poles, grass };
}

export function MalangRoadside({ junction = false }: { junction?: boolean }) {
  const { trees, bushes, ferns, trunks, palms, poles, grass } = useMemo(
    () => layout(junction),
    [junction],
  );
  const blades = useMemo(grassGeometry, []);
  const shrub = useShrub();
  const { geometry, map } = useMemo(fronds, []);
  useEffect(
    () => () => {
      geometry.dispose();
      map.dispose();
      blades.dispose();
    },
    [geometry, map, blades],
  );
  return (
    <>
      <BoulevardTrees items={trees} roadside={false} distance={340} />
      <MountainNatureBatch
        name="Semak bawah pohon"
        items={bushes}
        geometry={shrub.geometry}
        leafMap={shrub.map}
        skyExposure={0.24}
        wind
        distance={155}
      />
      <MountainNatureBatch
        name="Rumput bahu jalan"
        items={grass}
        geometry={blades}
        wind
        distance={54}
      />
      <MountainNatureBatch
        name="Pakis jalan"
        items={ferns}
        geometry={geometry}
        leafMap={map}
        skyExposure={0.18}
        wind
        distance={75}
      />
      <MountainNatureBatch
        name="Palem"
        items={palms}
        geometry={geometry}
        leafMap={map}
        wind
        distance={225}
      />
      <MountainNatureBatch
        name="Batang palem"
        items={trunks}
        geometry={palmTrunk}
        surface="bark"
        distance={225}
      />
      <MountainNatureBatch
        name="Jaringan listrik"
        items={poles}
        geometry={poleShape}
        distance={320}
      />
    </>
  );
}
