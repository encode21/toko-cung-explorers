/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { Text, useGLTF } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import type { Site } from "./layout";
import { slab, bench } from "./parts";

import { connectionId } from "@/net/channel-store";
import { ownMatch, useSports } from "./sports";
import { Landmarks, type Placement } from "./Landmarks";
import { MatchView, Racket } from "./MatchView";
import { LOW_QUALITY } from "@/game/engine/quality";

const white = "#fffbe9",
  steel = "#273e43",
  grass = "#377a49";
function courtParts(v: Site, cameraEnd: number) {
  const towers: Placement[] = [],
    benches: Placement[] = [];
  const parts: OutdoorPart[] = [],
    glass: OutdoorPart[] = [];
  const tennis = v.sport === "tennis",
    foot = v.sport === "football";
  const w = foot ? 16 : tennis ? 5.49 : 5,
    d = foot ? 25 : tennis ? 11.9 : 10;
  v.fields.forEach(({ x, z }, i) => {
    if (!foot) benches.push([x, z - d - 1.84, 0]);
    const put = (
      dx: number,
      y: number,
      dz: number,
      a: number,
      b: number,
      c: number,
      color: string,
    ) => parts.push(slab([x + dx, y, z + dz], [a, b, c], color));
    const line = (dx: number, dz: number, a: number, c: number) =>
      put(dx, 0.06, dz, a, 0.012, c, white);
    const surface = foot
      ? grass
      : tennis
        ? "#437ea3"
        : v.key === "kemang" && i === 5
          ? "#cb678e"
          : v.key === "fork"
            ? "#54677e"
            : "#177caf";
    put(
      0,
      0.018,
      0,
      w * 2 + (foot ? 5 : tennis ? 6 : 0.4),
      0.04,
      d * 2 + (foot ? 5 : tennis ? 6 : 0.4),
      foot ? grass : "#4a9875",
    );
    put(0, 0.042, 0, w * 2, 0.016, d * 2, surface);
    for (const s of [-1, 1]) {
      line(s * w, 0, 0.075, d * 2);
      line(0, s * d, w * 2, 0.075);
      if (foot) {
        line(0, s * 18, 18, 0.12);
        for (const k of [-1, 1]) {
          line(k * 9, s * 21.5, 0.12, 7);
          put(k * 4, 1.3, s * 25, 0.15, 2.6, 0.15, white);
        }
        put(0, 2.6, s * 25, 8.2, 0.15, 0.15, white);
        for (let j = -4; j <= 4; j += 0.25) put(j, 1.25, s * 26.6, 0.025, 2.5, 0.025, white);
        for (let j = 0; j < 2.6; j += 0.25) put(0, j, s * 26.6, 8, 0.024, 0.024, white);
      } else {
        const service = tennis ? 6.4 : 7;
        line(0, s * service, tennis ? 8.23 : 10, 0.06);
        if (tennis) line(s * 4.12, 0, 0.06, 2 * d);
        put(s * (w + 0.12), 0.56, 0, 0.12, 1.12, 0.12, steel);
        if (!tennis) {
          // Keep the back wall for spectators, but clear the player's camera sightline.
          if (cameraEnd !== s * (i + 1)) {
            glass.push(slab([x, 1.55, z + s * d], [10, 3, 0.04], "#82dce7"));
            for (let j = -5; j <= 5; j += 2) put(j, 1.65, s * d, 0.08, 3.3, 0.08, steel);
            put(0, 3.1, s * d, 10, 0.13, 0.1, steel);
          }
          for (const k of [-1, 1]) {
            towers.push([x + s * 5.13, z + k * 5.63, s > 0 ? Math.PI : 0]);
            glass.push(slab([x + s * w, 1.55, z + k * 5.55], [0.04, 3, 8.9], "#b4edf6"));
            put(s * w, 3.1, k * 5.55, 0.09, 0.13, 8.9, steel);
            for (let j = 1.15; j < 10; j += 2.2) put(s * w, 1.55, k * j, 0.09, 3.1, 0.09, steel);
          }
        }
      }
    }
    if (foot) {
      line(0, 0, 32, 0.11);
      for (let j = 0; j < 10; j++) put(0, 0.052, -23.75 + j * 5, 32, 0.003, 2.5, "#418852");
    } else {
      line(0, 0, 0.05, tennis ? 12.8 : 14);
      for (let j = 0; j <= 1; j += 0.1) put(0, j, 0, w * 2, 0.018, 0.018, steel);
      for (let j = -w; j <= w; j += 0.12) put(j, 0.5, 0, 0.011, 1, 0.011, steel);
      put(0, 1, 0, w * 2, 0.055, 0.04, white);
    }
  });
  return { parts, glass, towers, benches };
}
function hall(v: Site) {
  const w = v.width / 2,
    d = v.depth / 2,
    indoor = v.sport === "padel",
    high = v.key === "station" ? 15 : 13;
  const base = v.key === "sva" ? -19 : 0;
  const a: OutdoorPart[] = [slab([0, base - 0.26, 0], [200, 0.3, 210], "#708e65")],
    lights: OutdoorPart[] = [],
    crowns: OutdoorPart[] = [];
  for (const s of [-1, 1]) {
    const height = indoor && v.key !== "station" ? 3 : 1.2;
    a.push(
      slab([s * w, height / 2, 0], [0.3, height, d * 2], v.color),
      slab([0, height / 2, s * d], [w * 2, height, 0.3], v.color),
    );
    const postHeight = indoor ? high : 4;
    for (let i = -d; i < d; i += 6) {
      a.push(slab([s * w, postHeight / 2, i], [0.26, postHeight, 0.26], steel));
      if (indoor) a.push(slab([s * w, high - 0.4, i], [0.7, 0.7, 6], steel));
    }
    for (let i = -w; i < w; i += 4)
      a.push(slab([i, postHeight / 2, s * d], [0.24, postHeight, 0.24], steel));
    if (!indoor) {
      for (const k of [-1, 1])
        a.push(slab([s * w, high / 2, k * (d - 6)], [0.28, high, 0.28], steel));
      a.push(slab([s * w, 4, 0], [0.11, 0.12, 2 * d], steel));
      a.push(slab([0, 4, s * d], [2 * w, 0.12, 0.11], steel));
    }
    // Tree-lined perimeter around Senayan and the ground-level clubs.
    if (!base)
      for (let i = -d; i <= d; i += 6) {
        const h = 4.7 + Math.sin(i * 1.4);
        const x = s * (w + 4);
        a.push(slab([x, h / 2, i], [0.46, h, 0.46], "#77553d"));
        crowns.push(
          slab([x, h, i], [6.4, 5.7, 6.4], "#397b53"),
          slab([x - s, h + 1, i + 1], [4.9, 4.8, 5], "#64964c"),
        );
      }
    for (let j = 0; j < 5; j++) {
      const h = 12 + ((j * 19 + (s + 2) * 13) % 23);
      const x = s * (w + 12 + j * 3),
        z = -d + j * 18;
      a.push(
        slab([x, base + h / 2, z], [12, h, 14], "#65808d"),
        slab([j * 18 - 34, base + h / 2, s * (d + 22)], [16, h, 13], "#7e99a0"),
      );
      for (let y = 2; y < h; y += 3) a.push(slab([x, base + y, z], [12.3, 0.56, 14.3], "#abbdbe"));
    }
  }
  if (indoor) {
    a.push(slab([0, high + 0.3, 0], [w * 2, 0.5, d * 2], "#d4dbd7"));
    for (let z = -d; z < d; z += 6) {
      a.push(slab([0, high - 0.4, z], [2 * w, 0.42, 0.33], steel));
      for (let x = -w + 4; x < w; x += 8)
        lights.push(slab([x, high - 0.68, z], [5, 0.1, 0.32], white));
    }
  } else
    for (const s of [-1, 1])
      for (const k of [-1, 1]) lights.push(slab([s * w, high, k * (d - 6)], [2, 0.8, 0.24], white));
  for (let i = -1; i <= 1; i++) a.push(...bench(i * 6, -d + 2));
  // Keep the middle aisle clear from reception to all courts.
  a.push(slab([0, 5, -d + 0.18], [Math.min(w * 1.8, 24), 2.1, 0.28], v.color));
  if (v.key === "fork") {
    for (const s of [-1, 1]) {
      for (let i = -d + 3; i < d; i += 6) {
        a.push({ ...slab([s * (w - 0.26), 7.5, i], [0.24, 10.2, 0.23], "#ae582c"), rx: 0.59 });
        a.push(slab([s * (w - 0.25), 3.3, i], [0.5, 0.54, 6], "#efa236"));
      }
    }
  } else if (v.key === "sva") {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        a.push(slab([s * (w + 0.5), -6 + j * 3, -4], [2, 0.19, 2 * d], "#d0d9e0"));
      for (const y of [3.2, 6.4, 9.6]) a.push(slab([s * w, y, 0], [0.4, 0.18, d * 2], white));
    }
  } else if (v.key === "station" || v.key === "republic") {
    // Deep seats and coffee tables beside the windows.
    for (const s of [-1, 1]) {
      const x = s * (w - 1.55);
      for (const z of [d - 7, d - 11]) {
        a.push(
          slab([x, 0.36, z], [1.38, 0.58, 3.5], "#ca7647"),
          slab([x + s * 0.56, 0.83, z], [0.32, 0.83, 3.5], "#bd6337"),
        );
        a.push(
          slab([x - s * 1.6, 0.3, z], [0.25, 0.6, 0.25], steel),
          slab([x - s * 1.6, 0.6, z], [1.15, 0.12, 1.55], "#f7dbaf"),
        );
      }
    }
  } else if (v.key === "kemang") {
    for (const s of [-1, 1])
      for (const i of [0, 1, 2])
        a.push(
          slab(
            [s * (w - 0.3), 3.3 + i * 0.43, 0],
            [0.23, 0.29, d * 2],
            i === 1 ? "#ffe1cb" : "#c95380",
          ),
        );
  }

  if (v.key === "republic") {
    for (let j = 0; j < 4; j++)
      a.push(
        slab(
          [-w + 2 - j * 0.48, j * 0.19 + 0.2, 0],
          [0.6, 0.42 + j * 0.3, 19],
          j % 2 ? white : v.color,
        ),
      );
    a.push(
      slab([w - 6, 3, d - 3.64], [8, 1.45, 0.45], v.color),
      slab([w - 6, 0.56, d - 5], [6, 1.12, 2], "#a46e45"),
      slab([w - 6, 1.15, d - 5], [6.2, 0.16, 2.3], white),
    );
    for (let j = 0; j < 4; j++)
      a.push(slab([w - 8 + j * 1.3, 0.4, d - 7], [0.7, 0.8, 0.7], v.color));
  }
  return { a, lights, crowns };
}
function Stadium() {
  const tiers = useMemo(() => {
    const parts: OutdoorPart[] = [slab([0, -0.29, 0], [112, 0.3, 144], "#7c827b")],
      lights: OutdoorPart[] = [],
      seats: OutdoorPart[] = [];
    for (let i = 0; i < 96; i++) {
      const a = (i * Math.PI) / 48,
        s = Math.sin(a),
        c = Math.cos(a);
      const yaw = Math.atan2(s * 52, c * 36);
      const arc = (r: number, h: number, height: number, depth: number, color: string) =>
        slab([s * (36 + r), h, c * (52 + r)], [5.8, height, depth], color, yaw);
      parts.push(
        arc(8, 21, 0.65, 26, "#ece8dc"),
        arc(16, 10, 21, 0.6, "#646b71"),
        arc(10, 8, 0.9, 1, "#bc302f"),
      );
      if (i % 4 === 0) {
        parts.push(arc(16, 12, 20, 0.85, "#c7cac6"));
        lights.push(arc(-2, 20, 0.6, 0.4, white));
      }
      for (let k = 0; k < 16; k++) {
        parts.push(
          arc(
            k,
            1 + k * 0.86,
            1.6,
            1.75,
            k === 7 || i % 9 === 0
              ? "#c5bfac"
              : k % 4 === 0
                ? white
                : k % 3
                  ? "#c13b38"
                  : "#dc5e38",
          ),
        );
        if (k % 2 && i % 9 !== 0)
          for (let j = -2; j <= 2; j++) {
            const p = arc(
              k,
              2.1 + k * 0.86,
              0.56,
              0.42,
              [white, "#17375a", "#e69350", "#9c252e"][(i + k + j + 4) % 4]!,
            );
            p.s[0] = 0.42;
            p.p[0] += j * 0.9 * Math.cos(yaw);
            p.p[2] -= j * 0.9 * Math.sin(yaw);
            if (!LOW_QUALITY || j % 2 === 0) seats.push(p);
          }
      }
    }
    return { parts, lights, seats };
  }, []);
  return (
    <>
      <Landmarks
        name="dugout"
        placements={[
          [-19, -4, Math.PI / 2],
          [19, -4, -Math.PI / 2],
        ]}
      />
      <OutdoorBatch items={tiers.parts} shadows={false} />
      <OutdoorBatch items={tiers.seats} shape="foliage" shadows={false} />
      <OutdoorBatch items={tiers.lights} shadows={false} material={lamp} />
      <mesh position={[0, 0.012, -4]} rotation-x={-Math.PI / 2} scale={[27, 38, 1]}>
        <ringGeometry args={[0.8, 1.09, 100]} />
        <meshStandardMaterial color="#b95e4a" />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[0, 0.019, -4]} rotation-x={-Math.PI / 2} scale={[27, 38, 1]}>
          <ringGeometry args={[0.8 + i * 0.041, 0.803 + i * 0.041, 100]} />
          <meshBasicMaterial color={white} />
        </mesh>
      ))}
      <mesh position={[0, 0.069, -4]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[4, 4.12, 48]} />
        <meshBasicMaterial color={white} />
      </mesh>
      <Text position={[0, 13, -57]} fontSize={3.2} color={white}>
        GELORA BUNG KARNO
      </Text>
    </>
  );
}
import { MeshBasicMaterial, MeshStandardMaterial } from "three";
const lamp = new MeshBasicMaterial();
const glazing = new MeshStandardMaterial({
  transparent: true,
  opacity: 0.17,
  roughness: 0.2,
  depthWrite: false,
});
export function SportsGround({ site: v }: { site: Site }) {
  const cameraEnd = useSports((s) => {
    const match = ownMatch(s);
    if (v.sport !== "padel" || match?.phase !== "playing") return 0;
    const team = match.players.find((p) => p.id === connectionId)?.team;
    return (team ? -1 : 1) * (match.court + 1);
  });
  const { parts, glass, towers, benches } = useMemo(() => courtParts(v, cameraEnd), [v, cameraEnd]);
  const { a, lights, crowns } = useMemo(() => hall(v), [v]);
  const foot = v.sport === "football";
  useGLTF(foot ? "/assets/world/football.glb" : "/assets/world/tennis-ball.glb");
  return (
    <>
      {foot ? (
        <Stadium />
      ) : (
        <>
          <Landmarks name="court-seats" placements={benches} />
          {towers.length > 0 && <Landmarks name="padel-tower" placements={towers} />}
          <OutdoorBatch items={a} shadows={false} />
          {!!crowns.length && <OutdoorBatch items={crowns} shape="foliage" shadows={false} />}
          <OutdoorBatch items={lights} shadows={false} material={lamp} />
          <Text
            position={[0, 5, -v.depth / 2 + 0.4]}
            fontWeight={800}
            color={white}
            fontSize={1.12}
          >
            {v.label}
          </Text>
          {v.key === "republic" && (
            <Text
              position={[v.width / 2 - 6, 3, v.depth / 2 - 4]}
              rotation-y={Math.PI}
              fontSize={0.6}
            >
              KAFE • LOUNGE
            </Text>
          )}
          {[-1, 0, 1].map((i) => (
            <group key={i} position={[-5 + i * 0.42, 1.3, v.depth / 2 - 4.35]}>
              <Racket tennis={v.sport === "tennis"} />
            </group>
          ))}
        </>
      )}
      <OutdoorBatch items={parts} shadows={false} />
      {!!glass.length && <OutdoorBatch items={glass} shadows={false} material={glazing} />}
      {v.fields.map(({ x, z }, i) => (
        <group key={i} position={[x, 0, z]}>
          {!foot && (
            <>
              <Text
                position={[0, 0.085, v.sport === "tennis" ? 14 : 11.5]}
                rotation-x={-Math.PI / 2}
                fontSize={0.94}
                color={steel}
              >
                LAPANGAN {i + 1}
              </Text>
              <RigidBody type="fixed" colliders={false}>
                <CuboidCollider
                  args={[v.sport === "tennis" ? 5.5 : 5, 0.52, 0.05]}
                  position={[0, 0.52, 0]}
                />
                {v.sport === "padel" &&
                  [-1, 1].flatMap((s) => [
                    <CuboidCollider key={s} args={[5, 1.6, 0.055]} position={[0, 1.6, s * 10]} />,
                    ...[-1, 1].map((k) => (
                      <CuboidCollider
                        key={s + "-" + k}
                        args={[0.055, 1.6, 4.45]}
                        position={[s * 5, 1.6, k * 5.55]}
                      />
                    )),
                  ])}
              </RigidBody>
            </>
          )}
          <MatchView court={i} site={v} />
        </group>
      ))}
    </>
  );
}
