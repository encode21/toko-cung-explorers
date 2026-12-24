/** @jsxImportSource @/game/jsx */
import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { groundContacts, type GroundContact } from "./contact-shadows";
import { GBK_TREES } from "./gbk-trees";
import { JAKARTA_BLOCKS } from "./jakarta";
import { MERDEKA_TREES } from "./merdeka";
import { OutdoorBatch } from "./OutdoorBatch";
import { PARK_AREAS, PARK_BENCHES, POCKET_PARKS } from "./pocket-parks";
import { CityBench } from "./props/CityBench";

/** Baked-looking darkness where trees, planters and walls meet the ground, also without shadows. */
const contacts: GroundContact[] = [
  ...JAKARTA_BLOCKS.map((b) => ({
    x: b.x,
    y: 0,
    z: b.z,
    width: b.w * 1.14,
    length: b.d * 1.14,
    yaw: 0,
  })),
  ...POCKET_PARKS.trees.concat(GBK_TREES, MERDEKA_TREES).map(({ p, s }) => ({
    x: p[0],
    y: 0,
    z: p[2],
    width: 3.4 * s[0],
    length: 3.4 * s[0],
    yaw: 0,
  })),
  ...PARK_BENCHES.map(({ position: [x, y, z] }) => ({ x, y, z, width: 3, length: 1.5, yaw: 0 })),
];
const areas = PARK_AREAS.map(({ id, x, z, reach }) => ({
  key: "park-" + id,
  x,
  z,
  reach,
  items: contacts.filter((c) => Math.hypot(c.x - x, c.z - z) < reach + 40),
}));

/** Benches and contact shadows on the squares around the city landmarks. */
export function CityPlazas() {
  // Ids of the benches close enough to notice, joined so an unchanged set does not re-render.
  const [benches, setBenches] = useState("");
  const wait = useRef(1);
  useFrame(({ camera }, dt) => {
    wait.current += dt;
    if (wait.current < 0.5) return;
    wait.current = 0;
    const away = (x: number, z: number) => Math.hypot(camera.position.x - x, camera.position.z - z);
    // One area at a time, because neighbouring areas share trees and buildings.
    const near = areas
      .filter((a) => away(a.x, a.z) < a.reach)
      .sort((a, b) => away(a.x, a.z) - away(b.x, b.z))[0];
    for (const a of areas)
      if (a !== near) groundContacts.delete(a.key);
      else if (!groundContacts.has(a.key)) groundContacts.set(a.key, a.items);
    const seen = PARK_BENCHES.filter(({ position: [x, , z] }) => away(x, z) < 48)
      .map((b) => b.id)
      .join();
    if (seen !== benches) setBenches(seen);
  });
  useEffect(
    () => () => {
      for (const a of areas) groundContacts.delete(a.key);
    },
    [],
  );
  return (
    <>
      <OutdoorBatch items={POCKET_PARKS.paving} shadows={false} />
      {PARK_BENCHES.filter((b) => benches.split(",").includes(b.id)).map((b) => (
        <CityBench key={b.id} position={b.position} yaw={b.yaw} />
      ))}
    </>
  );
}
