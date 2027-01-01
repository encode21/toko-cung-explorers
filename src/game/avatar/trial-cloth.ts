import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from "three";
import { RUN_SPEED, WALK_SPEED } from "../player/movement.ts";

// Exact critically damped angular spring. Low frame rates and brief hitches
// should change neither the resting angle nor the sign of the response.
function spring(frequency: number) {
  let angle = 0,
    velocity = 0;
  return {
    reset() {
      angle = velocity = 0;
    },
    step(dt: number, target: number, floor = 0) {
      const decay = Math.exp(-frequency * dt);
      const error = angle - target;
      const impulse = (velocity + frequency * error) * dt;
      velocity = (velocity - frequency * impulse) * decay;
      angle = target + (error + impulse) * decay;
      if (angle < floor) {
        angle = floor;
        velocity = Math.max(0, velocity);
      }
      return angle;
    },
  };
}

// Keep the authored motion on the upper garment. Only its free-hanging
// panels follow the legs. Called after the mixer and stair corrections.
export function createTrialCloth(scene: Object3D, id: "aether" | "oguri") {
  const oguri = id === "oguri";
  const nodes = new Map<string, Object3D>();
  scene.traverse((node) =>
    nodes.set(node.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), node),
  );
  const root = nodes.get(oguri ? "Sp_Hi_MSkirt0_B_00" : "Mantle2");
  const end = nodes.get(oguri ? "Sp_Hi_MSkirt0_B_02" : "Mantle3");
  const ankles = [
    nodes.get(oguri ? "Ankle_L" : "LeftFoot"),
    nodes.get(oguri ? "Ankle_R" : "RightFoot"),
  ];
  const knees = [nodes.get(oguri ? "Knee_L" : "LeftLeg"), nodes.get(oguri ? "Knee_R" : "RightLeg")];
  if (!root || !end || ankles.some((v) => !v) || knees.some((v) => !v)) return null;
  // Pairs of root and hem joints. Oguri's rear skirt also has a pair on
  // either side, sharing the centre panel's motion at reduced amplitude.
  const panels = oguri
    ? ["B", "BL", "BR"].flatMap((side) =>
        ["00", "01"].map((level) => nodes.get("Sp_Hi_MSkirt0_" + side + "_" + level)),
      )
    : [root, end];
  if (panels.some((node) => !node)) return null;
  const joints = panels.map((node) => ({
    node: node!,
    base: new Quaternion(),
  }));
  const lift = spring(19),
    edge = spring(13);
  const axis = new Vector3(1, 0, 0),
    turn = new Quaternion();
  const origin = new Vector3(),
    tip = new Vector3(),
    ankle = new Vector3(),
    knee = new Vector3();
  const inverse = new Matrix4();
  let applied = false,
    settled = true;

  return {
    restore() {
      if (applied) for (const { node, base } of joints) node.quaternion.copy(base);
      applied = false;
    },
    apply(dt: number, speed: number, active: boolean) {
      if (!active) {
        lift.reset();
        edge.reset();
        settled = true;
        return;
      }
      if (settled && speed < 0.01) return;
      // All angles and distances are in the actor frame, independent of the
      // player's heading, age scale, camera and parent transforms.
      scene.updateWorldMatrix(true, false);
      inverse.copy(scene.matrixWorld).invert();
      root.getWorldPosition(origin).applyMatrix4(inverse);
      end.getWorldPosition(tip).applyMatrix4(inverse).sub(origin);
      const angle = Math.atan2(-tip.z, -tip.y);
      // The weighted edge extends a little past Oguri's tip marker.
      // Aether's last joint sits halfway along the flowing panel.
      const length = tip.length() * (oguri ? 1.15 : 2.1);
      // Leave clearance for the higher boot recovery on the short skirt.
      const radius = length * (oguri ? 0.26 : 0.25);
      let limit = 0,
        delta = 0;
      for (let i = 0; i < 2; i++) {
        ankles[i]!.getWorldPosition(ankle).applyMatrix4(inverse).sub(origin);
        knees[i]!.getWorldPosition(knee).applyMatrix4(inverse).sub(origin);
        delta += i ? -ankle.y : ankle.y;
        // Project each shin onto the plane swept by the cloth. Require the
        // lower panel to stay outside tangent circles at knee, calf and boot.
        for (let j = 0; j <= 2; j++) {
          const down = -MathUtils.lerp(knee.y, ankle.y, j / 2);
          const back = -MathUtils.lerp(knee.z, ankle.z, j / 2);
          const distance = Math.hypot(down, back);
          if (distance > length + radius || down <= 0) continue;
          const touch = Math.atan2(back, down) + Math.asin(Math.min(1, radius / distance));
          const proximity = 1 - MathUtils.smoothstep(distance, length, length + radius);
          limit = Math.max(limit, (touch - angle) * proximity);
        }
      }
      const step = Math.min(1, Math.abs(delta) / length);
      const walk = MathUtils.smoothstep(speed, 0, WALK_SPEED);
      const run = MathUtils.smoothstep(speed, WALK_SPEED, RUN_SPEED);
      const drag = walk * (0.025 + 0.14 * step) + run * (oguri ? 0.18 : 0.01);
      // Contact pushes the cloth out immediately, then the spring releases
      // it gently. Bound corrections for noisy or impossible remote poses.
      const pitch = lift.step(dt, drag, Math.min(0.48, limit));
      const lag = edge.step(dt, pitch);
      settled = pitch + lag < 0.0001;
      if (settled) return;
      for (let i = 0; i < joints.length; i++) {
        const { node, base } = joints[i]!;
        base.copy(node.quaternion);
        const rotation = i % 2 ? 0.38 * lag : pitch;
        node.quaternion.premultiply(turn.setFromAxisAngle(axis, rotation * (i >= 2 ? 0.8 : 1)));
      }
      applied = true;
    },
  };
}
