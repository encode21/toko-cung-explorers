import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { AvatarConfig } from "@/identity/avatar";

type Mascot = NonNullable<AvatarConfig["mascot"]>;

// The v4 overshirt supplies the sleeves and cuffs. Its front placket is
// replaced by a Mandarin collar and knotted fastenings on the same torso.
export function attachMascotDetails(scene: T.Object3D, mascot: Mascot) {
  const koko = mascot === "koko-cung";
  const trim = koko ? "#f4dfb1" : "#ffca68";
  const frame = koko ? "#d6a457" : "#47302c";
  const placket = scene.getObjectByName("Wardrobe_top_overshirt_Body_trim")!;
  placket.visible = false;
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.57 });
  const parts: T.BufferGeometry[] = [];
  const add = (geometry: T.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const rgb = new T.Color(color);
    const data = new Float32Array(g.getAttribute("position").count * 3);
    for (let i = 0; i < data.length; i += 3) rgb.toArray(data, i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    parts.push(g.translate(x, y, z));
  };
  const mount = (joint: string) => {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.name = "Shopkeeper_" + joint;
    parts.length = 0;
    scene.getObjectByName(joint)!.add(mesh);
    return mesh;
  };
  const collar = (h: number) => new T.CylinderGeometry(0.124, 0.134, h, 20).scale(1, 1, 0.94);
  add(collar(0.09), koko ? "#182941" : "#952637", 0, 1.602, 0);
  add(collar(0.014), trim, 0, 1.65, 0);
  for (const y of [1.5, 1.395, 1.29, 1.185]) {
    const z = y > 1.48 ? 0.166 : 0.184;
    add(new RoundedBoxGeometry(0.128, 0.017, 0.015, 1, 0.006).rotateY(0.18), trim, 0.042, y, z);
    add(new T.SphereGeometry(0.018, 8, 5), trim, 0.043, y, z + 0.006);
  }
  const tunic = mount("Body");
  // Round tinted lenses for Koko, open square frames for Ko Asu.
  for (const side of [-1, 1]) {
    const x = side * 0.137;
    if (koko) {
      add(new T.CircleGeometry(0.114, 28), "#1b1c2a", x, 0.026, 0.316);
      add(new T.TorusGeometry(0.114, 0.009, 6, 28), frame, x, 0.026, 0.318);
      add(new T.CircleGeometry(0.024, 12).scale(1, 0.68, 1), "#d8eff8", x - 0.038, 0.069, 0.319);
    } else {
      const path = new T.Path();
      path.moveTo(-0.08, 0.098);
      path.lineTo(0.08, 0.098);
      path.quadraticCurveTo(0.119, 0.098, 0.119, 0.06);
      path.lineTo(0.119, -0.055);
      path.quadraticCurveTo(0.119, -0.098, 0.076, -0.098);
      path.lineTo(-0.076, -0.098);
      path.quadraticCurveTo(-0.119, -0.098, -0.119, -0.055);
      path.lineTo(-0.119, 0.06);
      path.quadraticCurveTo(-0.119, 0.098, -0.08, 0.098);
      const points = path
        .getPoints(4)
        .slice(0, -1)
        .map((p) => new T.Vector3(p.x, p.y, 0));
      add(
        new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 40, 0.011, 6, true),
        frame,
        x,
        0.024,
        0.316,
      );
    }
    add(
      new T.BoxGeometry(0.016, 0.018, 0.34).rotateY(-side * 0.38),
      frame,
      side * 0.317,
      0.066,
      0.16,
    );
  }
  add(new T.BoxGeometry(0.047, 0.018, 0.018), frame, 0, 0.044, 0.316);
  const glasses = mount("Head");
  return () => {
    placket.visible = true;
    for (const detail of [tunic, glasses]) {
      detail.removeFromParent();
      detail.geometry.dispose();
    }
    material.dispose();
  };
}

/** Private gestures keep the cached player clips and other NPCs intact. */
export function mascotClip(clip: T.AnimationClip, mascot: AvatarConfig["mascot"]) {
  const bow = mascot === "ko-asu" && clip.name === "Wave";
  if (!mascot || (!bow && clip.name !== "Idle")) return clip;
  const tracks = new Map(clip.tracks.map((track) => [track.name, track]));
  const turn = (bone: string, x: number, y: number, z: number, nod = 0) => {
    const name = bone + ".quaternion";
    const times = nod ? [0, 0.28, 0.46, 0.78, 1].map((t) => t * clip.duration) : [0];
    const keys = times.flatMap((_, i) =>
      new T.Quaternion()
        .setFromEuler(new T.Euler(x + (i === 1 || i === 2 ? nod : 0), y, z))
        .toArray(),
    );
    tracks.set(name, new T.QuaternionKeyframeTrack(name, times, keys));
  };
  if (bow) {
    turn("Head", 0, 0, 0, 0.38);
  }
  for (const [side, sign] of [
    ["Left", -1],
    ["Right", 1],
  ] as const) {
    const bent = mascot === "ko-asu" || sign === 1;
    turn(side + "Arm", bent ? -0.04 : 0.08, -sign * 0.24, sign * 0.09);
    turn(side + "Elbow", bent ? -0.3 : -0.14, 0, -sign * 0.09);
  }
  return new T.AnimationClip(clip.name, clip.duration, [...tracks.values()]);
}
