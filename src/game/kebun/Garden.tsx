/** @jsxImportSource @/game/jsx */
import { memo, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useGame } from "@/state/game-store";
import { formatGrowTime, PLOTS } from "./model";
import * as THREE from "three";
import { OutdoorBatch } from "@/game/world/OutdoorBatch";
import { gardenParts, highlightBed, sameGrowth, type GardenState } from "./garden-parts";

// One folded blade, scaled from a small shoot to a long corn leaf by its instance.
const blade = new THREE.BufferGeometry();
blade.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(
    [
      0, 0, 0, 0.39, 0.57, -0.5, 0.39, 0.8, 0, 0.39, 0.57, 0.5, 0.74, 0.78, -0.31, 0.74, 1, 0, 0.74,
      0.78, 0.31, 1, 0.74, 0,
    ],
    3,
  ),
);
blade.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 5, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6]);
blade.computeVertexNormals();
const foliage = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.86 });
const berry = new THREE.SphereGeometry(0.5, 8, 5);
const accent = new THREE.MeshBasicMaterial({ toneMapped: false });
const sparkle = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0, -0.5),
    new THREE.Vector2(0.115, -0.1),
    new THREE.Vector2(0.5, 0),
    new THREE.Vector2(0.115, 0.1),
    new THREE.Vector2(0, 0.5),
  ],
  6,
);

const Beds = memo(function Beds(state: GardenState) {
  const { boxes, rods, leaves, fruit, stars } = gardenParts(state);
  return (
    <>
      <OutdoorBatch items={boxes} shape="bevel" shadows={false} />
      <OutdoorBatch items={rods} shape="round" shadows={false} />
      <OutdoorBatch items={leaves} geometry={blade} material={foliage} shadows={false} />
      <OutdoorBatch items={fruit} geometry={berry} shadows={false} />
      {stars.length > 0 && (
        <OutdoorBatch items={stars} geometry={sparkle} material={accent} shadows={false} />
      )}
    </>
  );
}, sameGrowth);

// One camera-facing sprite per planted plot. Keep both lines in one draw call and
// repaint only visible timers when the displayed second or crop changes.
function makeLabel({ x, z }: (typeof PLOTS)[number], index: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 448;
  canvas.height = 112;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      sizeAttenuation: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sprite.position.set(x, 0, z);
  sprite.userData["ignoreCameraCollision"] = true;
  sprite.raycast = () => {};
  sprite.visible = false;
  return {
    index,
    sprite,
    map,
    point: new THREE.Vector3(),
    distance: 0,
    name: "",
    text: "",
    width: 0,
  };
}

type Label = ReturnType<typeof makeLabel>;
function paint(label: Label, name: string, text: string) {
  if (label.name === name && label.text === text) return;
  const canvas = label.map.image;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#342219";
  const line = (value: string, color: string, y: number, size: number) => {
    ctx.font = "800 " + size + 'px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.strokeText(value, 224, y, 426);
    ctx.fillStyle = color;
    ctx.fillText(value, 224, y, 426);
    return Math.min(426, ctx.measureText(value).width);
  };
  label.width = 16 + Math.max(line(name, "white", 29, 41), line(text, "#ffda46", 81, 37));
  label.map.needsUpdate = true;
  label.name = name;
  label.text = text;
  label.sprite.name = name + " · " + text;
}

function CropTimers({ plots, now, catalog }: Omit<GardenState, "level">) {
  const labels = useMemo(() => PLOTS.map(makeLabel), []);
  const player = useMemo(() => new THREE.Vector3(), []);
  const captions = useMemo(
    () =>
      plots.map((plot) => {
        if (!plot) return null;
        const crop = catalog.find((c) => c.id === plot.crop);
        if (!crop) return null;
        const y = plot.crop === "jagung" ? 2.15 : plot.crop === "tomat" ? 1.74 : 1.36;
        return { name: crop.name, text: formatGrowTime((plot.readyAt - now) / 1000), y };
      }),
    [plots, now, catalog],
  );
  useEffect(
    () => () => {
      for (const { sprite, map } of labels) {
        map.dispose();
        sprite.material.dispose();
      }
    },
    [labels],
  );
  useFrame(({ camera, size }) => {
    const [px, py, pz] = useGame.getState().playerPos;
    player.set(px, py + 0.8, pz).project(camera);
    const nearby: Label[] = [];
    for (const label of labels) {
      const { index, sprite, point } = label;
      sprite.visible = false;
      const caption = captions[index];
      if (!caption) continue;
      sprite.position.y = caption.y;
      sprite.getWorldPosition(point);
      label.distance = Math.hypot(point.x - px, point.z - pz);
      if (label.distance > 5.8 || point.distanceToSquared(camera.position) > 18 * 18) continue;
      point.project(camera);
      // Lift a nearby timer above the player's head only when both line up on screen.
      if (label.distance < 1.9) {
        const gap = (Math.abs(point.x - player.x) * size.width) / 2;
        const lift =
          (1 - THREE.MathUtils.smoothstep(gap, 44, 100)) *
          (1 - THREE.MathUtils.smoothstep(label.distance, 0.6, 1.9));
        sprite.position.y = THREE.MathUtils.lerp(caption.y, 2.85, lift);
        sprite.getWorldPosition(point).project(camera);
      }
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || Math.abs(point.z) > 1) continue;
      // Leave the lower corners clear for the joystick and jump button.
      if (label.distance > 2.4 && point.y < -0.22 && Math.abs(point.x) > 0.42) continue;
      point.x *= size.width / 2;
      point.y *= size.height / 2;
      nearby.push(label);
    }
    // The closest timer wins when rows line up as the player rotates the camera.
    nearby.sort((a, b) => a.distance - b.distance);
    const height = size.height < 500 ? 38 : 44;
    const scale = (2 * height) / (size.height * camera.projectionMatrix.elements[5]);
    for (const label of nearby) {
      const { name, text } = captions[label.index]!;
      paint(label, name, text);
      if (
        nearby.some(
          (other) =>
            other.sprite.visible &&
            Math.abs(other.point.y - label.point.y) < height * 1.3 &&
            Math.abs(other.point.x - label.point.x) <
              ((label.width + other.width) * height) / 224 + 3,
        )
      )
        continue;
      label.sprite.scale.set(4 * scale, scale, 1);
      label.sprite.visible = true;
    }
  });
  return (
    <group name="Waktu panen">
      {labels.map(({ index, sprite }) => (
        <primitive key={index} object={sprite} />
      ))}
    </group>
  );
}

export function Garden({
  level,
  plots,
  now,
  catalog,
  selected,
}: GardenState & { selected: number | null }) {
  const rim = useMemo(() => (selected == null ? [] : highlightBed(selected)), [selected]);
  return (
    <group name="Kebun">
      <Beds level={level} plots={plots} now={now} catalog={catalog} />
      {rim.length > 0 && <OutdoorBatch items={rim} material={accent} shadows={false} />}
      {plots.some(Boolean) && <CropTimers plots={plots} now={now} catalog={catalog} />}
    </group>
  );
}
