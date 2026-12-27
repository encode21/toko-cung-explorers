import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { inBromo } from "../bromo/model.ts";
import { puff } from "../bromo/puff.ts";
import { type FoodPose, isMeal } from "./meal.ts";
import { DRINK_SECONDS } from "./social-clips.ts";

// A single shared draw per visible glass, including the ice, straw and lime.
function makeGlass() {
  const parts: T.BufferGeometry[] = [];
  function add(geo: T.BufferGeometry, hex: string) {
    const n = geo.getAttribute("position").count;
    const rgb = new T.Color(hex);
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) rgb.toArray(colors, i * 3);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geo);
  }
  add(new T.CylinderGeometry(0.105, 0.073, 0.21, 12), "#ff9527");
  add(new T.CylinderGeometry(0.111, 0.11, 0.022, 12).translate(0, 0.104, 0), "#fff3c8");
  add(new T.CylinderGeometry(0.077, 0.076, 0.019, 12).translate(0, -0.103, 0), "#cafaff");
  for (const x of [-0.041, 0.036])
    add(
      new T.BoxGeometry(0.062, 0.056, 0.065)
        .rotateY(9 * x)
        .rotateX(0.3)
        .translate(x, 0.12, 0.026),
      "#c5fbff",
    );
  add(
    new T.CylinderGeometry(0.012, 0.012, 0.19, 6).rotateZ(0.48).translate(-0.052, 0.185, -0.03),
    "#ff646e",
  );
  add(
    new T.CylinderGeometry(0.062, 0.062, 0.022, 12)
      .rotateX(Math.PI / 2)
      .translate(0.093, 0.118, 0.016),
    "#87c641",
  );
  add(
    new T.CylinderGeometry(0.05, 0.05, 0.024, 12)
      .rotateX(Math.PI / 2)
      .translate(0.093, 0.118, 0.016),
    "#eeff89",
  );
  const glass = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  );
  glass.name = "DrinkCup";
  glass.visible = false;
  return glass;
}
let glassGeometry: T.BufferGeometry | undefined;
let mugGeometry: T.BufferGeometry | undefined;
/** Enamel mug of hot coffee, served in Bromo. */
function makeMug() {
  const parts: [T.BufferGeometry, string][] = [
    [new T.CylinderGeometry(0.088, 0.08, 0.17, 14), "#f3efe4"],
    [new T.CylinderGeometry(0.093, 0.093, 0.016, 14).translate(0, 0.085, 0), "#2c62a8"],
    [new T.CylinderGeometry(0.079, 0.079, 0.01, 14).translate(0, 0.09, 0), "#3d2112"],
    [new T.TorusGeometry(0.05, 0.014, 6, 12).translate(0.1, 0, 0), "#2c62a8"],
  ];
  return coloredParts(parts);
}

function coloredParts(parts: [T.BufferGeometry, string][]) {
  return mergeGeometries(
    parts.map(([geo, hex]) => {
      const rgb = new T.Color(hex);
      const colors = new Float32Array(geo.getAttribute("position").count * 3);
      for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
      return geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    }),
  );
}
const food = new Map<FoodPose, T.BufferGeometry>();
// The grip is the origin. The last bite sits at the end of the local Y axis.
function foodGeometry(pose: FoodPose) {
  const ready = food.get(pose);
  if (ready) return ready;
  const parts: [T.BufferGeometry, string][] = [];
  if (pose === "EatSatay" || pose === "EatCorn") {
    parts.push([new T.CylinderGeometry(0.009, 0.012, 0.36, 7).translate(0, 0.075, 0), "#ffd391"]);
    if (pose === "EatSatay") {
      for (let i = 0; i < 4; i++)
        parts.push([
          new T.BoxGeometry(0.085, 0.049, 0.074)
            .rotateY(i * 0.7)
            .translate(0, 0.073 + i * 0.052, 0),
          i % 2 ? "#ad4c20" : "#e28a43",
        ]);
    } else {
      for (let i = 0; i < 8; i++)
        parts.push([
          new T.CylinderGeometry(0.05, 0.054, 0.025, 10).translate(0, 0.055 + i * 0.026, 0),
          i % 2 ? "#ffc62e" : "#ffdf49",
        ]);
      parts.push([
        new T.ConeGeometry(0.06, 0.1, 8).rotateZ(Math.PI).translate(0, 0.009, 0),
        "#83aa42",
      ]);
    }
  } else {
    parts.push(
      [new T.BoxGeometry(0.024, 0.275, 0.014).translate(0, 0.06, 0), "#c6dbe6"],
      [
        new T.SphereGeometry(0.062, 10, 6).scale(1, 0.8, 0.32).translate(0, 0.198, 0.014),
        "#93b2c7",
      ],
    );
    if (pose === "EatBakso") {
      parts.push(
        [new T.SphereGeometry(0.057, 12, 8).translate(0, 0.212, -0.016), "#c89360"],
        [
          new T.BoxGeometry(0.035, 0.016, 0.025).rotateZ(0.4).translate(-0.02, 0.255, -0.034),
          "#6cab37",
        ],
      );
    } else {
      for (let i = 0; i < 5; i++)
        parts.push([
          new T.TorusGeometry(0.047, 0.012, 5, 12)
            .rotateY(i * 0.3)
            .translate(0, 0.178 + i * 0.016, -0.012),
          "#ffd16a",
        ]);
    }
  }
  const geometry = coloredParts(parts);
  food.set(pose, geometry);
  return geometry;
}
const up = new T.Vector3(0, 1, 0);
const tip = new T.Vector3();
const rotation = new T.Quaternion();
const world = new T.Vector3();

let template: ReturnType<typeof makeGlass> | undefined;
export function createDrinkCup(explorer: boolean, withSteam = true) {
  template ??= makeGlass();
  const cup = template.clone();
  for (let i = 0; withSteam && i < 4; i++) {
    const steam = new T.Sprite(
      new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false }),
    );
    steam.visible = false;
    cup.add(steam);
  }
  cup.position.set(0, explorer ? -0.05 : 0, explorer ? 0.1 : 0.07);
  return cup;
}

/** Hand bones turn almost upside-down during the sip. Keep the ice upright in avatar space. */
export function updateDrinkCup(
  cup: T.Mesh,
  root: T.Object3D,
  clip: string,
  time: number,
  explorer: boolean,
) {
  const seated = clip.startsWith("Sit");
  const pose = seated ? clip.slice(3) : clip;
  cup.visible = false;
  if (!isMeal(pose) || !cup.parent || time <= 0.12 || time >= DRINK_SECONDS - 0.15) return;
  cup.visible = true;
  const amount = Math.min(1, (time - 0.12) * 5, (DRINK_SECONDS - 0.15 - time) * 5);
  cup.scale.setScalar(amount * (explorer ? 1 : 0.79));
  cup.quaternion.identity();
  for (let joint: T.Object3D | null = cup.parent; joint && joint !== root; joint = joint.parent)
    cup.quaternion.premultiply(joint.quaternion);
  cup.quaternion.invert();
  if (pose !== "Drink") {
    cup.geometry = foodGeometry(pose);
    cup.position.set(-0.022, 0.01, 0.015).applyQuaternion(cup.quaternion);
    // Wrist-to-mouth offsets measured on the standing and seated rigs.
    if (explorer) tip.set(-0.13, 0.19, seated ? -0.075 : -0.04);
    else tip.set(-0.18, seated ? 0.12 : 0.145, seated ? -0.145 : -0.125);
    cup.scale.setScalar((amount * tip.length()) / 0.235);
    cup.quaternion.multiply(rotation.setFromUnitVectors(up, tip.normalize()));
    for (const steam of cup.children) steam.visible = false;
    return;
  }
  cup.position
    .set(explorer ? -0.065 : -0.078, 0.005, explorer ? 0.071 : 0.058)
    .applyQuaternion(cup.quaternion);
  cup.rotateX(-0.22 + 0.05 * Math.sin(time * 7));
  cup.getWorldPosition(world);
  const hot = inBromo(world.x, world.z);
  glassGeometry ??= template!.geometry;
  cup.geometry = hot ? (mugGeometry ??= makeMug()) : glassGeometry;
  cup.children.forEach((child, i) => {
    const steam = child as T.Sprite;
    steam.visible = hot;
    const rise = (time * 0.75 + i / 4) % 1;
    steam.position.set(0.03 * Math.sin(rise * 6 + i * 2), 0.12 + rise * 0.42, 0);
    steam.scale.setScalar(0.09 + rise * 0.2);
    steam.material.opacity = 0.75 * Math.sin(Math.PI * rise) * amount;
  });
}
