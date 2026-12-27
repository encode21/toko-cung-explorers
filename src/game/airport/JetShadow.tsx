/** @jsxImportSource @/game/jsx */
import { PlaneGeometry } from "three";
import { contactShadowMaterial } from "../world/contact-shadows";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";

const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const shade: OutdoorPart[] = [
  { p: [0, 0.042, 0], s: [39, 1, 11], color: "#ffffff" },
  { p: [-3, 0.042, 0], s: [9, 1, 34], color: "#ffffff" },
];

export function JetShadow() {
  return (
    <OutdoorBatch items={shade} geometry={plane} material={contactShadowMaterial} shadows={false} />
  );
}
