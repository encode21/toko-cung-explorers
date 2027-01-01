/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { Falling } from "./RoadsideProps";
import { fixture, registerFixtures, useFalls } from "./roadside";
import { LOW_QUALITY } from "../engine/quality";
import type { OutdoorPart } from "./OutdoorBatch";
import { cutoutTexture } from "./conifer";

// A cutout spray keeps individual leaf edges visible without one mesh per leaf.
function leafSpray(random: () => number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      r = 95 * Math.sqrt((i + 1) / 24);
    const x = 128 + r * Math.cos(a),
      y = 127 + r * Math.sin(a);
    ctx.strokeStyle = "#695d3e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(128, 235);
    ctx.quadraticCurveTo(128, y + 43, x, y);
    ctx.stroke();
    for (let j = 0; j < 59; j++) {
      const t = random() * 2 * Math.PI,
        length = random() * 31;
      const size = 3.1 + random() * 5.4;
      ctx.fillStyle = `hsl(${78 + random() * 33} 44% ${36 + random() * 36}%)`;
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(t) * length,
        y + Math.sin(t) * length,
        size,
        size * 0.45,
        t + random() * 0.7,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  return cutoutTexture(canvas, [126, 146, 88]);
}

function treeGeometry(trunk?: T.BufferGeometry) {
  let seed = 752;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const wood: T.BufferGeometry[] = [],
    leaves: T.BufferGeometry[] = [],
    distant: T.BufferGeometry[] = [];
  const up = new T.Vector3(0, 1, 0);
  function branch(from: T.Vector3, to: T.Vector3, base: number, tip: number) {
    const direction = to.clone().sub(from);
    const g = new T.CylinderGeometry(tip, base, direction.length(), base > 0.14 ? 9 : 5, 1, true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, direction.normalize()));
    const center = from.clone().lerp(to, 0.5);
    wood.push(g.translate(center.x, center.y, center.z));
  }
  const fork = new T.Vector3(0.06, 2.12, -0.04);
  const leader = new T.Vector3(-0.17, 4.9, 0.16);
  branch(new T.Vector3(0, -0.08, 0), fork, 0.238, 0.154);
  branch(fork, leader, 0.145, 0.048);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      r = (2.28 + 0.59 * random()) * Math.sqrt(1 - i / 12);
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const joint = new T.Vector3(x * 0.42 + random() * 0.38 - 0.19, 3.02 + i * 0.19, z * 0.51);
    const tip = new T.Vector3(x, 3.55 + i * 0.22 + random() * 0.4, z);
    branch(fork.clone().lerp(leader, i * 0.073), joint, 0.091, 0.054);
    branch(joint, tip, 0.055, 0.015);
    branch(
      joint,
      new T.Vector3(x * 0.74 - z * 0.23, tip.y + 0.36, z * 0.74 + x * 0.23),
      0.04,
      0.012,
    );
    // Crossed planes at varied angles give each bough volume from road and flyover views.
    for (let j = 0; j < 8; j++) {
      const yaw = j * 2.4 + a;
      const size = 1.88 + random() * 0.76;
      const g = new T.PlaneGeometry(size, size * 0.8, j < 3 ? 1 : 2, j < 3 ? 1 : 2);
      const p = g.getAttribute("position");
      if (j >= 3) p.setZ(4, size * 0.22);
      g.rotateZ((random() - 0.5) * 1.45);
      g.rotateX(-0.2 - random() * 1.3);
      g.rotateY(yaw);
      g.translate(x + Math.cos(yaw) * 0.6, tip.y + random() * 0.9, z + Math.sin(yaw) * 0.6);
      const tint = new T.Color().setScalar((0.58 + i * 0.07) * (0.86 + random() * 0.32));
      const normals = g.getAttribute("normal");
      for (let n = 0; n < p.count; n++) {
        const normal = new T.Vector3(
          p.getX(n) - x * 0.68,
          1.1 + (p.getY(n) - tip.y) * 0.65,
          p.getZ(n) - z * 0.68,
        ).normalize();
        normals.setXYZ(n, normal.x, normal.y, normal.z);
      }
      g.setAttribute(
        "color",
        new T.Float32BufferAttribute(Array(p.count).fill(tint.toArray()).flat(), 3),
      );
      leaves.push(g);
      // Fewer but larger sprays keep the same silhouette when the near crown takes over.
      if (j < 3) {
        const [cx, cy, cz] = [x + Math.cos(yaw) * 0.6, tip.y + 0.45, z + Math.sin(yaw) * 0.6];
        distant.push(g.clone().translate(-cx, -cy, -cz).scale(1.3, 1.3, 1.3).translate(cx, cy, cz));
      }
    }
  }
  const tree = {
    bark: mergeGeometries(trunk ? [trunk, ...wood.slice(2)] : wood)!,
    distantBark: mergeGeometries(wood.slice(0, 2))!,
    leaves: mergeGeometries(leaves)!,
    distant: mergeGeometries(distant)!,
    map: leafSpray(random),
  };
  for (const part of [...wood, ...leaves, ...distant]) part.dispose();
  return tree;
}

/** One instanced tree per spot. Near and far batches share the same crown and branch positions. */
export function BoulevardTrees({
  items: all,
  trunk,
  roadside = true,
  snow = false,
  distance = 255,
}: {
  items: OutdoorPart[];
  trunk?: T.BufferGeometry;
  roadside?: boolean;
  snow?: boolean;
  distance?: number;
}) {
  const bases = useMemo(() => all.map((t) => fixture("tree", ...t.p, 0.2 * t.s[0])), [all]);
  useEffect(() => (roadside ? registerFixtures(bases) : undefined), [roadside, bases]);
  const byId = useFalls((s) => s.byId);
  const items = useMemo(
    () => (roadside && byId.size ? all.filter((_, i) => !byId.has(bases[i]!.id)) : all),
    [all, bases, byId, roadside],
  );
  const tree = useMemo(() => treeGeometry(trunk), [trunk]);
  const trunks = useMemo(() => items.map((item) => ({ ...item, color: "#695641" })), [items]);
  useEffect(() => () => Object.values(tree).forEach((part) => part.dispose()), [tree]);
  return (
    <group name="BoulevardTrees">
      {roadside &&
        byId.size > 0 &&
        bases.map((base, i) => {
          const fall = byId.get(base.id);
          if (!fall) return null;
          const t = all[i]!;
          return (
            <Falling key={base.id} base={base} fall={fall}>
              <group position={t.p} rotation={[0, t.ry ?? 0, 0]} scale={t.s}>
                <mesh geometry={tree.bark} castShadow>
                  <meshStandardMaterial color="#695641" />
                </mesh>
                <mesh geometry={tree.leaves} castShadow>
                  <meshStandardMaterial
                    map={tree.map}
                    alphaTest={0.42}
                    side={T.DoubleSide}
                    color={t.color}
                  />
                </mesh>
              </group>
            </Falling>
          );
        })}
      <MountainNatureBatch
        name="StreetBark"
        items={trunks}
        geometry={tree.bark}
        surface="bark"
        distance={64}
        shadows={!LOW_QUALITY}
      />
      <MountainNatureBatch
        name="StreetBarkFar"
        items={trunks}
        geometry={tree.distantBark}
        surface="bark"
        minimumDistance={64}
        distance={distance}
      />
      <MountainNatureBatch
        name="StreetLeaves"
        snow={snow}
        items={items}
        geometry={tree.leaves}
        leafMap={tree.map}
        distance={64}
        wind
        shadows={!LOW_QUALITY}
      />
      <MountainNatureBatch
        name="StreetLeavesFar"
        snow={snow}
        items={items}
        geometry={tree.distant}
        leafMap={tree.map}
        minimumDistance={64}
        distance={distance}
      />
    </group>
  );
}

/** Overlapping sprays shared by hedges and the scrub on the Bromo slopes. */
export function useShrub() {
  const { geometry, map } = useMemo(() => {
    const planes = Array.from({ length: 7 }, (_, i) => {
      const angle = i * 2.4;
      return new T.PlaneGeometry(0.86, 1.06)
        .rotateX(-0.24 - (i % 3) * 0.34)
        .rotateY(angle)
        .translate(Math.sin(angle) * 0.16, (i % 3) * 0.08 - 0.08, Math.cos(angle) * 0.16);
    });
    const geometry = mergeGeometries(planes)!;
    planes.forEach((plane) => plane.dispose());
    let seed = 133;
    const map = leafSpray(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    return { geometry, map };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      map.dispose();
    },
    [geometry, map],
  );
  return { geometry, map };
}

/** Low hedges and bushes, without adding trunk collisions. */
export function Shrubs({
  items,
  snow = false,
  distance = 145,
}: {
  items: OutdoorPart[];
  snow?: boolean;
  distance?: number;
}) {
  const { geometry, map } = useShrub();
  return (
    <MountainNatureBatch
      name="Shrubs"
      snow={snow}
      items={items}
      geometry={geometry}
      leafMap={map}
      distance={distance}
      wind
      rustle
    />
  );
}
