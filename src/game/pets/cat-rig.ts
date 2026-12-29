import {
  ConeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SkinnedMesh,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Object3D,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { PetLook } from "./model";

/** Rigged by art/world/oyen.py: nose along +z, paws on y = 0, every bone at rest unrotated. */
export const CAT_URL = "/assets/pets/oyen.glb";
type XYZ = [number, number, number];

export type FlightPose = {
  /** 0 flapping, 1 gliding at speed. */
  glide: number;
  /** Signed vertical effort, from full dive (-1) to full climb (+1). */
  climb: number;
  /** Output pulse, once on each downstroke or body wave. */
  beat: boolean;
};

export type CatPose = {
  /** Facing of the rider's parent. The mount itself has no local yaw. */
  heading?: number;
  flight?: FlightPose | undefined;
  jumping?: boolean;
  /** Camera distance in metres. Catalogue previews default to full detail. */
  distance?: number;
  idleSeconds?: number;
  trick?: import("./tricks").TrickFrame | undefined;
  speed: number;
  /** 0 standing, 1 sitting. */
  sit: number;
  /** 0–1 through a roll on the ground; 0 when not rolling. */
  roll: number;
  /** Seconds since the last happy moment. */
  happy: number;
};

const paint = (color: string) => new MeshStandardMaterial({ color, roughness: 0.8 });
const teal = paint("#1f8f94"),
  gold = paint("#ffd34d"),
  red = paint("#d8372f"),
  pink = paint("#ef4a5f");
// Shared by every cat, so they are never disposed. The rings lean like the neck.
const LEAN = Math.PI / 2 + 0.45;
const ring = (tube: number) =>
  new TorusGeometry(0.122, tube, 6, 20).scale(1, 0.88, 1).rotateX(LEAN);
const shapes = {
  collar: ring(0.012),
  bell: new SphereGeometry(0.024, 10, 8),
  scarf: ring(0.027),
  tail: new ConeGeometry(0.04, 0.14, 8).scale(1, 1, 0.45).rotateX(0.35),
  lobe: new SphereGeometry(0.045, 10, 8).scale(1, 1, 0.6),
  point: new ConeGeometry(0.072, 0.1, 12).scale(1, 1, 0.4).rotateX(Math.PI),
};

export function catRig(source: Object3D, low: boolean) {
  const root = clone(source) as Object3D;
  const bone = (name: string) => root.getObjectByName(name)!;
  const [hips, body, head, tail, tip] = ["root", "body", "head", "tail", "tip"].map(bone) as [
    Object3D,
    Object3D,
    Object3D,
    Object3D,
    Object3D,
  ];
  const legs = (["frontL", "frontR", "hindL", "hindR"] as const).map((name) => ({
    leg: bone(name),
    front: name.startsWith("front"),
    // Diagonal pairs step together.
    phase: name === "frontL" || name === "hindR" ? 0 : Math.PI,
  }));
  const height = hips.position.y;
  const skins: SkinnedMesh[] = [];
  root.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return;
    o.castShadow = !low;
    o.raycast = () => {};
    skins.push(o);
  });

  const add = (
    parent: Object3D,
    shape: BufferGeometry,
    material: MeshStandardMaterial,
    at: XYZ,
  ) => {
    const mesh = new Mesh(shape, material);
    mesh.position.set(...at);
    mesh.raycast = () => {};
    parent.add(mesh);
  };
  const collar = new Group(),
    scarf = new Group(),
    heart = new Group();
  body.add(collar, scarf);
  root.add(heart);
  for (const g of [collar, scarf]) g.position.set(0, 0.066, 0.272);
  add(collar, shapes.collar, teal, [0, 0, 0]);
  add(collar, shapes.bell, gold, [0, -0.07, 0.106]);
  add(scarf, shapes.scarf, red, [0, 0, 0]);
  add(scarf, shapes.tail, red, [0.045, -0.105, 0.078]);
  for (const s of [-1, 1]) add(heart, shapes.lobe, pink, [s * 0.034, 0.03, 0]);
  add(heart, shapes.point, pink, [0, -0.03, 0]);

  let stride = 0;
  return {
    root,
    setLook(look: PetLook) {
      collar.visible = look === 2;
      scarf.visible = look === 3;
    },
    animate(t: number, delta: number, { speed, sit, roll, happy }: CatPose) {
      const moving = speed > 0;
      if (moving) stride += delta * (4 + speed * 3.2);
      const swing = moving ? Math.min(0.7, 0.25 + speed * 0.09) : 0;
      const lift = sit * 0.5;
      const spin = roll > 0 && roll < 1 ? roll * roll * (3 - 2 * roll) : 0;
      hips.position.y =
        height -
        sit * 0.1 +
        (moving ? Math.abs(Math.sin(stride)) * 0.015 : 0) +
        Math.sin(spin * Math.PI) * 0.06;
      hips.rotation.z = spin * Math.PI * 2;
      body.rotation.x = -lift;
      head.rotation.set(
        lift * 0.8 + Math.sin(t * 1.3) * 0.03,
        moving ? 0 : Math.sin(t * 0.6) * 0.22,
        0,
      );
      const wag = t * (moving ? 5 : 1.8);
      tail.rotation.set(-0.8 * sit, 0, Math.sin(wag) * 0.18);
      tip.rotation.z = Math.sin(wag - 0.8) * 0.3;
      for (const { leg, front, phase } of legs)
        // Seated: the front legs stay upright below the raised chest, the hind legs fold forward.
        leg.rotation.x = Math.sin(stride + phase) * swing + (front ? lift : sit * -1.15);
      heart.visible = happy < 2;
      heart.position.set(0, 0.66 + happy * 0.16, 0.18);
      heart.scale.setScalar(Math.max(0.001, Math.min(1, happy * 5, (2 - happy) * 3)));
      heart.rotation.y = Math.sin(t * 3) * 0.5;
    },
    /** Geometry, texture and material belong to the shared GLB. */
    dispose: () => skins.forEach((s) => s.skeleton.dispose()),
  };
}
