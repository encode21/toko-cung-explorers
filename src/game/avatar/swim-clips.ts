import * as T from "three";
export const SWIM_ANIMATIONS = ["Swim", "SwimIdle"] as const;
export type SwimAnimation = (typeof SWIM_ANIMATIONS)[number];
export const isSwimAnimation = (name: string | undefined): name is SwimAnimation =>
  name === "Swim" || name === "SwimIdle";
export const SWIM_CYCLE = 2 / 3;
type SwimRig = "base" | "explorer" | "chibi";
const cache = new Map<SwimRig, T.AnimationClip[]>();
/** One breaststroke per cycle. Recover the legs during the pull, then kick into the glide. */
export function createSwimClips(rig: SwimRig = "base") {
  const explorer = rig !== "base";
  const cached = cache.get(rig);
  if (cached) return cached;
  const clips = SWIM_ANIMATIONS.map((name) => {
    const idle = name === "SwimIdle",
      duration = idle ? 1.5 : SWIM_CYCLE;
    const times = Array.from({ length: 49 }, (_, i) => (i * duration) / 48);
    const positions: number[] = [];
    const poses = times.map((t) => {
      const phase = (t / duration) * Math.PI * 2;
      const wave = Math.sin(phase);
      const pull = (1 - Math.cos(phase)) / 2;
      const tuck = ((1 - Math.cos(phase - 0.55)) / 2) ** 2;
      const pitch = idle ? 0.12 + 0.03 * wave : 0.91 - 0.18 * pull;
      const bob = idle ? 0.035 * wave : 0.07 * pull - 0.03;
      const p: Record<string, [number, number, number]> = {};
      // Explorer pivots at the soles. Shift the torso to keep the shoulders at the waterline.
      const hipPitch = explorer ? pitch : pitch * 0.58;
      if (explorer) {
        p["Body"] = [pitch, 0, 0];
        // The fitted hip pivot is 0.986 above the root, compared to 0.94 on Explorer.
        const hipOffset = rig === "chibi" ? 0.986 - 0.94 : 0;
        positions.push(
          0,
          1.5 - (1.5 + hipOffset) * Math.cos(pitch) + bob,
          -(1.14 + hipOffset) * Math.sin(pitch),
        );
      } else {
        p["Hips"] = [hipPitch, 0, 0];
        p["Spine"] = [pitch * 0.2, 0, 0];
        p["Chest"] = [pitch * 0.22, 0, 0];
        positions.push(0, 0.72 + bob, -0.24 * Math.sin(pitch));
      }
      p["Head"] = [-pitch * 0.85, 0, 0];
      for (const [side, sign] of [
        ["Left", 1],
        ["Right", -1],
      ] as const) {
        const spread = sign * (explorer ? -1 : 1);
        const scull = Math.sin(phase * 2) * sign;
        const reach = (1 - Math.cos(phase + 0.65)) / 2;
        p[side + (explorer ? "Arm" : "UpperArm")] = [
          idle ? -0.8 + 0.2 * wave : -pitch - 1.42 + 1.68 * pull,
          0,
          spread * (idle ? 0.65 + 0.3 * Math.cos(phase) : 0.08 + 1.26 * reach),
        ];
        p[side + (explorer ? "Elbow" : "LowerArm")] = [
          idle ? -0.55 - 0.35 * wave : -0.16 - 1.05 * pull,
          0,
          idle ? 0 : -spread * (0.27 + 0.78 * pull),
        ];
        p[side + (explorer ? "Wrist" : "Hand")] = [0.15, 0, spread * 0.12];
        p[side + (explorer ? "Leg" : "UpperLeg")] = [
          idle ? -0.2 + 0.12 * scull : 1.23 - hipPitch - 0.94 * tuck,
          0,
          spread * (idle ? 0.08 : 0.04 + 0.64 * tuck),
        ];
        p[side + (explorer ? "Knee" : "LowerLeg")] = [
          idle ? 0.4 + 0.2 * scull : 0.12 + 1.28 * tuck,
          0,
          0,
        ];
        if (!explorer) p[side + "Foot"] = [idle ? 0.2 : 0.46 - 0.38 * tuck, 0, 0];
      }
      return p;
    });
    const tracks: T.KeyframeTrack[] = Object.keys(poses[0]!).map(
      (joint) =>
        new T.QuaternionKeyframeTrack(
          joint + ".quaternion",
          times,
          poses.flatMap((p) =>
            new T.Quaternion().setFromEuler(new T.Euler(...p[joint]!)).toArray(),
          ),
        ),
    );
    tracks.push(
      new T.VectorKeyframeTrack(explorer ? "Body.position" : "Hips.position", times, positions),
    );
    return new T.AnimationClip(name, duration, tracks);
  });
  cache.set(rig, clips);
  return clips;
}
