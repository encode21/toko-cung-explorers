import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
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
let template: ReturnType<typeof makeGlass> | undefined;
export function createDrinkCup(explorer: boolean) {
  template ??= makeGlass();
  const cup = template.clone();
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
  cup.visible =
    (clip === "Drink" || clip === "SitDrink") && time > 0.12 && time < DRINK_SECONDS - 0.15;
  if (!cup.visible || !cup.parent) return;
  const amount = Math.min(1, (time - 0.12) * 5, (DRINK_SECONDS - 0.15 - time) * 5);
  cup.scale.setScalar(amount * (explorer ? 1 : 0.79));
  cup.quaternion.identity();
  for (let joint: T.Object3D | null = cup.parent; joint && joint !== root; joint = joint.parent)
    cup.quaternion.premultiply(joint.quaternion);
  cup.quaternion.invert();
  cup.position
    .set(explorer ? -0.065 : -0.078, 0.005, explorer ? 0.071 : 0.058)
    .applyQuaternion(cup.quaternion);
  cup.rotateX(-0.22 + 0.05 * Math.sin(time * 7));
}
