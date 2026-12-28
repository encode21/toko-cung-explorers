import { Quaternion, type Object3D } from "three";

/** Keep the avatar's root on the leather. The Explorer's legs share its torso
 * pivot, while the older character rig has a separate pelvis and chest. */
function saddlePose(scene: Object3D) {
  const find = (name: string) => scene.getObjectByName(name)!;
  const explorer = !!find("Body");
  const hips = find(explorer ? "Body" : "Hips");
  const chest = explorer ? hips : find("Chest");
  const frame = find("VisualAge");
  const head = find("Head");
  const sides = ["Left", "Right"].map((side) => ({
    thigh: find(side + (explorer ? "Leg" : "UpperLeg")),
    shin: find(side + (explorer ? "Knee" : "LowerLeg")),
    arm: find(side + (explorer ? "Arm" : "UpperArm")),
    elbow: find(side + (explorer ? "Elbow" : "LowerArm")),
  }));
  const inverse = new Quaternion();
  return (jetSki: boolean) => {
    // Cancel the bike's forward slide for smaller avatars. Centre the midpoint
    // of the two hip pivots, including the small forward lean of the torso.
    const lean = jetSki ? 0.29 : 0.09;
    chest.rotation.set(lean, 0, 0);
    frame?.position.set(0, 0, 0);
    if (explorer) {
      const pivot = sides[0]!.thigh.position.y;
      hips.position.set(0, 0.15 - pivot * Math.cos(lean), -0.02 - pivot * Math.sin(lean));
    } else hips.position.set(0, 0.085, -0.015);
    head.rotation.x = -lean * 0.75;
    const child = !!frame && frame.scale.y < 0.8;
    for (const { thigh, shin, arm, elbow } of sides) {
      const side = Math.sign(thigh.position.x);
      // Knees wrap around the saddle. Boots hang beside the flanks instead
      // of pointing forwards through the pommel like the bicycle pose.
      const spread = explorer ? (child ? 1.14 : 0.99) : 0.78;
      thigh.rotation.set(-1.08 - (explorer ? lean : 0), 0, side * spread);
      inverse.copy(thigh.quaternion).invert();
      shin.rotation.set(0.16 - (explorer ? lean : 0), 0, side * (child ? 0.45 : 0.3));
      shin.quaternion.premultiply(inverse);
      if (jetSki) {
        // Keep hands near the grips and feet above the hull's side steps.
        if (!explorer) shin.rotateX(0.65);
        arm.rotation.set(
          explorer ? (child ? -1.64 : -1.44) : -0.935,
          0,
          side * (explorer ? (child ? 0.48 : 0.41) : 0.19),
        );
        elbow.rotation.set(explorer ? -0.77 : -1.25, 0, -side * 0.12);
        continue;
      }
      arm.rotation.set(-0.72, 0, -side * (explorer ? 0.18 : 0.32));
      elbow.rotation.set(-0.73, 0, -side * 0.12);
    }
  };
}

const poses = new WeakMap<Object3D, ReturnType<typeof saddlePose>>();

/** Applied after the mixer, only to dedicated mounted visuals. */
function applySaddle(scene: Object3D, jetSki: boolean) {
  let pose = poses.get(scene);
  if (!pose) {
    pose = saddlePose(scene);
    poses.set(scene, pose);
  }
  pose(jetSki);
}

export const sitOnHorse = (scene: Object3D) => applySaddle(scene, false);
export const sitOnJetSki = (scene: Object3D) => applySaddle(scene, true);
