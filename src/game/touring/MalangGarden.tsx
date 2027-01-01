/** @jsxImportSource @/game/jsx */
import { malangX, malangZ } from "./model.ts";
import { useEffect, useMemo } from "react";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LOW_QUALITY } from "../engine/quality";
import { MountainNatureBatch } from "../mountain/MountainNatureBatch";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { cutoutTexture } from "../world/conifer";
import { useTouringGeometry } from "./use-touring-geometry";
import { contactShadowMaterial } from "../world/contact-shadows";

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// Keep a transparent border inside each circular patch, even at the end of a twig.
// The albedo is nearly neutral so one cutout can carry multiple canopy colours.
function leaves() {
  const random = seeded(2761);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(192, 192);
  for (let i = 0; i < 24; i++) {
    ctx.rotate(2.4);
    const length = 90 + random() * 69;
    ctx.strokeStyle = "#826d45";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(18, length / 2, 0, length);
    ctx.stroke();
    for (let j = 0; j < 17; j++) {
      const t = (j + 1) / 18;
      const l = 14 + random() * 15;
      ctx.save();
      ctx.translate(36 * t * (1 - t), length * t);
      ctx.rotate(Math.PI / 2 + (j % 2 ? 1 : -1) * (0.55 + random() * 0.93));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(l * 0.43, -l * 0.54, l, 0);
      ctx.quadraticCurveTo(l * 0.43, l * 0.59, 0, 0);
      ctx.fillStyle = `hsl(69 30% ${49 + t * 20 + random() * 29}%)`;
      ctx.fill();
      ctx.restore();
    }
  }
  return cutoutTexture(canvas, [196, 206, 159]);
}

// Layer bowed discs around a branch tip. The curved outline survives even when
// mipmaps blend individual leaves together. Shade the whole cluster as one volume.
function cluster(sides: number) {
  const parts = [];
  for (let i = 0; i < sides + 2; i++) {
    const g = new T.CircleGeometry(0.49, 8);
    const p = g.getAttribute("position");
    p.setZ(0, 0.26);
    g.translate(0, 0, 0.22)
      .rotateX(i < sides ? (i % 2 ? -0.32 : 0.39) : i === sides ? -1.48 : 1.44)
      .rotateY((i * 2 * Math.PI) / sides);
    const normal = g.getAttribute("normal");
    const colors = [];
    for (let j = 0; j < p.count; j++) {
      const up = p.getY(j);
      const n = new T.Vector3(p.getX(j), 0.49 + up, p.getZ(j)).normalize();
      normal.setXYZ(j, n.x, n.y, n.z);
      const light = 0.85 + up * 0.83;
      colors.push(light + 0.17 * up, light, light - 0.1 * up);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

// Five cupped petals, shared by every border and planter.
function blossom() {
  const g = new T.CircleGeometry(0.5, 15);
  const p = g.getAttribute("position");
  const colors = [1, 0.43, 0.08];
  p.setZ(0, -0.21);
  for (let i = 1; i < p.count; i++) {
    if (i % 3 === 1) p.setXYZ(i, p.getX(i) * 0.46, p.getY(i) * 0.46, -0.06);
    colors.push(1.55, 1.48, 1.4);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g.rotateX(-0.78);
}

export function FlowerBed({
  name,
  items,
  distance = 0,
}: {
  name: string;
  items: OutdoorPart[];
  distance?: number;
}) {
  const geometry = useMemo(blossom, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <MountainNatureBatch name={name} items={items} geometry={geometry} distance={distance} />;
}

function tree(trunk: T.BufferGeometry) {
  const random = seeded(815);
  const wood: T.BufferGeometry[] = [],
    tips: T.Vector3[] = [];
  const up = new T.Vector3(0, 1, 0);
  function limb(a: T.Vector3, b: T.Vector3, r: number, tip: number) {
    const d = b.clone().sub(a);
    const g = new T.CylinderGeometry(tip, r, d.length() + 0.065, r > 0.09 ? 8 : 5, 1, true);
    const mid = a.clone().lerp(b, 0.5);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize()));
    wood.push(g.translate(mid.x, mid.y, mid.z));
  }
  const shoulder = new T.Vector3(-0.15, 2.18, 0.12);
  const leader = new T.Vector3(0.28, 5.38, -0.21);
  wood.push(trunk.clone().rotateY(Math.PI).scale(1.38, 1.04, 1.38));
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = (2.55 + random() * 0.66) * Math.sqrt(1 - i / 11);
    const x = r * Math.cos(a),
      z = r * Math.sin(a);
    const tip = new T.Vector3(x, 3.97 + 0.2 * i + random() * 0.48, z);
    const elbow = new T.Vector3(x * 0.49 - z * 0.12, tip.y - 1.15, z * 0.49 + x * 0.12);
    limb(shoulder.clone().lerp(leader, i * 0.064), elbow, 0.142 - 0.006 * i, 0.071);
    limb(elbow, tip, 0.074, 0.025);
    limb(elbow, new T.Vector3(x * 0.7 - z * 0.26, tip.y + 0.19, z * 0.7 + x * 0.26), 0.055, 0.018);
    tips.push(tip);
  }
  return { bark: mergeGeometries(wood)!, tips };
}

function garden(trunk: T.BufferGeometry) {
  const random = seeded(1965);
  const { bark, tips } = tree(trunk);
  const trunks: OutdoorPart[] = [],
    canopy: OutdoorPart[] = [],
    bushes: OutdoorPart[] = [],
    flowers: OutdoorPart[] = [],
    shade: OutdoorPart[] = [];
  const lawn = 370.035;
  const up = new T.Vector3(0, 1, 0);
  function shadow(x: number, y: number, z: number, width: number, depth: number) {
    shade.push({ p: [x, y + 0.009, z], s: [width, depth, 1], rx: -Math.PI / 2, color: "#ffffff" });
  }
  function plant(offset: number, z: number, size: number, raised = false) {
    const x = malangX + offset;
    const y = raised ? 370.44 : Math.abs(offset) < 31 ? lawn : 369.99;
    const yaw = random() * 2 * Math.PI;
    const scale = new T.Vector3(
      size,
      size * (0.85 + random() * 0.36),
      size * (0.83 + random() * 0.34),
    );
    trunks.push({ p: [x, y, z], s: scale.toArray(), ry: yaw, color: "#85674e" });
    if (!raised) shadow(x, y, z, 3.8 * size, 3.2 * size);
    const tint = new T.Color(
      ["#73a753", "#629565", "#92b553", "#8aa955"][Math.floor(random() * 4)]!,
    );
    tips.forEach((tip, i) => {
      const pos = tip.clone().multiply(scale).applyAxisAngle(up, yaw);
      const width = size * (3.35 + random() * 0.88);
      const color = tint.clone().multiplyScalar(0.69 + 0.048 * i + random() * 0.26);
      canopy.push({
        p: [x + pos.x, y + pos.y + random() * 0.4, z + pos.z],
        s: [width, width * (0.57 + random() * 0.23), width * 0.9],
        ry: random() * 6.28,
        color: "#" + color.getHexString(),
      });
    });
  }
  function shrub(x: number, y: number, z: number, size: number, flower: string) {
    const h = size * (0.52 + 0.3 * random());
    bushes.push({
      p: [x, y + h * 0.32, z],
      s: [size, h, size],
      ry: 6.28 * random(),
      color: random() < 0.5 ? "#8cb744" : "#528144",
    });
    if (y === lawn) shadow(x, y, z, size * 1.22, size * 1.19);
    for (let j = 0; j < 3; j++) {
      const a = j * 2.09 + x + z;
      const w = size * (0.16 + random() * 0.12);
      flowers.push({
        p: [
          x + size * 0.26 * Math.cos(a),
          y + h * (0.65 + random() * 0.1),
          z + size * 0.26 * Math.sin(a),
        ],
        s: [w, w * 0.86, w],
        ry: Math.PI / 2 - a,
        color: flower,
      });
    }
  }
  for (const side of [-1, 1]) {
    for (const x of [6, 18, 29, 40, 50, 61, 72])
      plant(x * side, malangZ - 48 + random() * 1.4 - 0.7, 1.13 + random() * 0.6);
    for (const x of [20, 29, 40, 50, 61, 72])
      plant(
        x * side,
        x === 29 ? malangZ - 17 : malangZ - 14,
        0.89 + random() * 0.27,
        x === 20 || x === 40,
      );
    for (const x of [20, 40])
      for (let i = -2; i <= 2; i++)
        shrub(
          malangX + x * side + i * 0.58,
          370.44,
          malangZ - 14 + Math.sin(i) * 0.16,
          1.09,
          "#ffd355",
        );
    for (let i = 0; i < 4; i++)
      shrub(
        malangX + 8 * side + Math.cos(i * 1.57) * 0.36,
        370.82,
        malangZ + 17 + Math.sin(i * 1.57) * 0.32,
        1.12,
        "#ff7470",
      );
    // Leave both axes of the square and the three walking lanes open.
    for (let i = 0; i < 34; i++) {
      const d = 4.3 + i * 0.72,
        wave = 0.41 * Math.sin(i * 0.54);
      const x = malangX + side * d;
      const flower = ["#ff807c", "#ffdb61", "#faf1ce"][Math.floor(i / 6) % 3]!;
      shrub(x, lawn, malangZ - 49.5 + wave, 1.4 + random() * 0.43, flower);
      shrub(x, lawn, malangZ - 15.3 - wave, 0.9 + random() * 0.39, flower);
      if (i < 14)
        for (const dir of [-1, 1])
          shrub(
            malangX + side * (29 + wave),
            lawn,
            malangZ - 32 + dir * d,
            1.28 + random() * 0.4,
            flower,
          );
    }
  }
  // Low crescents follow the fountain walk, with breaks where residents cross the lawn.
  for (const side of [-1, 1]) {
    shadow(malangX + side * 7, lawn, malangZ - 13.6, 9.4, 1.2);
    for (const x of [12, 28]) shadow(malangX + side * x, 369.99, malangZ - 12, 3.2, 1.26);
    shadow(malangX + side * 12, lawn, malangZ - 48, 3.2, 1.26);
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const angle = 0.33 + i * 0.076;
        const radius = 8.55 + 0.15 * Math.cos(i * 1.4);
        const dz = dir * Math.sin(angle) * radius;
        if (Math.abs(dz - 5) < 0.8 || Math.abs(dz - 9) < 0.8) continue;
        const x = malangX + side * Math.cos(angle) * radius;
        shrub(
          x,
          lawn,
          malangZ - 32 + dz,
          0.87 + random() * 0.28,
          i % 6 < 3 ? "#ff9e66" : "#fff3a4",
        );
      }
    }
  }
  return {
    trunks,
    canopy,
    bushes,
    flowers,
    shade,
    assets: {
      bark,
      crown: cluster(5),
      compact: cluster(3),
      plane: new T.PlaneGeometry(),
      map: leaves(),
    },
  };
}

export function MalangGarden() {
  const trunk = useTouringGeometry("Batang");
  const { trunks, canopy, bushes, flowers, shade, assets } = useMemo(() => garden(trunk), [trunk]);
  useEffect(() => () => Object.values(assets).forEach((item) => item.dispose()), [assets]);
  return (
    <group name="MalangGarden">
      <OutdoorBatch
        items={shade}
        geometry={assets.plane}
        material={contactShadowMaterial}
        shadows={false}
      />
      <MountainNatureBatch
        name="MalangBark"
        items={trunks}
        geometry={assets.bark}
        distance={280}
        surface="bark"
        shadows={!LOW_QUALITY}
      />
      <MountainNatureBatch
        name="MalangLeaves"
        items={canopy}
        geometry={assets.crown}
        leafMap={assets.map}
        distance={78}
        skyExposure={1.16}
        shadows={!LOW_QUALITY}
        wind
      />
      <MountainNatureBatch
        name="MalangLeavesFar"
        items={canopy}
        geometry={assets.compact}
        leafMap={assets.map}
        minimumDistance={78}
        distance={280}
        skyExposure={1.16}
      />
      <MountainNatureBatch
        name="MalangBeds"
        rustle
        items={bushes}
        geometry={assets.compact}
        leafMap={assets.map}
        distance={145}
        wind
      />
      <FlowerBed name="MalangFlowers" items={flowers} distance={95} />
    </group>
  );
}
