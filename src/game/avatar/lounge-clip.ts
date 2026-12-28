import * as T from "three";
import { createEmoteClips } from "./emote-clips.ts";

const cache = new Map<boolean, T.AnimationClip>();

/** Bend the resting pose at the hips. Keep the legs flat while the back follows the cushion. */
export function loungeClip(explorer: boolean) {
  const cached = cache.get(explorer);
  if (cached) return cached;
  const clip = createEmoteClips(explorer)
    .find((c) => c.name === "LieDown")!
    .clone();
  clip.name = "Recline";
  const tilt = 0.67;
  const root = explorer ? "Body" : "Hips";
  const leg = explorer ? "Leg" : "UpperLeg";
  const axis = new T.Vector3(1, 0, 0);
  for (const track of clip.tracks) {
    if (track.name === root + ".position") {
      // Body pivots at the feet. Counter-translate to keep the hip on the flat part.
      const pos = explorer
        ? [0, 0.48 - 0.986 * Math.sin(tilt), 0.986 * Math.cos(tilt) - 0.18]
        : [0, 0.14, -0.11];
      for (let i = 0; i < track.values.length; i += 3) track.values.set(pos, i);
    } else {
      const rotation =
        track.name === root + ".quaternion"
          ? tilt
          : track.name === "Left" + leg + ".quaternion" ||
              track.name === "Right" + leg + ".quaternion"
            ? -tilt
            : track.name === "Head.quaternion"
              ? 0.18
              : 0;
      if (!rotation) continue;
      const offset = new T.Quaternion().setFromAxisAngle(axis, rotation);
      const q = new T.Quaternion();
      for (let i = 0; i < track.values.length; i += 4)
        q.fromArray(track.values, i).multiply(offset).toArray(track.values, i);
    }
  }
  cache.set(explorer, clip);
  return clip;
}
