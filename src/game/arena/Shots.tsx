/** @jsxImportSource @/game/jsx */
import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  LinearFilter,
  type InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Ray,
  Raycaster,
  type Scene,
  Vector3,
  type Camera,
} from "three";
import { eyeHeight, ground, type ArenaMap } from "../../../relay/arena-world.mjs";
import { impact, type Match } from "./store";
import { controls } from "./input";
import { sound } from "./sounds";
import { GLASS, METAL, WOOD, panesOf, setBroken, setCover, type Pane } from "./surface";

type Bit = { p: Vector3; v: Vector3; q: Quaternion; age: number; life: number; size: number };
const COUNT = {
  streak: 36,
  spark: 150,
  puff: 64,
  soot: 40,
  hole: 64,
  cut: 160,
  shard: 128,
  shell: 24,
  flash: 10,
  flare: 40,
  ring: 4,
  scorch: 8,
};
type Kind = keyof typeof COUNT;
type Pools = Record<Kind, { bits: Bit[]; next: number }>;
export type Eject = (camera: Camera) => void;

const FAR = 1e9;
const Z = new Vector3(0, 0, 1);
const FLAT = new Quaternion().setFromUnitVectors(Z, new Vector3(0, 1, 0));
const hidden = new Matrix4().makeScale(0, 0, 0);
const tint = new Color(),
  matrix = new Matrix4(),
  scale = new Vector3(),
  spin = new Quaternion(),
  at = new Vector3();
const DUST = "#cdbfa8",
  HOLE = "#1c1714";
const ember = new Color("#ff8124"),
  cold = new Color(HOLE);
const metal = /^(bus|car|container|stack|jeep|rail|freight)$/;
const wood = /^(crates?|kiosk|perahu|joglo|honai|gadang|tongkonan)$/;
/** What flies off a surface: metal throws sparks, wood splinters, the rest crumbles to dust. */
function surface(kind: string | undefined, field: string | undefined) {
  if (kind && metal.test(kind)) return { dust: "#9ba0a4", chip: "#ffd98a", chips: 10, hot: true };
  if (kind && wood.test(kind)) return { dust: "#b08a5e", chip: "#8a5b30", chips: 6, hot: false };
  if (field === "redrock") return { dust: "#c98d63", chip: "#8f5637", chips: 6, hot: false };
  return { dust: DUST, chip: "#8f877b", chips: 6, hot: false };
}
const scatter = (n: number) => (Math.random() - 0.5) * 2 * n;

// A hot centre fading through orange into transparent edges, shared by all blast sprites.
const glow = new Uint8Array(32 * 32 * 4);
for (let i = 0; i < 32 * 32; i++) {
  const t = Math.max(0, 1 - Math.hypot((i % 32) - 15.5, (i >> 5) - 15.5) / 16);
  glow.set([255, 175 * t ** 4, 100 * t ** 9, 255 * t * t], i * 4);
}

// Dust and smoke: soft lumps around a denser middle.
export const PUFF = 64;
export const smoke = new Uint8Array(PUFF * PUFF * 4);
for (let i = 0; i < PUFF * PUFF; i++) {
  const x = ((i % PUFF) + 0.5) / PUFF - 0.5,
    y = ((i / PUFF) | 0) / PUFF - 0.5;
  let clear = 1;
  for (let n = 0; n < 11; n++) {
    const a = n * 2.4,
      r = 0.075 * Math.sqrt(n);
    const d = Math.hypot(x - Math.sin(a) * r, y - Math.cos(a) * r) / (0.15 + 0.035 * ((n * 3) % 4));
    clear *= 1 - 0.6 * Math.max(0, 1 - d * d) ** 1.5;
  }
  const rim = Math.min(1, Math.max(0, 0.5 - Math.hypot(x, y)) * 9);
  smoke.set([255, 255, 255, 255 * (1 - clear) * rim], i * 4);
}

/** The relay only stops bullets on boxes. Here they also stop on the floor and the outer wall. */
function land(from: Vector3, to: Vector3, map: ArenaMap) {
  const dir = to.clone().sub(from);
  let t = 1;
  const normal = new Vector3();
  let kind: string | undefined;
  const cut = (at: number, x: number, y: number, z: number) => {
    if (at < 0 || at >= t) return;
    t = at;
    normal.set(x, y, z);
  };
  if (dir.y < 0) cut(-from.y / dir.y, 0, 1, 0);
  if (dir.x) cut((Math.sign(dir.x) * map.wall - from.x) / dir.x, -Math.sign(dir.x), 0, 0);
  if (dir.z) cut((Math.sign(dir.z) * map.depth - from.z) / dir.z, 0, 0, -Math.sign(dir.z));
  const point = from.clone().addScaledVector(dir, t);
  if (t === 1)
    for (const b of map.boxes) {
      const x = (point.x - b.x) / b.w,
        high = b.h - (b.from ?? 0),
        y = (point.y - b.h + high / 2) / high,
        z = (point.z - b.z) / b.d;
      const gaps = [
        [(0.5 - Math.abs(x)) * b.w, Math.sign(x), 0, 0],
        [(0.5 - Math.abs(y)) * high, 0, Math.sign(y), 0],
        [(0.5 - Math.abs(z)) * b.d, 0, 0, Math.sign(z)],
      ] as const;
      // On the surface: no side more than a hair outside, one side right at the edge.
      if (gaps.some((g) => g[0] < -0.03)) continue;
      const face = gaps.reduce((a, c) => (c[0] < a[0] ? c : a));
      if (face[0] >= 0.03) continue;
      normal.set(face[1], face[2], face[3]);
      kind = b.kind;
    }
  return { point, kind, normal: normal.lengthSq() ? normal : null };
}

function models(scene: Scene) {
  const meshes: Mesh[] = [];
  scene.traverseVisible((o) => {
    if (o instanceof Mesh && o.geometry.getAttribute("surface")) meshes.push(o);
  });
  return meshes;
}
const bullet = new Ray(),
  spot = new Vector3();
/** The first pane on the way to where a bullet lands. Windows lie a little behind the collider. */
function glassOn(scene: Scene, from: Vector3, to: Vector3) {
  bullet.origin.copy(from);
  bullet.direction.copy(to).sub(from).normalize();
  let far = from.distanceTo(to) + 0.5;
  let hit: { mesh: Mesh; pane: Pane; point: Vector3 } | null = null;
  for (const mesh of models(scene))
    for (const pane of panesOf(mesh.geometry))
      for (let i = 0; i < pane.corners.length; i += 3) {
        const { corners } = pane;
        if (!bullet.intersectTriangle(corners[i]!, corners[i + 1]!, corners[i + 2]!, false, spot))
          continue;
        const away = spot.distanceTo(from);
        if (away >= far) continue;
        far = away;
        hit = { mesh, pane, point: spot.clone() };
      }
  return hit;
}
const blade = new Raycaster();
/** What the blade really touches: colliders know nothing about windows and door panels. */
function touch(scene: Scene, from: Vector3, to: Vector3) {
  blade.set(from, to.clone().sub(from).normalize());
  blade.far = from.distanceTo(to) + 0.5;
  const [hit] = blade.intersectObjects(models(scene), false);
  if (!hit?.face) return null;
  return {
    point: hit.point,
    normal: hit.face.normal.clone().transformDirection(hit.object.matrixWorld),
    kind: (hit.object as Mesh).geometry.getAttribute("surface").getX(hit.face.a),
  };
}
/** Tracers, sparks, dust, bullet holes, shells, muzzle flashes and blasts in thirteen draw calls. */
export function Shots({
  m,
  eyes,
  self,
  eject,
}: {
  m: Match;
  /** Whose view the camera follows. */
  eyes: string | undefined;
  self: boolean;
  eject: RefObject<Eject | null>;
}) {
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const meshes = useRef<Partial<Record<Kind, InstancedMesh | null>>>({});
  const seen = useRef(0);
  const shown = useRef<ArenaMap | null>(null);
  const broken = useRef<[Mesh["geometry"], Pane][]>([]);
  const pools = useMemo(() => {
    const make = (n: number) => ({
      next: 0,
      bits: Array.from({ length: n }, () => ({
        p: new Vector3(),
        v: new Vector3(),
        q: new Quaternion(),
        age: FAR,
        life: 0,
        size: 1,
      })),
    });
    return Object.fromEntries(
      Object.entries(COUNT).map(([k, n]) => [k, make(n)]),
    ) as unknown as Pools;
  }, []);
  const add = useCallback(
    (kind: Kind, p: Vector3, life: number, size: number, color?: string) => {
      const pool = pools[kind];
      const i = pool.next;
      pool.next = (i + 1) % pool.bits.length;
      const bit = pool.bits[i]!;
      bit.p.copy(p);
      bit.v.set(0, 0, 0);
      bit.q.identity();
      bit.age = 0;
      bit.life = life;
      bit.size = size;
      // A reused slot must not keep the colour of its last owner.
      if (!color && kind === "puff") color = DUST;
      if (!color && kind === "soot") color = "#3b332d";
      if (color) {
        tint.set(color);
        // Hot sparks are brighter than white, chips and dust are not.
        if (kind === "spark" && tint.r > 0.99) tint.multiplyScalar(3);
        meshes.current[kind]?.setColorAt(i, tint);
      }
      return bit;
    },
    [pools],
  );
  const map = m.map;
  useEffect(() => {
    // A new game counts effects from one again.
    seen.current = 0;
    shown.current = null;
    for (const pool of Object.values(pools)) for (const bit of pool.bits) bit.age = FAR;
    // The windows are whole again as well.
    const gone = broken.current;
    return () => gone.splice(0).forEach(([geometry, pane]) => setBroken(geometry, pane, false));
  }, [m.game, m.round, pools]);
  useEffect(() => {
    for (const e of m.effects) {
      if (e.id <= seen.current) continue;
      seen.current = e.id;
      if (e.kind === "splash" && e.actor !== eyes) {
        const strength = 0.5 + Math.min(1, (e.amount ?? 0) / 90) * 0.5;
        const hit = new Vector3(e.x, e.y, e.z);
        add("flare", hit, 0.31, 2.4 * strength);
        for (let i = 0; i < 5; i++) {
          const a = i * 2.4;
          add(
            "flare",
            at.set(Math.sin(a) * 0.34, Math.cos(a) * 0.42, 0).add(hit),
            0.28 + i * 0.026,
            1.24 * strength,
          ).v.set(Math.sin(e.yaw ?? 0) * 1.8, 0.5 + i * 0.23, Math.cos(e.yaw ?? 0) * 1.8);
        }
        for (let i = 0; i < 14; i++) {
          const a = (e.yaw ?? 0) + scatter(1.8);
          const speed = (2 + Math.random() * 4) * strength;
          const spark = add(
            "spark",
            hit,
            0.23 + Math.random() * 0.23,
            0.089 * strength,
            i % 2 ? "#ff742b" : "#fff2ac",
          );
          spark.v.set(Math.sin(a) * speed, scatter(3.1) + 1.7, Math.cos(a) * speed);
          spark.q.setFromUnitVectors(Z, at.copy(spark.v).normalize());
        }
        for (let i = 0; i < 3; i++)
          add("puff", hit, 0.58, 0.37 * strength).v.set(
            scatter(1.4),
            1 + Math.random(),
            scatter(1.4),
          );
      }
      if (e.kind === "boom" || e.kind === "blast") {
        const big = e.kind === "blast" ? 2.2 : 1;
        const core = new Vector3(e.x, e.y + 0.4, e.z);
        // One white-hot frame, then fire, then black smoke that hangs over the scorched ground.
        add("flare", core, 0.11, 13 * big);
        add("scorch", at.set(e.x, ground(e, map) + 0.03, e.z), 16, 1.9 * big);
        for (let n = 14; n--;) {
          const a = Math.random() * Math.PI * 2,
            r = Math.random() * 0.9 * big;
          at.set(Math.sin(a) * r, Math.random() * 1.1 * big, Math.cos(a) * r).add(core);
          add("soot", at, 1.5 + Math.random() * 1.4, (0.55 + Math.random() * 0.5) * big).v.set(
            Math.sin(a) * 0.9,
            0.8 + Math.random() * 1.1,
            Math.cos(a) * 0.9,
          );
        }
        add("flare", core, 0.32 * big, 5.3 * big);
        add("ring", at.set(e.x, ground(e, map) + 0.06, e.z), 0.42, 6.5 * big);
        if (self) {
          const near = 1 - camera.position.distanceTo(core) / (15 * big);
          impact.power = Math.max(impact.power, 0.085 * near);
        }
        // Heavy bits of the ground, thrown wide.
        for (let n = 12; n--;)
          add("spark", core, 0.8 + Math.random() * 0.4, 0.065 * big, "#463c34").v.set(
            scatter(7),
            4 + Math.random() * 5,
            scatter(7),
          );
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI * 0.5 + 0.38;
          const lobe = at.set(Math.sin(a) * 0.54, (i % 2) * 0.35, Math.cos(a) * 0.54);
          add("flare", lobe.multiplyScalar(big).add(core), 0.38 * big, 3.5 * big).v.set(
            Math.sin(a) * 1.6,
            1.2 + i * 0.6,
            Math.cos(a) * 1.6,
          );
        }
        for (let n = 34; n--;) {
          const color = n % 3 ? "#ff9a3c" : "#ffe08a";
          const spark = add("spark", core, 0.5 + Math.random() * 0.4, 0.075 * big, color);
          spark.v.set(scatter(9), 3 + Math.random() * 6, scatter(9));
          spark.q.setFromUnitVectors(Z, at.copy(spark.v).normalize());
        }
        for (let n = 12; n--;)
          add("puff", core, 0.9 + Math.random() * 0.5, (0.7 + Math.random() * 0.6) * big).v.set(
            scatter(2.4) * big,
            0.6 + Math.random() * 1.6,
            scatter(2.4) * big,
          );
      }
      const p = m.players.find((v) => v.id === e.actor);
      if (e.kind === "scratch" && p) {
        const eye = new Vector3(p.x, p.y + eyeHeight(p), p.z);
        const hit = touch(scene, eye, at.set(e.x, e.y, e.z));
        if (!hit) continue;
        const { point, normal, kind } = hit;
        const glass = kind === GLASS,
          hot = kind === METAL;
        const flat = new Quaternion().setFromUnitVectors(Z, normal);
        const color = glass ? "#d5e6ea" : hot ? "#c9ced1" : kind === WOOD ? "#c79a66" : "#a59c8d";
        /** A thin line on the surface, from one spot to another, in metres from the hit. */
        const line = (x0: number, y0: number, x1: number, y1: number, width: number) => {
          at.set((x0 + x1) / 2, (y0 + y1) / 2, 0.012)
            .applyQuaternion(flat)
            .add(point);
          const cut = add("cut", at, 20, 1, color);
          cut.v.set(Math.hypot(x1 - x0, y1 - y0), width, 1);
          cut.q.copy(flat).multiply(spin.setFromAxisAngle(Z, Math.atan2(y1 - y0, x1 - x0)));
        };
        if (glass) {
          // Cracks run out from the hit, with a broken ring around it.
          const rays = Array.from({ length: 8 }, (_, i) => {
            const a = (i + Math.random() * 0.7) * (Math.PI / 4),
              r = 0.09 + Math.random() * 0.06;
            return { a, x: Math.cos(a) * r, y: Math.sin(a) * r };
          });
          rays.forEach(({ a, x, y }, i) => {
            const r = 0.12 + Math.random() * 0.2,
              bend = a + scatter(0.4),
              next = rays[(i + 1) % rays.length]!;
            line(0, 0, x, y, 0.014);
            line(x, y, x + Math.cos(bend) * r, y + Math.sin(bend) * r, 0.01);
            line(x, y, next.x, next.y, 0.008);
          });
        } else {
          const a = (Math.random() < 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.4);
          for (let i = 0; i < 3; i++) {
            const x = Math.cos(a) * (0.2 - i * 0.05),
              y = Math.sin(a) * (0.2 - i * 0.05),
              off = (i - 1) * 0.035;
            line(-x, off - y, x, off + y, 0.016 - i * 0.003);
          }
        }
        const chip = glass ? "#cfe3e8" : hot ? "#ffd98a" : color;
        for (let n = glass ? 16 : hot ? 12 : 5; n--;) {
          const bit = add("spark", point, 0.3 + Math.random() * 0.3, hot ? 0.03 : 0.045, chip);
          bit.v
            .copy(normal)
            .multiplyScalar(1 + Math.random() * 2)
            .add(at.set(scatter(1.8), scatter(1.5) + 0.6, scatter(1.8)));
          if (hot) bit.q.setFromUnitVectors(Z, at.copy(bit.v).normalize());
        }
        const right = scale.set(1, 0, 0).applyQuaternion(camera.quaternion);
        sound(glass ? "crack" : "scratch", 0, e.actor === eyes, {
          distance: camera.position.distanceTo(point),
          pan: Math.max(-1, Math.min(1, at.copy(point).sub(camera.position).dot(right) / 8)),
        });
      }
      if (!e.ends || !p) continue;
      const from = new Vector3();
      const own = e.actor === eyes;
      if (own) {
        const aim = self && controls.aim;
        from.set(aim ? 0 : 0.25, aim ? -0.13 : -0.19, -1.15);
        from.applyQuaternion(camera.quaternion).add(camera.position);
        // Smoke curls off the barrel, but never across the sights.
        if (!aim)
          add("puff", from, 0.55, 0.05 + Math.random() * 0.03, "#dcdcdc").v.set(
            scatter(0.25),
            0.55,
            scatter(0.25),
          );
      } else {
        const flat = Math.cos(p.pitch) * 0.75;
        from.set(
          p.x + Math.sin(p.yaw) * flat + Math.cos(p.yaw) * 0.2,
          p.y + eyeHeight(p) - 0.3 + Math.sin(p.pitch) * 0.75,
          p.z - Math.cos(p.yaw) * flat + Math.sin(p.yaw) * 0.2,
        );
        add("flash", from, 0.06, 0.22 + Math.random() * 0.1);
        add("flare", from, 0.07, 0.9 + Math.random() * 0.3);
        // A round that snaps past your head.
        const me = self && m.players.find((v) => v.id === eyes);
        const [end] = e.ends;
        if (me && me.hp > 0 && me.team !== p.team && end && e.to !== me.id) {
          const path = at.set(end[0], end[1], end[2]).sub(from);
          const far = path.length() || 1;
          path.divideScalar(far);
          const gap = camera.position.clone().sub(from);
          const along = gap.dot(path);
          gap.addScaledVector(path, -along);
          if (along > 2 && along < far && gap.length() < 1.7) {
            const right = scale.set(1, 0, 0).applyQuaternion(camera.quaternion);
            sound("whizz", 0, false, {
              distance: gap.length(),
              pan: -Math.sign(gap.dot(right)) * Math.min(1, gap.length()),
            });
          }
        }
      }
      for (const [x, y, z, body] of e.ends) {
        const { point, normal, kind } = land(from, at.set(x, y, z), map);
        const path = point.clone().sub(from);
        const length = path.length();
        if (length > 1) {
          const streak = add("streak", from, Math.max(0.045, length / 260), length);
          streak.v.copy(path.divideScalar(length));
          streak.q.setFromUnitVectors(Z, streak.v);
        }
        const few = e.ends.length > 1;
        if (body) {
          for (let n = few ? 3 : 9; n--;)
            add(
              "spark",
              point,
              0.3 + Math.random() * 0.15,
              0.075,
              e.head ? "#ffd23c" : "#ff7a52",
            ).v.set(scatter(3), 1 + scatter(2.4), scatter(3));
          continue;
        }
        const glass = glassOn(scene, from, point);
        if (glass) {
          if (glass.pane.broken) continue;
          setBroken(glass.mesh.geometry, glass.pane, true);
          broken.current.push([glass.mesh.geometry, glass.pane]);
          const { corners } = glass.pane;
          const out = new Vector3()
            .subVectors(corners[1]!, corners[0]!)
            .cross(at.subVectors(corners[2]!, corners[0]!))
            .normalize();
          // Seen from its back it is a window onto the bright sky, where pale pieces would not show.
          const sky = out.dot(bullet.direction) > 0;
          if (sky) out.negate();
          const flat = new Quaternion().setFromUnitVectors(Z, out);
          const middle = corners
            .reduce((sum, v) => sum.add(v), new Vector3())
            .divideScalar(corners.length);
          // Pieces drop out of the whole pane, and splinters stay behind in the frame.
          for (let n = 0; n < 26; n++) {
            const i = Math.floor(Math.random() * (corners.length / 3)) * 3,
              u = Math.random(),
              v = Math.random() * (1 - u);
            at.copy(corners[i]!)
              .multiplyScalar(1 - u - v)
              .addScaledVector(corners[i + 1]!, u)
              .addScaledVector(corners[i + 2]!, v);
            const color = sky ? "#5f8796" : n % 3 ? "#cfe3e8" : "#8fb0ba";
            add("spark", at, 0.45 + Math.random() * 0.45, 0.05 + Math.random() * 0.07, color)
              .v.copy(out)
              .multiplyScalar(0.6 + Math.random() * 2)
              .add(at.set(scatter(1), scatter(0.8), scatter(1)));
          }
          for (let i = 0; i < corners.length; i++) {
            const a = corners[i]!,
              b = corners[i % 3 === 2 ? i - 2 : i + 1]!;
            // The side two triangles share runs through the middle and is no edge.
            const shared = corners.some(
              (v, k) =>
                Math.floor(k / 3) !== Math.floor(i / 3) &&
                v.distanceTo(b) < 0.001 &&
                corners[k % 3 === 2 ? k - 2 : k + 1]!.distanceTo(a) < 0.001,
            );
            if (shared) continue;
            for (let n = 0; n < 4; n++) {
              const root = new Vector3().lerpVectors(a, b, (n + 0.2 + Math.random() * 0.6) / 4);
              const tip = middle.clone().sub(root);
              tip.setLength(Math.min(tip.length() * 0.5, 0.16 + Math.random() * 0.24));
              const splinter = add(
                "shard",
                at.copy(tip).divideScalar(3).add(root).addScaledVector(out, 0.012),
                20,
                1,
                sky ? "#6f98a6" : "#bcd3da",
              );
              splinter.v.set(tip.length() / 0.75, 0.1 + Math.random() * 0.12, 1);
              tip.applyQuaternion(spin.copy(flat).invert());
              splinter.q.copy(flat).multiply(spin.setFromAxisAngle(Z, Math.atan2(tip.y, tip.x)));
            }
          }
          const right = scale.set(1, 0, 0).applyQuaternion(camera.quaternion);
          sound("shatter", 0, false, {
            distance: camera.position.distanceTo(glass.point),
            pan: Math.max(
              -1,
              Math.min(1, at.copy(glass.point).sub(camera.position).dot(right) / 8),
            ),
          });
        } else if (normal) {
          const { dust, chip, chips, hot } = surface(kind, m.field);
          for (let n = few ? 2 : chips; n--;) {
            const bit = add("spark", point, 0.2 + Math.random() * 0.25, hot ? 0.03 : 0.036, chip);
            bit.v
              .copy(normal)
              .multiplyScalar(2.5 + Math.random() * (hot ? 5 : 2))
              .add(at.set(scatter(2.2), scatter(2.2) + 0.8, scatter(2.2)));
            // Sparks stretch along their flight, chips tumble as they are.
            if (hot) bit.q.setFromUnitVectors(Z, at.copy(bit.v).normalize());
          }
          add("puff", point, hot ? 0.35 : 0.65, (few ? 0.12 : 0.19) * (hot ? 0.6 : 1), dust)
            .v.copy(normal)
            .multiplyScalar(0.9);
          if (kind === "masonry" || kind === "pier" || kind === "lintel") {
            // Short radial cracks share the scratch pool with knife marks.
            spin.setFromUnitVectors(Z, normal);
            for (let i = 0; i < 3; i++) {
              const angle = i * 2.1 + scatter(0.9),
                r = 0.054 + Math.random() * 0.063;
              at.set(r * Math.cos(angle), r * Math.sin(angle), 0.047)
                .applyQuaternion(spin)
                .add(point);
              const crack = add("cut", at, 14, 1, "#3d3028");
              crack.q.setFromAxisAngle(Z, angle).premultiply(spin);
              crack.v.set(2 * r, 0.016, 1);
            }
          }
          add(
            "hole",
            at.copy(point).addScaledVector(normal, 0.012),
            14,
            0.042 + Math.random() * 0.024,
          ).q.setFromUnitVectors(Z, normal);
        }
      }
    }
  }, [m, eyes, self, camera, scene, map, add]);
  eject.current = (cam) => {
    at.set(0.2, -0.16, -0.62).applyQuaternion(cam.quaternion).add(cam.position);
    const shell = add("shell", at, 1.1, 1);
    shell.v
      .set(1.9 + Math.random(), 1.7 + Math.random(), scatter(0.5))
      .applyQuaternion(cam.quaternion);
  };
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    // Apply the displayed snapshot, including replays or a field that finished loading late.
    if (m.field === "redrock" && shown.current !== map) {
      const meshes = models(scene);
      if (meshes.length) {
        for (const mesh of meshes) setCover(mesh.geometry, m.broken);
        for (const b of shown.current?.boxes ?? []) {
          if (map.boxes.includes(b)) continue;
          const bottom = b.from ?? 0;
          // Bullet holes and knife cuts cannot hang in the air after their wall falls.
          for (const pool of [pools.hole, pools.cut])
            for (const bit of pool.bits)
              if (
                bit.age !== FAR &&
                Math.abs(bit.p.x - b.x) < b.w / 2 + 0.2 &&
                Math.abs(bit.p.z - b.z) < b.d / 2 + 0.2 &&
                bit.p.y >= bottom - 0.1 &&
                bit.p.y <= b.h + 0.2
              )
                bit.age = bit.life;
          const distance = camera.position.distanceTo(at.set(b.x, (bottom + b.h) / 2, b.z));
          if (distance > 45) continue;
          const brick = b.kind === "masonry";
          const count = distance > 22 ? 8 : 24;
          for (let i = 0; i < count; i++) {
            at.set(
              b.x + scatter(b.w / 2),
              bottom + Math.random() * (b.h - bottom),
              b.z + scatter(b.d / 2),
            );
            const chunk = add(
              "spark",
              at,
              0.66 + Math.random() * 0.5,
              0.22 + Math.random() * 0.29,
              brick ? (i % 2 ? "#8e4731" : "#b46646") : i % 2 ? "#786c5a" : "#b0a288",
            );
            chunk.v.set(scatter(1.85), scatter(1.3), scatter(1.85));
            chunk.q.setFromAxisAngle(Z, scatter(Math.PI));
            if (i % 4 === 0)
              add(
                "puff",
                at,
                0.72 + Math.random() * 0.45,
                0.84,
                brick ? "#ca9776" : "#c6b79d",
              ).v.set(scatter(0.69), 0.45, scatter(0.69));
          }
          if (!b.from)
            sound("collapse", 0, false, {
              distance,
              pan: Math.max(
                -1,
                Math.min(
                  1,
                  at
                    .set(b.x, 0, b.z)
                    .sub(camera.position)
                    .dot(scale.set(1, 0, 0).applyQuaternion(camera.quaternion)) / 8,
                ),
              ),
            });
        }
        shown.current = map;
      }
    }
    for (const kind of Object.keys(COUNT) as Kind[]) {
      const mesh = meshes.current[kind];
      if (!mesh) continue;
      let busy = false;
      pools[kind].bits.forEach((b, i) => {
        if (b.age === FAR) return;
        busy = true;
        b.age += dt;
        if (b.age >= b.life) {
          b.age = FAR;
          mesh.setMatrixAt(i, hidden);
          return;
        }
        const k = b.age / b.life;
        if (kind === "streak") {
          // A short bright dash that runs down the line of fire.
          const dash = Math.min(b.size, 4.5);
          const head = Math.min(b.size, k * (b.size + dash)),
            tail = Math.max(0, k * (b.size + dash) - dash);
          matrix.compose(
            at.copy(b.p).addScaledVector(b.v, (head + tail) / 2),
            b.q,
            scale.set(0.022, 0.022, Math.max(0.01, head - tail)),
          );
        } else if (kind === "hole") {
          matrix.compose(b.p, b.q, scale.setScalar(b.size * Math.min(1, (1 - k) * 8)));
          // The rim glows for a moment, then stays black.
          if (b.age < 0.5)
            mesh.setColorAt(i, tint.lerpColors(ember, cold, Math.min(1, b.age / 0.3)));
        } else if (kind === "cut" || kind === "shard") {
          at.set(b.v.x, b.v.y * Math.min(1, (1 - k) * 8), 1);
          matrix.compose(b.p, b.q, at);
        } else if (kind === "scorch") {
          matrix.compose(b.p, FLAT, scale.setScalar(b.size * Math.min(1, (1 - k) * 5)));
        } else if (kind === "ring") {
          const spread = 1 - (1 - k) ** 3;
          matrix.compose(b.p, FLAT, scale.setScalar(Math.max(0.01, b.size * spread)));
          mesh.setColorAt(i, tint.set("#ffbf80").multiplyScalar((1 - k) ** 2 * 0.3));
        } else if (kind === "flare") {
          b.p.addScaledVector(b.v, dt);
          matrix.compose(b.p, camera.quaternion, scale.setScalar(b.size * (1 - k * k)));
        } else if (kind === "flash") {
          matrix.compose(b.p, camera.quaternion, scale.setScalar(b.size * (1 - k * 0.6)));
        } else {
          const cloud = kind === "puff" || kind === "soot";
          if (!cloud) b.v.y -= 11 * dt;
          else if (kind === "soot") b.v.multiplyScalar(Math.exp(-dt * 0.9));
          b.p.addScaledVector(b.v, dt);
          if (kind === "shell") {
            const floor = ground(b.p, map) + 0.03;
            if (b.p.y < floor) {
              b.p.y = floor;
              b.v.set(b.v.x * 0.5, Math.abs(b.v.y) * 0.35, b.v.z * 0.5);
            }
            spin.setFromAxisAngle(Z, dt * 16);
            b.q.multiply(spin);
            matrix.compose(b.p, b.q, scale.setScalar(1));
          } else {
            const size = cloud
              ? b.size * 3 * Math.sin(Math.PI * (0.2 + k * 0.8))
              : b.size * (1 - k);
            scale.setScalar(size);
            if (cloud) b.q.copy(camera.quaternion);
            if (kind === "spark" && b.size >= 0.22) {
              scale.set(size, size * 0.57, size * 0.8);
              b.q.multiply(spin.setFromAxisAngle(Z, dt * 5));
            } else if (kind === "spark" && b.q.w !== 1)
              scale.set(size * 0.46, size * 0.46, size * 3.6);
            matrix.compose(b.p, b.q, scale);
          }
        }
        mesh.setMatrixAt(i, matrix);
      });
      mesh.visible = busy;
      if (!busy) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });
  const pool = (kind: Kind) => ({
    ref: (mesh: InstancedMesh | null) => {
      if (mesh && meshes.current[kind] !== mesh)
        for (let i = 0; i < COUNT[kind]; i++) mesh.setMatrixAt(i, hidden);
      meshes.current[kind] = mesh;
    },
    args: [undefined, undefined, COUNT[kind]] as [undefined, undefined, number],
    frustumCulled: false,
    visible: false,
  });
  return (
    <>
      <instancedMesh {...pool("streak")}>
        <boxGeometry />
        <meshBasicMaterial
          color="#ffe3a0"
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh {...pool("spark")}>
        <boxGeometry />
        <meshBasicMaterial />
      </instancedMesh>
      <instancedMesh {...pool("flare")}>
        <planeGeometry />
        <meshBasicMaterial
          transparent
          blending={AdditiveBlending}
          toneMapped={false}
          depthWrite={false}
        >
          <dataTexture attach="map" args={[glow, 32, 32]} magFilter={LinearFilter} needsUpdate />
        </meshBasicMaterial>
      </instancedMesh>
      <instancedMesh {...pool("puff")}>
        <planeGeometry />
        <meshBasicMaterial transparent opacity={0.5} depthWrite={false}>
          <dataTexture
            attach="map"
            args={[smoke, PUFF, PUFF]}
            magFilter={LinearFilter}
            needsUpdate
          />
        </meshBasicMaterial>
      </instancedMesh>
      <instancedMesh {...pool("soot")}>
        <planeGeometry />
        <meshBasicMaterial transparent opacity={0.72} depthWrite={false}>
          <dataTexture
            attach="map"
            args={[smoke, PUFF, PUFF]}
            magFilter={LinearFilter}
            needsUpdate
          />
        </meshBasicMaterial>
      </instancedMesh>
      <instancedMesh {...pool("scorch")}>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial
          color="#17110d"
          transparent
          opacity={0.75}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
        >
          <dataTexture
            attach="map"
            args={[smoke, PUFF, PUFF]}
            magFilter={LinearFilter}
            needsUpdate
          />
        </meshBasicMaterial>
      </instancedMesh>
      <instancedMesh {...pool("hole")}>
        <circleGeometry args={[1, 8]} />
        <meshBasicMaterial polygonOffset polygonOffsetFactor={-2} />
      </instancedMesh>
      <instancedMesh {...pool("cut")}>
        {/* A diamond: every line runs out into a point. */}
        <circleGeometry args={[0.5, 4]} />
        <meshBasicMaterial polygonOffset polygonOffsetFactor={-2} />
      </instancedMesh>
      <instancedMesh {...pool("shard")}>
        {/* A triangle with its broad side on the frame. */}
        <circleGeometry args={[0.5, 3]} />
        <meshBasicMaterial polygonOffset polygonOffsetFactor={-2} />
      </instancedMesh>
      <instancedMesh {...pool("ring")}>
        <ringGeometry args={[0.94, 1, 48]} />
        <meshBasicMaterial blending={AdditiveBlending} transparent depthWrite={false} />
      </instancedMesh>
      <instancedMesh {...pool("shell")}>
        <cylinderGeometry args={[0.0045, 0.0045, 0.021, 6]} />
        <meshStandardMaterial color="#d8a13c" metalness={0.5} roughness={0.35} />
      </instancedMesh>
      <instancedMesh {...pool("flash")}>
        <octahedronGeometry />
        <meshBasicMaterial
          color="#ffc04d"
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}
