import * as T from "three";

export const WAVE_SECONDS = 2.4;
export const DRINK_SECONDS = 3.2;
const cache = new Map<boolean, T.AnimationClip[]>();
const smooth = (v: number) => {
  const t = T.MathUtils.clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};

/** Both existing rigs use independent arm/elbow pivots. Explorer wrists are attached at the palm. */
export function createSocialClips(explorer = false): T.AnimationClip[] {
  if (cache.has(explorer)) return cache.get(explorer)!;
  const names = explorer
    ? ["Body", "Head", "RightArm", "RightElbow", "RightWrist"]
    : ["Chest", "Head", "LeftUpperArm", "LeftLowerArm", "LeftHand"];
  const clips = ["Wave", "Drink", "Eat"].map((name) => {
    const duration = name === "Wave" ? WAVE_SECONDS : DRINK_SECONDS;
    const times = Array.from({ length: 65 }, (_, i) => (duration * i) / 64);
    const tracks = names.map(
      (joint, j) =>
        new T.QuaternionKeyframeTrack(
          joint + ".quaternion",
          times,
          times.flatMap((t) => {
            const envelope = smooth(t / 0.5) * smooth((duration - t) / 0.55);
            const flutter = Math.sin((t - 0.5) * Math.PI * 5) * envelope;
            const wave = name === "Wave";
            // Bring the food up twice and dip the head into each bite.
            const bite = name === "Eat" ? envelope * (0.5 + 0.5 * Math.cos((t - 0.88) * 5)) : 0;
            const lower = name === "Eat" ? envelope - bite : 0;
            const pose = [
              [0, -0.035 * envelope, -0.025 * envelope],
              [
                wave ? -0.025 * envelope : -0.12 * envelope + 0.26 * bite,
                0.055 * envelope,
                0.025 * envelope,
              ],
              [
                wave ? -0.25 * envelope : -1.05 * envelope + 0.43 * lower,
                0,
                (wave ? 2.05 : -0.12) * envelope,
              ],
              [
                (wave ? -0.5 : -1.45) * envelope + 0.23 * lower - 0.12 * bite,
                wave ? 0.1 * flutter : 0,
                wave ? 0.07 * flutter : -0.3 * envelope,
              ],
              [
                wave ? 0.1 * envelope : -0.15 * envelope,
                wave ? 0.18 * flutter : 0,
                wave ? 0.3 * flutter : -0.05 * envelope,
              ],
            ][j]!;
            return new T.Quaternion()
              .setFromEuler(new T.Euler(pose[0], pose[1], pose[2]))
              .toArray();
          }),
        ),
    );
    return new T.AnimationClip(name, duration, tracks);
  });
  cache.set(explorer, clips);
  return clips;
}

/** Preserve all seated translations and leg joints, including the baked Explorer Body.position. */
export function withSeatedDrink(clips: T.AnimationClip[]) {
  const sit = clips.find((clip) => clip.name === "Sit");
  if (!sit) return clips;
  const seated = clips
    .filter((c) => c.name === "Drink" || c.name === "Eat")
    .map((clip) => {
      const tracks = new Map(sit.tracks.map((track) => [track.name, track]));
      for (const track of clip.tracks) {
        if (
          /^(Head|RightArm|RightElbow|RightWrist|LeftUpperArm|LeftLowerArm|LeftHand)\.quaternion$/.test(
            track.name,
          )
        )
          tracks.set(track.name, track);
      }
      return new T.AnimationClip("Sit" + clip.name, clip.duration, [...tracks.values()]);
    });
  return [...clips, ...seated];
}
