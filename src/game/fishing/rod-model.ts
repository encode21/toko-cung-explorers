import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Batch the handle, guides and shaft together. Only the reel and the float can move independently.
function tint(geo: T.BufferGeometry, hex: string) {
  const color = new T.Color(hex);
  const rgb = new Float32Array(geo.getAttribute("position").count * 3);
  for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
  return geo.setAttribute("color", new T.BufferAttribute(rgb, 3));
}

export function rodGeometry(shaft: string, lure: string, duck: boolean) {
  const pole = mergeGeometries([
    tint(new T.CylinderGeometry(0.036, 0.04, 0.52, 10), "#35272b"),
    tint(new T.CylinderGeometry(0.013, 0.034, 2.26, 10).translate(0, 1.33, 0), shaft),
    ...[0.2, 0.78, 1.35, 1.9, 2.43].map((y) =>
      tint(new T.CylinderGeometry(0.032, 0.033, 0.046, 10).translate(0, y, 0), "#ffcc72"),
    ),
  ]);
  const reel = mergeGeometries([
    tint(new T.CylinderGeometry(0.093, 0.093, 0.11, 16).rotateZ(Math.PI / 2), "#1e384d"),
    tint(new T.BoxGeometry(0.038, 0.16, 0.036).translate(0.07, 0.05, 0), "#ffb840"),
  ]);
  const float = mergeGeometries([
    tint(new T.SphereGeometry(0.112, 14, 10), lure),
    tint(new T.CylinderGeometry(0.115, 0.08, 0.08, 14).translate(0, -0.046, 0), "#fffad7"),
    ...(duck
      ? [
          tint(new T.SphereGeometry(0.081, 12, 8).translate(0, 0.12, 0), lure),
          tint(new T.BoxGeometry(0.09, 0.045, 0.082).translate(0, 0.12, 0.075), "#ff8524"),
          ...[-1, 1].map((side) =>
            tint(new T.SphereGeometry(0.013, 6, 4).translate(side * 0.056, 0.14, 0.053), "#463336"),
          ),
        ]
      : [tint(new T.CylinderGeometry(0.021, 0.016, 0.145, 8).translate(0, 0.12, 0), "#ffbd32")]),
  ]);
  return { pole, reel, float };
}

export function castFloat(
  hand: T.Object3D,
  tip: T.Vector3,
  end: T.Vector3,
  distance: number,
  height: number,
  launch: number,
  reduced: boolean,
) {
  tip.set(0, 2.46, 0).applyQuaternion(hand.quaternion).add(hand.position);
  end.set(
    tip.x,
    T.MathUtils.lerp(tip.y - 0.42, height, launch) +
      Math.sin(launch * Math.PI) * (reduced ? 0 : 1.4),
    T.MathUtils.lerp(tip.z, distance, launch),
  );
}

export function stringLine(line: T.Line, tip: T.Vector3, end: T.Vector3, sag: number) {
  const v = line.geometry.getAttribute("position");
  for (let i = 0; i < v.count; i++) {
    const t = i / (v.count - 1);
    v.setXYZ(
      i,
      T.MathUtils.lerp(tip.x, end.x, t),
      T.MathUtils.lerp(tip.y, end.y, t) - Math.sin(t * Math.PI) * sag,
      T.MathUtils.lerp(tip.z, end.z, t),
    );
  }
  v.needsUpdate = true;
}
