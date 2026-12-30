import * as T from "three";

// Expand four cycles once, on the wardrobe rig only. Every property still
// has one mixer track. Retain the original foot contact and planted pivot.
export function wardrobeIdle(idle: T.AnimationClip, scene: T.Object3D) {
  const cycle = idle.duration;
  const duration = 4 * cycle;
  const glance = (time: number) => {
    const t = time / cycle;
    const ease = T.MathUtils.smoothstep;
    return (
      ease(t, 0.28, 0.35) -
      ease(t, 0.59, 0.72) -
      0.75 * (ease(t, 1.74, 1.8) - ease(t, 2.05, 2.18)) +
      0.46 * (ease(t, 3.04, 3.11) - ease(t, 3.26, 3.4))
    );
  };
  const q = new T.Quaternion(),
    offset = new T.Quaternion(),
    angles = new T.Euler();
  const blinks = [0.73, 1.55, 2.78, 3.61].map((n) => n * cycle);
  const tracks = idle.tracks.map((track) => {
    if (track.name === "Eyelids.scale") {
      const times = [0],
        values = [1, 1, 1];
      for (const start of blinks) {
        times.push(start, start + 0.07, start + 0.105, start + 0.2);
        values.push(1, 1, 1, 1, 1, 0.991, 1, 1, 0.991, 1, 1, 1);
      }
      return new T.VectorKeyframeTrack(track.name, [...times, duration], [...values, 1, 1, 1]);
    }
    if (
      /^(Head_eyes_|Head_V3_Eye_whites_|Iris_|face-).*\.morphTargetInfluences$/.test(track.name)
    ) {
      const times = [0],
        values = [0, 0];
      for (const t of blinks) {
        times.push(t, t + 0.035, t + 0.07, t + 0.105, t + 0.1525, t + 0.2);
        values.push(0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 0);
      }
      return new T.NumberKeyframeTrack(track.name, [...times, duration], [...values, 0, 0]);
    }
    const result = track.clone();
    const count = track.times.length - 1,
      size = track.getValueSize();
    result.times = new Float32Array(count * 4 + 1);
    result.values = new Float32Array(result.times.length * size);
    for (let i = 0; i < result.times.length; i++) {
      const j = i % count,
        t = Math.floor(i / count) * cycle + track.times[j]!;
      result.times[i] = t;
      for (let k = 0; k < size; k++) result.values[i * size + k] = track.values[j * size + k]!;
      const breath = Math.sin((t / duration) * 6 * Math.PI);
      if (track.name === "Head.quaternion") {
        // The eyes lead a slightly delayed turn. Soften the original nod.
        q.identity().slerp(offset.fromArray(track.values, j * 4), 0.27);
        angles.set(0, 0.18 * glance(t - 0.14), -0.03 * glance(t - 0.2));
      } else if (/^(Left|Right)(Arm|Wrist)\.quaternion$/.test(track.name)) {
        // Follow the baked weight shift without touching the legs or root.
        q.fromArray(track.values, j * 4);
        const side = track.name.startsWith("Left") ? -1 : 1;
        const follow = glance(t - 0.32);
        if (track.name.endsWith("Wrist.quaternion"))
          angles.set(-0.045 * breath, side * 0.09 * glance(t - 0.44), 0.036 * follow);
        else angles.set(0.023 * breath + side * 0.052 * follow, 0, side * 0.024 * (1 + breath));
      } else continue;
      q.multiply(offset.setFromEuler(angles))
        .normalize()
        .toArray(result.values, i * 4);
    }
    return result;
  });
  // Move the iris and its catchlights together, along the curved eye surface.
  for (const side of [-1, 1]) {
    for (const prefix of ["Iris_", "Head_V3_Eye_whites_"]) {
      const eye = scene.getObjectByName(prefix + side);
      if (!eye) continue;
      const { x, y, z } = eye.position;
      const times = [],
        values = [];
      for (let i = 0; i <= 256; i++) {
        const t = (duration * i) / 256;
        const dx = 0.005 * glance(t);
        times.push(t);
        values.push(x + dx, y, z - side * 0.66 * dx);
      }
      tracks.push(new T.VectorKeyframeTrack(eye.name + ".position", times, values));
    }
  }
  return new T.AnimationClip("WardrobeIdle", duration, tracks);
}
