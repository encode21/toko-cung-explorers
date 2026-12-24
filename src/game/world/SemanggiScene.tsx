/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as THREE from "three";
import { OutdoorBatch, type OutdoorPart } from "./OutdoorBatch";
import { RangeCull } from "./RangeCull";
import { bridgeY, nearSemanggiRamp, RAMP_WIDTH, SEMANGGI, SEMANGGI_RAMPS } from "./semanggi";
import { GBK_PARK } from "./gbk-layout";
import { contains } from "./outdoor-layout";
import { groundContacts } from "./contact-shadows";
import { buildSemanggi } from "./semanggi-mesh";
import { pavingMaterial } from "./PavingMaterial";
import { StreetLamps } from "./RoadsideProps";
import { streetLamp, type Lamp } from "./roadside";
import { BoulevardTrees, Shrubs } from "./BoulevardTrees";

const deckMaterial = pavingMaterial("#ffffff", false);
deckMaterial.vertexColors = true;
deckMaterial.side = THREE.DoubleSide;

type Deck = ReturnType<typeof buildSemanggi>;

function geometry(surface: Deck["deck"]) {
  const g = new THREE.BufferGeometry();
  const rgb = new Float32Array(surface.vertices.length);
  const c = new THREE.Color();
  surface.colors.forEach((v, i) => c.setHex(v).toArray(rgb, i * 3));
  g.setAttribute("position", new THREE.BufferAttribute(surface.vertices, 3));
  g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
  g.setIndex(new THREE.BufferAttribute(surface.indices, 1));
  g.computeVertexNormals();
  return g;
}

function landscape(piers: Deck["piers"]) {
  const stone: OutdoorPart[] = [],
    trees: OutdoorPart[] = [],
    shrubs: OutdoorPart[] = [],
    lamps: Lamp[] = [];
  const { x: cx, z: cz } = SEMANGGI;
  for (const { x, z, h, bridge } of piers) {
    stone.push({ p: [x, h / 2 - 0.04, z], s: [1.75, h + 0.12, 1.75], color: "#aaa99e" });
    stone.push({ p: [x, h - 0.24, z], s: [2.45, 0.58, bridge ? 6.7 : 2.8], color: "#858b89" });
    if (h > 3.5) {
      for (const side of [-1, 1]) {
        const reach = bridge ? 1.38 : 0.65;
        stone.push({
          p: [x, h - 1.04, z + side * reach * 0.85],
          s: [1.76, 1.73, reach],
          rx: side * 0.61,
          color: "#aba99f",
        });
      }
    }
    stone.push({ p: [x, 0.16, z], s: [2.3, 0.42, 2.3], color: "#777f7e" });
  }
  // Tree clusters inside each of the four leaves and at the edges of the interchange.
  let seed = 267;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 1100; i++) {
    const leaf = i < 180;
    const dx = leaf ? (i % 2 ? 1 : -1) * (36 + (random() - 0.5) * 29) : (random() - 0.5) * 258;
    const dz = leaf ? (i % 4 >= 2 ? 1 : -1) * (36 + (random() - 0.5) * 29) : (random() - 0.5) * 258;
    if (Math.min(Math.abs(dx), Math.abs(dz)) < 18) continue;
    const x = cx + dx,
      z = cz + dz;
    if (
      nearSemanggiRamp(x, z, 8.5) ||
      trees.some((t) => (t.p[0] - x) ** 2 + (t.p[2] - z) ** 2 < 27)
    )
      continue;
    const h = 2.4 + random() * 3.2,
      w = 5 + random() * 4.5;
    if (contains(GBK_PARK, { x, z }, -3) || (x < -206 && z > -394)) continue;
    trees.push({
      p: [x, 0, z],
      s: [w / 6.8, (h + 3.9) / 7, w / 7.4],
      ry: i * 2.4,
      color: ["#88ac78", "#b5c874", "#a8be7b", "#779678"][i % 4]!,
    });
  }
  // Low planting drifts between the trees, so the lawns do not read as one empty sheet.
  for (let i = 0; i < 1300; i++) {
    const x = cx + (random() - 0.5) * 262,
      z = cz + (random() - 0.5) * 262;
    if (Math.min(Math.abs(x - cx), Math.abs(z - cz)) < 17 || nearSemanggiRamp(x, z, 7)) continue;
    if (contains(GBK_PARK, { x, z }, -3) || (x < -206 && z > -394)) continue;
    if (piers.some((p) => Math.hypot(p.x - x, p.z - z) < 3.4)) continue;
    const yaw = random() * Math.PI;
    for (let k = 0; k < 6; k++) {
      const along = (k - 2.5) * 0.85,
        tall = 0.7 + 0.55 * random();
      shrubs.push({
        p: [x + Math.cos(yaw) * along, tall * 0.42, z + Math.sin(yaw) * along + random() - 0.5],
        s: [1.3, tall, 1.2],
        ry: k * 2.1,
        color: k % 3 ? "#6b9348" : "#87a553",
      });
    }
  }
  // Single lights on the parapets of every ramp, with the pool tilted to match the deck.
  for (const r of SEMANGGI_RAMPS) {
    let travelled = 14;
    for (let i = 1; i < r.points.length - 1; i++) {
      const [x, z] = r.points[i]!,
        [px, pz] = r.points[i - 1]!,
        [qx, qz] = r.points[i + 1]!;
      travelled += Math.hypot(x - px, z - pz);
      if (travelled < 27 || Math.min(Math.abs(x - cx), Math.abs(z - cz)) < 20) continue;
      const run = Math.hypot(qx - px, qz - pz),
        tx = (qx - px) / run,
        tz = (qz - pz) / run,
        grade = (r.heights[i + 1]! - r.heights[i - 1]!) / run;
      // Stand on the side facing away from the other decks at this height.
      const side = [1, -1].find((s) =>
        SEMANGGI_RAMPS.every(
          (o) =>
            o === r ||
            o.points.every(
              ([a, b]) =>
                Math.hypot(a - x - tz * s * 3.4, b - z + tx * s * 3.4) > RAMP_WIDTH / 2 + 1,
            ),
        ),
      );
      const h = r.heights[i]!;
      if (!side || lamps.some((l) => Math.hypot(l.base.x - x, l.base.z - z) < 16)) continue;
      travelled = 0;
      const at = (off: number, y: number): [number, number, number] => [
        x + tz * side * off,
        h + y,
        z - tx * side * off,
      ];
      const yaw = Math.atan2(tz, -tx);
      const [bx, , bz] = at(3.42, 0);
      const lamp = streetLamp(bx, h, bz, [
        { p: at(3.42, 3.2), s: [0.12, 6.4, 0.12], color: "#555d65" },
        { p: at(2.6, 6.4), s: [0.1, 0.1, 1.7], ry: yaw, color: "#687379" },
        { p: at(1.8, 6.34), s: [0.32, 0.12, 0.8], ry: yaw, color: "#f3edcf" },
      ]);
      lamps.push({ ...lamp, pool: { size: 11, slope: [tx * grade, tz * grade] } });
    }
  }
  for (const side of [-1, 1]) {
    // Twin-headed lights stand on the median, not in the merging carriageways.
    for (const d of [18, 42, 66, 112, 133]) {
      const x = cx + side * d;
      const h = bridgeY(d);
      const parts: OutdoorPart[] = [];
      parts.push({ p: [x, h + 3.65, cz], s: [0.13, 7.3, 0.13], color: "#555d65" });
      parts.push({ p: [x, h + 7.3, cz], s: [0.15, 0.12, 4], color: "#687379" });
      for (const dir of [-1, 1])
        parts.push({ p: [x, h + 7.25, cz + dir * 2.1], s: [0.55, 0.16, 1.3], color: "#f3edcf" });
      lamps.push(streetLamp(x, h, cz, parts, 2));
    }
    // Green and gold fascia, hazard panels and soffit lights visible from Sudirman.
    const rim = cz + side * 9.7;
    stone.push({ p: [cx, 6.55, rim], s: [36, 0.54, 0.075], color: "#236057" });
    stone.push({ p: [cx, 6.19, rim], s: [36, 0.13, 0.13], color: "#edb94a" });
    for (const column of [-18, 18]) {
      for (let n = 0; n < 4; n++)
        stone.push({
          p: [cx + column, 0.6 + n * 0.36, cz + side * 5.8],
          s: [1.82, 0.36, 1.82],
          color: n % 2 ? "#464d4f" : "#e6b437",
        });
    }
    for (const dx of [-7.8, -4.8, -1.6, 1.6, 4.8, 7.8])
      stone.push({ p: [cx + dx, 6.04, cz + side * 5.7], s: [0.25, 0.17, 2.6], color: "#fff6d0" });
    // Gantries are set back from all exit tapers.
    for (const dx of [-10.3, 10.3]) {
      stone.push({ p: [cx + dx, 3.35, cz + side * 82], s: [0.24, 6.7, 0.24], color: "#677474" });
      stone.push({ p: [cx + side * 152, 3.35, cz + dx], s: [0.24, 6.7, 0.24], color: "#677474" });
    }
    stone.push({ p: [cx, 6.4, cz + side * 82], s: [21, 0.28, 0.24], color: "#596463" });
    stone.push({ p: [cx + side * 152, 6.4, cz], s: [0.24, 0.28, 21], color: "#596463" });
  }
  return { stone, trees, shrubs, lamps };
}

// One atlas for all four signs. Keep the labels legible without downloading a font.
const signs = [
  { x: 4.9, z: -82, yaw: Math.PI, straight: "Senayan", exit: "Slipi" },
  { x: -4.9, z: 82, yaw: 0, straight: "Thamrin", exit: "Kuningan" },
  { x: -152, z: -4.9, yaw: -Math.PI / 2, straight: "Kuningan", exit: "Thamrin" },
  { x: 152, z: 4.9, yaw: Math.PI / 2, straight: "Slipi", exit: "Senayan" },
];
function roadSigns() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const group = new THREE.Group();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const panel = new THREE.MeshBasicMaterial({ map: texture });
  const back = new THREE.MeshStandardMaterial({ color: "#677573", side: THREE.BackSide });
  signs.forEach(({ x, z, yaw, straight, exit }, i) => {
    ctx.save();
    ctx.translate(0, 256 * i);
    ctx.fillStyle = "#07583f";
    ctx.fillRect(0, 0, 1024, 256);
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#eef3ed";
    ctx.strokeRect(10, 10, 1004, 236);
    ctx.fillStyle = "#eef3ed";
    ctx.textAlign = "center";
    ctx.font = "bold 56px Arial, sans-serif";
    ctx.fillText(straight, 740, 106);
    ctx.fillText(exit, 252, 106);
    ctx.fillRect(480, 35, 4, 185);
    ctx.lineWidth = 13;
    for (const [u, angle] of [
      [252, -0.73],
      [740, 0],
    ] as const) {
      ctx.save();
      ctx.translate(u, 174);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 42);
      ctx.lineTo(0, -37);
      ctx.moveTo(-32, -5);
      ctx.lineTo(0, -37);
      ctx.lineTo(32, -5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    const plane = new THREE.PlaneGeometry(9.2, 2.3);
    const uv = plane.getAttribute("uv");
    for (let k = 0; k < uv.count; k++) uv.setY(k, (3 - i + uv.getY(k)) / 4);
    for (const mat of [panel, back]) {
      const mesh = new THREE.Mesh(plane, mat);
      mesh.position.set(
        SEMANGGI.x + x + Math.sin(yaw) * 0.18,
        6.35,
        SEMANGGI.z + z + Math.cos(yaw) * 0.18,
      );
      mesh.rotation.y = yaw;
      group.add(mesh);
    }
  });
  return {
    group,
    dispose: () => {
      for (const mesh of group.children) (mesh as THREE.Mesh).geometry.dispose();
      texture.dispose();
      panel.dispose();
      back.dispose();
    },
  };
}

export function Semanggi() {
  const scene = useMemo(() => {
    const mesh = buildSemanggi();
    return {
      mesh,
      ...landscape(mesh.piers),
      geometry: [geometry(mesh.deck), geometry(mesh.rails), geometry(mesh.finish)],
      signs: roadSigns(),
    };
  }, []);
  useEffect(
    () => () => {
      scene.geometry.forEach((g) => g.dispose());
      scene.signs.dispose();
    },
    [scene],
  );
  useEffect(() => {
    groundContacts.set(
      "semanggi",
      [
        ...scene.mesh.piers.map(({ x, z }) => ({ x, z, size: 4.6 })),
        ...scene.trees.map(({ p: [x, , z], s }) => ({ x, z, size: 3.6 * s[0] })),
      ].map(({ x, z, size }) => ({ x, y: 0, z, width: size, length: size, yaw: 0 })),
    );
    return () => {
      groundContacts.delete("semanggi");
    };
  }, [scene]);
  const { deck, rails, piers } = scene.mesh;
  return (
    <group name="Simpang Susun Semanggi">
      <RangeCull x={SEMANGGI.x} z={SEMANGGI.z} range={460}>
        {scene.geometry.map((g, i) => (
          <mesh key={i} geometry={g} receiveShadow castShadow={i !== 2}>
            {i === 0 ? (
              <primitive object={deckMaterial} attach="material" />
            ) : (
              <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.9} />
            )}
          </mesh>
        ))}
        <OutdoorBatch items={scene.stone} shadows={false} castShadow />
        <StreetLamps lamps={scene.lamps} />
        <BoulevardTrees items={scene.trees} snow />
        <Shrubs items={scene.shrubs} snow />
        <primitive object={scene.signs.group} />
      </RangeCull>
      <RigidBody type="fixed" colliders={false} name="SemanggiDecks" userData={{ rampDeck: true }}>
        <TrimeshCollider args={[deck.vertices, deck.indices]} />
      </RigidBody>
      <RigidBody type="fixed" colliders={false} name="SemanggiRails">
        <TrimeshCollider args={[rails.vertices, rails.indices]} />
        {piers.map(({ x, z, h }, i) => (
          <CuboidCollider key={i} position={[x, h / 2, z]} args={[0.875, h / 2, 0.875]} />
        ))}
      </RigidBody>
    </group>
  );
}
