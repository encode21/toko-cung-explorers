/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  MeshBasicMaterial,
  Object3D,
  SRGBColorSpace,
} from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { OutdoorBatch, type OutdoorPart } from "@/game/world/OutdoorBatch";
import { LOW_QUALITY } from "@/game/engine/quality";
import type { Site } from "./layout";
import { slab } from "./parts";

const steel = "#1c2330",
  concrete = "#525961",
  ink = "#122346",
  white = "#efeee6";
const lit = new MeshBasicMaterial({ toneMapped: false });
const sides = [-1, 1];
const roof = (z: number) => 16.25 - Math.abs(z) * 0.24;
const standLength = 39.6;
const standStart = 11.4;
const banners = [-4, -3, -2, -1, 1, 2, 3, 4].map((i) => {
  const x = Math.sign(i) * (1.1 + Math.abs(i) * 2.92);
  return { x, y: roof(x) - 4.38, blue: !!(i % 2) };
});

// All roof members, window mullions and lamps are instanced. Only the light
// sources have a separate unlit material, regardless of how many fixtures are visible.
function structure(w: number, d: number) {
  const parts: OutdoorPart[] = [],
    lamps: OutdoorPart[] = [],
    glow: number[] = [];
  const beam = (
    x: number,
    z1: number,
    y1: number,
    z2: number,
    y2: number,
    r: number,
    color = steel,
  ) => {
    parts.push({
      ...slab(
        [x, (y1 + y2) / 2, (z1 + z2) / 2],
        [r, r, Math.hypot(y2 - y1, z2 - z1) + 0.025],
        color,
      ),
      rx: -Math.atan2(y2 - y1, z2 - z1),
    });
  };
  for (const s of sides) {
    // Continuous gables behind the seating, clerestory glazing over the baselines.
    parts.push(
      slab([s * w, 8, 0], [0.32, 16.5, 2 * d], "#343843"),
      slab([0, 5.1, s * d], [2 * w, 10.2, 0.32], "#e0dfd8"),
      slab([0, 1.58, s * (d - 0.19)], [2 * w, 3.16, 0.1], ink),
      slab([0, 3.16, s * (d - 0.2)], [2 * w, 0.085, 0.15], "#008bba"),
      slab([0, 8.33, s * (d - 0.2)], [2 * w, 1.55, 0.14], steel),
      slab([0, 7.53, s * (d - 0.26)], [2 * w, 0.13, 0.27], concrete),
    );
    for (let i = -4; i <= 4; i++) {
      const x = i * 5;
      parts.push(slab([x, 5, s * (d - 0.29)], [0.28, 10, 0.28], concrete));
      if (i < 4)
        for (let j = 0; j < 4; j++)
          lamps.push(
            slab(
              [x + 0.78 + 1.15 * j, 8.32, s * (d - 0.3)],
              [1.065, 1.28, 0.035],
              ["#8cabbf", "#abc3cc", "#bed1d7"][(i + j + 6) % 3]!,
            ),
          );
    }
    // Banner rails and suspension cables on both sides of the hall.
    for (const { x, y } of [...banners, { x: 0, y: 11.63 }]) {
      const half = x === 0 ? 1.71 : 1.085;
      const top = y + (x === 0 ? 1.14 : 2.175);
      parts.push(slab([s * 17.74, top, x], [0.055, 0.065, half * 2 + 0.12], steel));
      for (const k of sides) {
        const z = x + k * (half - 0.07);
        parts.push(slab([s * 17.74, (top + roof(z)) / 2, z], [0.027, roof(z) - top, 0.027], steel));
      }
    }
    // Exit doors and floor-level service gates.
    for (const x of [-16, -10, 10, 16]) {
      const z = s * (d - 0.32);
      parts.push(slab([x, 1.33, z], [3, 2.66, 0.19], steel));
      for (const side of sides) {
        parts.push(
          slab([x + side * 0.68, 1.24, z - s * 0.105], [1.31, 2.48, 0.06], "#647182"),
          slab([x + side * 0.68, 1.7, z - s * 0.15], [0.8, 0.54, 0.04], "#324352"),
          slab([x + side * 0.68, 1.05, z - s * 0.15], [1.08, 0.055, 0.07], white),
        );
      }
      lamps.push(slab([x, 2.86, z - s * 0.04], [0.92, 0.24, 0.07], "#59edac"));
    }
    const tilt = s * Math.atan(0.24);
    parts.push({
      ...slab(
        [0, roof(d / 2), (s * d) / 2],
        [2 * w + 0.3, 0.23, Math.hypot(d, d * 0.24) + 0.22],
        "#8e9399",
      ),
      rx: tilt,
    });
    for (let i = 0; i < 26; i++) {
      const z = (i + 0.5) * s;
      parts.push(slab([0, roof(z) - 0.16, z], [2 * w, 0.12, 0.065], "#4a515b"));
    }
    for (const x of [-12.5, 12.5]) {
      parts.push({
        ...slab([x, roof(d / 2) - 0.14, (s * d) / 2], [2.55, 0.035, 26.5], "#c5cdd0"),
        rx: tilt,
      });
    }
    for (let i = -4; i <= 4; i++) {
      const x = i * 5;
      for (const drop of [0.38, 1.48]) beam(x, 0, roof(0) - drop, s * d, roof(d) - drop, 0.18);
      for (let j = 0; j < 16; j++) {
        const a = (s * d * j) / 16,
          b = (s * d * (j + 1)) / 16;
        beam(x, a, roof(a) - (j % 2 ? 1.48 : 0.38), b, roof(b) - (j % 2 ? 0.38 : 1.48), 0.085);
        if (j % 2 === 0) {
          parts.push(slab([x, roof(a) - 0.93, a], [0.065, 1.1, 0.065], steel));
        }
      }
      if (Math.abs(i) === 1 || Math.abs(i) === 3) {
        const count = Math.abs(i) === 1 ? 10 : 5;
        for (let j = 0; j < count; j++) {
          const z = s * (j + 0.5) * (19 / count),
            y = roof(z) - 1.99;
          parts.push(slab([x, y + 0.3, z], [0.055, 0.5, 0.055], steel), {
            ...slab([x, y, z], [0.74, 0.18, 0.52], steel),
            rx: tilt,
          });
          lamps.push({ ...slab([x, y - 0.12, z], [0.65, 0.065, 0.45], "#fffde8"), rx: tilt });
          glow.push(x, y - 0.22, z);
        }
      }
    }
    for (let i = 1; i <= 5; i++) {
      const z = i * s * 5;
      parts.push(slab([0, roof(z) - 1.34, z], [2 * w, 0.135, 0.135], steel));
    }
  }
  parts.push(slab([0, roof(0) - 1.4, 0], [2 * w, 0.17, 0.17], steel));
  return { parts, lamps, glow: new Float32Array(glow) };
}

function stands() {
  const parts: OutdoorPart[] = [],
    chairs: OutdoorPart[] = [],
    fans: OutdoorPart[] = [];
  const shirts = ["#144f9e", "#ecebe8", "#dc4528", "#22334b", "#fdb82b", "#447eaa"];
  const steps = 12,
    depth = 0.75,
    rise = 0.49;
  for (const s of sides) {
    for (let row = 0; row < steps; row++) {
      const x = s * (standStart + depth * (row + 0.5)),
        y = 0.3 + rise * (row + 1);
      parts.push(slab([x, y / 2, 0], [depth, y, standLength], row % 2 ? "#383d46" : "#30353d"));
      for (let i = -30; i <= 30; i++) {
        const z = i * 0.64,
          aisle = Math.abs(i) % 12;
        if (aisle === 5 || aisle === 6 || aisle === 7) {
          if (aisle === 6) {
            parts.push(
              slab([x - s * 0.19, y + 0.018, z], [0.37, 0.04, 1.86], "#a8a79e"),
              slab([x + s * 0.18, y + 0.13, z], [0.37, 0.26, 1.86], concrete),
              slab([x + s * 0.02, y + 0.261, z], [0.04, 0.015, 1.83], "#ffcf61"),
            );
            if (row % 3 === 0) parts.push(slab([x, y + 0.64, z], [0.055, 1.27, 0.055], "#9da1a8"));
          }
          continue;
        }
        const tint = row === 5 ? "#98a5b2" : (row + i) % 3 ? white : "#d1d7d6";
        chairs.push(slab([x, y + 0.22, z], [0.46, 0.11, 0.53], tint), {
          ...slab([x + s * 0.2, y + 0.44, z], [0.1, 0.49, 0.54], tint),
          rz: -s * 0.1,
        });
        // Small groups of seated spectators share a single low-poly mesh.
        const seed = Math.abs((i + 47) * 163 + row * 347 + (s + 2) * 37);
        if (row < 7 && (Math.abs(i) < 5 || Math.abs(i) > 19) && seed % 11 < (LOW_QUALITY ? 2 : 4)) {
          const skin = ["#bd7852", "#e5a574", "#a06848"][seed % 3]!;
          fans.push(
            slab([x - s * 0.13, y + 0.52, z], [0.39, 0.62, 0.52], shirts[seed % shirts.length]!),
            slab([x - s * 0.18, y + 0.96, z], [0.34, 0.37, 0.34], skin),
            slab([x - s * 0.15, y + 1.07, z], [0.38, 0.25, 0.37], seed % 4 ? "#241d21" : "#674937"),
          );
          for (const k of sides) {
            parts.push(
              slab([x - s * 0.34, y + 0.245, z + k * 0.12], [0.19, 0.41, 0.16], "#222535"),
            );
            if (!LOW_QUALITY)
              fans.push(
                slab([x - s * 0.334, y + 0.94, z + k * 0.063], [0.033, 0.045, 0.03], "#211b21"),
                slab(
                  [x - s * 0.22, y + 0.59, z + k * 0.22],
                  [0.19, 0.3, 0.18],
                  shirts[seed % shirts.length]!,
                ),
                slab([x - s * 0.32, y + 0.46, z + k * 0.202], [0.25, 0.14, 0.14], skin),
              );
          }
        }
      }
    }
    for (const k of [-5, -3, -1, 1, 3, 5]) {
      parts.push({
        ...slab([s * (standStart + 4.4), 4.52, k * 3.84], [9.96, 0.065, 0.065], "#a9adb0"),
        rz: s * Math.atan(rise / depth),
      });
    }
    parts.push(slab([s * 20.5, 6.8, 0], [0.13, 1.3, standLength], "#202632"));
    // Four sections of courtside boards, with gaps at both ends for the walkway.
    for (let j = 0; j < 4; j++) {
      const z = -10.8 + j * 7.2;
      parts.push(slab([s * 10.69, 0.46, z], [0.32, 0.92, 7.15], ink));
    }
  }
  return { parts, chairs, fans };
}

function glowMap() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#fffdeb");
  gradient.addColorStop(0.17, "#fff9d877");
  gradient.addColorStop(0.45, "#ffe8bc20");
  gradient.addColorStop(1, "#ffdd9b00");
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

// Two variations on a local match poster. Each banner uses the same shared artwork.
function banner(hot: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.fillStyle = hot ? "#353377" : "#064582";
  c.fillRect(0, 0, 256, 512);
  c.fillStyle = hot ? "#ff7950" : "#31c6d4";
  c.beginPath();
  c.moveTo(0, 170);
  c.lineTo(256, 48);
  c.lineTo(256, 246);
  c.lineTo(0, 395);
  c.fill();
  c.fillStyle = hot ? "#e54046" : "#1576cc";
  c.beginPath();
  c.moveTo(0, 398);
  c.lineTo(256, 247);
  c.lineTo(256, 345);
  c.lineTo(0, 470);
  c.fill();
  c.save();
  c.translate(128, 224);
  c.rotate(-0.45);
  c.fillStyle = "#ffb529";
  c.strokeStyle = "#151d4c";
  c.lineWidth = 8;
  c.beginPath();
  c.arc(0, 0, 89, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(0, -90);
  c.lineTo(0, 90);
  c.moveTo(-90, 0);
  c.lineTo(90, 0);
  for (const s of sides) {
    c.moveTo(63 * s, -63);
    c.quadraticCurveTo(s * 4, 0, s * 63, 63);
  }
  c.stroke();
  c.restore();
  c.textAlign = "center";
  c.fillStyle = "white";
  c.font = "italic 900 44px sans-serif";
  c.fillText("GBK", 128, 62);
  c.font = "900 32px sans-serif";
  c.fillText("BASKET", 128, 442);
  c.fillStyle = "#ffdb70";
  c.font = "bold 20px sans-serif";
  c.fillText("S E N A Y A N", 128, 477);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function sideline() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#1149a4";
  c.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ["#39c9cf", "#ffb039", "#ef6d38"][i]!;
    c.beginPath();
    c.moveTo(50 + i * 36, 25);
    c.lineTo(80 + i * 36, 25);
    c.lineTo(120 + i * 36, 103);
    c.lineTo(90 + i * 36, 103);
    c.fill();
  }
  c.fillStyle = "white";
  c.font = "italic 900 70px sans-serif";
  c.fillText("TOKO CUNG WORLD", 227, 91, 762);
  for (let x = 0; x < 1024; x += 4) {
    c.fillStyle = "#0001";
    c.fillRect(x, 0, 1, 128);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export function BasketballHall({ site }: { site: Site }) {
  const w = site.width / 2,
    d = site.depth / 2;
  // Both directionals must aim at the local court, thousands of metres from world origin.
  const target = useMemo(() => new Object3D(), []);
  const frame = useMemo(() => structure(w, d), [w, d]);
  const tiers = useMemo(stands, []);
  const maps = useMemo(
    () => ({ blue: banner(false), red: banner(true), led: sideline(), glow: glowMap() }),
    [],
  );
  useEffect(() => () => Object.values(maps).forEach((m) => m.dispose()), [maps]);
  return (
    <group name="BasketballHall">
      <primitive object={target} />
      <hemisphereLight args={["#fffaf4", "#c1c4cb", 1.78]} />
      <directionalLight target={target} position={[4, 12, 5]} color="#fffaf0" intensity={1.43} />
      <directionalLight target={target} position={[-6, 9, -6]} color="#e1efff" intensity={0.92} />
      <OutdoorBatch items={frame.parts} shadows={false} />
      <OutdoorBatch items={frame.lamps} material={lit} shadows={false} />
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[frame.glow, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={maps.glow}
          size={4.2}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </points>
      <OutdoorBatch items={tiers.parts} shadows={false} />
      <OutdoorBatch items={tiers.chairs} shadows={false} />
      <OutdoorBatch items={tiers.fans} shape="foliage" shadows={false} />
      {sides.map((s) => (
        <group key={s} rotation-y={(-s * Math.PI) / 2}>
          {[-10.8, -3.6, 3.6, 10.8].map((x) => (
            <mesh key={x} position={[x, 0.48, -10.51]}>
              <planeGeometry args={[7.12, 0.82]} />
              <meshBasicMaterial map={maps.led} toneMapped={false} />
            </mesh>
          ))}
          <group position={[0, 11.63, -17.75]}>
            {sides.map((k) => (
              <mesh key={k} position-y={k * 0.57}>
                <boxGeometry args={[3.42, 1.14, 0.025]} />
                <meshBasicMaterial toneMapped={false} color={k === 1 ? "#e52736" : "#ffffff"} />
              </mesh>
            ))}
          </group>
          {banners.map(({ x, y, blue }) => {
            return (
              <mesh key={x} position={[x, y, -17.74]}>
                <planeGeometry args={[2.17, 4.35]} />
                <meshBasicMaterial map={blue ? maps.blue : maps.red} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
      ))}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[0, 9, 0]} args={[w, 0.65, d]} />
        {sides.map((s) => (
          <CuboidCollider
            key={s}
            position={[s * (standStart + 4.5), 3.55, 0]}
            args={[4.5, 3.55, standLength / 2]}
          />
        ))}
        {sides.map((s) => (
          <CuboidCollider key={s} position={[s * 10.97, 0.46, 0]} args={[0.44, 0.46, 14.4]} />
        ))}
      </RigidBody>
    </group>
  );
}
